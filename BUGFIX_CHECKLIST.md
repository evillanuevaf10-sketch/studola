# Medola Bugfix Checklist — Definitive Version

Every sub-task includes the **exact file**, **exact line(s)**, **what to change**, **edge cases**, and **how to verify**.

---

## Bug 1 — "Study" tab stays highlighted on every page

**Root cause:** `getActiveTab()` in `AppLayout.tsx` line 98. The `for` loop iterates `PRIMARY_NAV` tabs. For each tab, it remaps `href` to `examTabHref` only when `tab.href === "/exam/mcat"`. But line 98 always returns `examTabHref` on any exact match — even for `/dashboard`, `/profile`, etc.

```js
// Line 96-100 — current (broken)
for (const tab of PRIMARY_NAV) {
  const href = tab.href === "/exam/mcat" ? examTabHref : tab.href;
  if (location === href) return examTabHref;   // BUG: returns examTabHref for ALL tabs
  if (location === tab.href) return tab.href;
}
```

When user is on `/dashboard`: `href = "/dashboard"` → line 98 matches → returns `examTabHref` (Study tab). Wrong.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 1.1 | `client/src/components/AppLayout.tsx` | 98 | Change `return examTabHref` to `return href`. This way, when `tab.href === "/dashboard"`, `href === "/dashboard"`, so it returns `"/dashboard"` (Home). When `tab.href === "/exam/mcat"`, `href === examTabHref`, so it correctly returns the exam tab. | Test with dynamic exam slugs like `/exam/usmle-step-2-ck` — the prefix map on line 103 handles those. | Navigate to `/dashboard` → Home highlighted. `/profile` → Profile highlighted. `/exam/mcat` → Study highlighted. `/ai-study-hub` → Review Builder highlighted. `/practice-exams` → Practice highlighted. |

---

## Bug 2 — "Content too large" blocks generation for multiple YouTube videos

**Root cause — 3 separate caps:**

1. **Frontend warning** (`AIStudyHubPage.tsx` line 640): `isContentTooLarge = combinedText.trim().length > 200000` — shows red error "Content too large — remove some material". This is a visual blocker but doesn't disable the button.
2. **Frontend hard block** (`AIStudyHubPage.tsx` line 639): `canGenerate` requires `combinedText.trim().length <= 1000000` — disables the Generate button above 1M chars.
3. **Backend truncation** (`claudeService.ts` line 8-9): `INPUT_CAP = 50000` — `truncateInput()` silently chops text to 50k chars. 7 YouTube transcripts (~30k chars each = 210k) get truncated to 50k, losing 75% of content.

**Fix strategy:** Remove frontend blockers. On backend, chunk large text into segments, generate per chunk, merge results.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 2.1 | `client/src/pages/AIStudyHubPage.tsx` | 639 | Change `canGenerate` to only check minimum length: `const canGenerate = combinedText.trim().length > 20;` Remove the `<= 1000000` upper bound. | User pastes 20+ YouTube links (5M+ chars) — should still allow generation. Backend chunking handles the size. | Generate button is enabled for any amount of content above 20 chars. |
| 2.2 | `client/src/pages/AIStudyHubPage.tsx` | 640 | Remove `isContentTooLarge` variable entirely. Remove `isContentLarge` too if it exists. | No visual change needed — just remove the variable. | No red or amber warning about content size. |
| 2.3 | `client/src/pages/AIStudyHubPage.tsx` | 1057-1059 | Remove the `{isContentTooLarge && (...)}` JSX block that renders the red error span. | If `isContentLarge` was used elsewhere, remove those references too. | No red "Content too large — remove some material" message ever appears. |
| 2.4 | `server/claudeService.ts` | 8-9 | Increase `INPUT_CAP` from `50000` to `200000` (200k chars). This is the per-chunk size for the LLM. | 200k chars ≈ 50k tokens. Gemini 2.5 Flash has 1M token context, so this is safe. | Single YouTube transcripts are no longer truncated. |
| 2.5 | `server/claudeService.ts` | `generateFlashcards` (line 55-95) | Add chunking: `if (rawText.length > INPUT_CAP) { const chunks = splitIntoChunks(rawText, INPUT_CAP); const allCards = []; for (const chunk of chunks) { const cards = await generateFlashcardsForChunk(chunk); allCards.push(...cards); } return deduplicateByFront(allCards); }` Create helper `splitIntoChunks(text, maxLen)` that splits at sentence boundaries (`. ` or `\n\n`). Create `deduplicateByFront(cards)` that removes cards with identical `front` text. | **Edge case 1:** Chunk boundary splits a concept mid-sentence → split at sentence boundaries, not arbitrary char positions. **Edge case 2:** Two chunks generate the same flashcard → deduplicate by `front` text (case-insensitive). **Edge case 3:** Empty chunk after splitting → skip empty chunks. | 7 YouTube videos → flashcards cover content from ALL 7 videos, not just the first 2. |
| 2.6 | `server/claudeService.ts` | `generateQuiz` (line 110-140) | Same chunking logic as 2.5 for quiz generation. Merge quiz arrays. Deduplicate by `question` text. | Same edge cases as 2.5. | Quiz questions cover all videos. |
| 2.7 | `server/claudeService.ts` | `generateNotes` (line 25-50) | Same chunking: generate notes per chunk, concatenate with `\n\n---\n\n` separator. | Notes from different chunks should flow naturally. Add a "## Section N" header per chunk. | Notes cover all content. |
| 2.8 | `server/routers.ts` | 3750 | Increase `rawText` max from `1000000` to `10000000` (10M chars). | Very large inputs won't hit tRPC validation errors. | No tRPC validation error for large inputs. |

---

## Bug 3 — Only 50 flashcards generated per session

**Root cause:** `claudeService.ts` line 64: `const count = Math.min(50, Math.max(8, Math.round(text.length / 200)));` Hard cap of 50.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 3.1 | `server/claudeService.ts` | 64 | Remove `Math.min(50, ...)`. Change to: `const count = Math.max(8, Math.round(text.length / 200));` With chunking (Bug 2), each chunk generates its proportional count. | **Edge case:** Very long text (500k chars) → count = 2500. This is fine because chunking splits it into 2-3 chunks of ~200k, each generating ~1000 cards. The LLM will naturally generate fewer if the content doesn't warrant it. **Edge case:** Very short text (500 chars) → count = 8 (minimum). Fine. | Upload a long PDF → get 80+ flashcards. Short text → get 8-20 flashcards. |
| 3.2 | `server/claudeService.ts` | Prompt in `generateFlashcards` | Update the system prompt from "Generate exactly ${count} flashcards" to "Generate approximately ${count} high-quality flashcards. Generate more if the content has more distinct concepts, or fewer if the content is narrow. Every important concept should have its own flashcard." | LLM has flexibility to generate the right number. | Content with 100 concepts → ~100 flashcards. Content with 15 concepts → ~15 flashcards. |

---

## Bug 4 — Quiz questions are not 1:1 with flashcards

**Root cause:** Review Builder generates flashcards and quiz independently:
- `AIStudyHubPage.tsx` line 845: calls `generateFlashcardsMut` → uses `generateFlashcards()` 
- `AIStudyHubPage.tsx` line 858: calls `generateQuizMut` → uses `generateQuiz()` (capped at 25)

These are two separate LLM calls with no relationship. `generateQuizForCards()` already exists at `claudeService.ts` line 152+ and generates exactly 1 quiz per flashcard, but the Review Builder never uses it.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 4.1 | `server/claudeService.ts` | 113 | Remove `Math.min(25, ...)` cap from `generateQuiz`. Change to: `const count = Math.max(5, Math.round(text.length / 400));` This is a fallback for standalone quiz generation. | Standalone quiz generation still works without flashcards. | Quiz count scales with content. |
| 4.2 | `server/routers.ts` | After line 3762 | Create new endpoint `ai.generateQuizFromFlashcards`: `generateQuizFromFlashcards: protectedProcedure.input(z.object({ cards: z.array(z.object({ front: z.string(), back: z.string() })).min(1).max(2000) })).mutation(async ({ input }) => { const { generateQuizForCards } = await import("../claudeService"); return { quizzes: await generateQuizForCards(input.cards) }; })` | **Edge case:** 500 flashcards → `generateQuizForCards` may need to batch internally (call LLM with 50 cards at a time). Check if `generateQuizForCards` already handles this. If not, add batching inside it. | New endpoint exists and returns 1 quiz per flashcard. |
| 4.3 | `client/src/pages/AIStudyHubPage.tsx` | 575 | Add new mutation: `const generateQuizFromFlashcardsMut = trpc.ai.generateQuizFromFlashcards.useMutation({ onSuccess: (data) => { setQuizQuestions(data.quizzes); setQuizAnswers({}); setShowExplanations(new Set()); setQuizLoading(false); toast.success(\`\${data.quizzes.length} quiz questions ready!\`); }, onError: (e) => { setQuizLoading(false); toast.error(\`Quiz failed: \${e.message}\`); } });` | Error handling resets loading state. | Mutation is defined and handles success/error. |
| 4.4 | `client/src/pages/AIStudyHubPage.tsx` | 566-572 | Update `generateFlashcardsMut` `onSuccess` to chain quiz generation: `onSuccess: (data) => { setFlashcards(data.flashcards); setFlippedCards(new Set()); setFlashcardsLoading(false); toast.success(\`\${data.flashcards.length} flashcards ready! Generating quiz...\`); setQuizLoading(true); generateQuizFromFlashcardsMut.mutate({ cards: data.flashcards.map(f => ({ front: f.front, back: f.back })) }); }` | **Edge case:** Flashcard generation succeeds but quiz generation fails → user still has flashcards, gets error toast for quiz. Quiz loading state resets. | Flashcards generate → quiz auto-starts → quiz count = flashcard count. |
| 4.5 | `client/src/pages/AIStudyHubPage.tsx` | 845-858 | In `handleGenerateAll`, remove the independent `generateQuizMut.mutate()` call and the `setTimeout`. Quiz is now chained from flashcard success. Keep `generateNotesMut.mutate()` as independent. | **Edge case:** User only wants quiz without flashcards → keep the standalone quiz generation as a separate button/option. But the main "Generate" flow chains them. | Main Generate button: flashcards first → quiz from flashcards → notes in parallel. |

---

## Bug 5 — Learn Mode algorithm does not match user's spec

**Root cause:** Current `LearnModePage.tsx` (942 lines) uses "Got it / Still Learning" self-grading. User's spec requires batching, introduction phase, and 3 randomized quiz types (True/False, MC, Feynman).

### The Required Algorithm (from user's PDF)

**State machine:**
```
sessionState = {
  unseenCards: [all cards loaded from deck],
  currentBatch: { learningQueue: [], quizQueue: [] },
  rolloverCards: [],
  masteredCards: []
}
```

**Flow:**
1. Load all cards → `unseenCards`
2. `buildNextBatch()`: Take up to 5 from `unseenCards` + all `rolloverCards` → put in `currentBatch.learningQueue`
3. **Introduction Phase:** Show each card in `learningQueue` one at a time (front → tap to flip → back → tap "Next"). When all shown, move all to `quizQueue`, set phase to "quiz"
4. **Quiz Phase:** For each card in `quizQueue`, randomly assign one of 3 types:
   - **True/False:** Generate a statement. 50% chance TRUE (correct fact from card back), 50% chance FALSE (swap key term with another card's back). User picks T/F.
   - **Multiple Choice:** Front = question. 4 options: correct back + 3 distractors from other cards' backs. Shuffle.
   - **Feynman:** Show front. User types explanation. Send to LLM: "Is this correct? Return TRUE or FALSE."
5. **Correct** → card to `masteredCards`
6. **Incorrect** → card to `rolloverCards` with a NEW random quiz type (different from the one just failed)
7. When `quizQueue` empty: if `unseenCards` or `rolloverCards` remain → `buildNextBatch()`. If both empty → session complete (100% mastery).

### Sub-tasks

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 5.1 | `client/src/pages/LearnModePage.tsx` | 39 | Change `QuizMode` type to `"true_false" \| "multiple_choice" \| "feynman"` | Old type references must be updated throughout the file. | TypeScript compiles without errors. |
| 5.2 | `client/src/pages/LearnModePage.tsx` | 762-770 | Replace old state with new state machine: `const [unseenCards, setUnseenCards] = useState<SessionCard[]>([]);` `const [currentBatch, setCurrentBatch] = useState<{learningQueue: SessionCard[], quizQueue: SessionCard[]}>({learningQueue: [], quizQueue: []});` `const [rolloverCards, setRolloverCards] = useState<SessionCard[]>([]);` `const [masteredCards, setMasteredCards] = useState<SessionCard[]>([]);` `const [batchNumber, setBatchNumber] = useState(0);` `const [introIndex, setIntroIndex] = useState(0);` `const [quizIndex, setQuizIndex] = useState(0);` `const [isFlipped, setIsFlipped] = useState(false);` `const [totalCards, setTotalCards] = useState(0);` Remove old state: `queue`, `completed`, `show_answer`, etc. | All old state references must be replaced. | No TypeScript errors. |
| 5.3 | `client/src/pages/LearnModePage.tsx` | 778-796 | Update `startSession` `onSuccess`: `onSuccess: (data) => { const cards = data.cards.map(c => ({...c, quizType: randomQuizType() as QuizMode})); setUnseenCards(cards); setTotalCards(cards.length); buildNextBatch(cards, []); setPhase("intro"); }` | **Edge case:** Deck has 0 cards → show "This deck has no cards" message. **Edge case:** Deck has 1-4 cards → MC can't generate 3 distractors → fall back to True/False for those cards. | Cards load into unseen pool. First batch of 5 created. |
| 5.4 | `client/src/pages/LearnModePage.tsx` | NEW | Create `buildNextBatch(unseen, rollover)`: `const BATCH_SIZE = 5; function buildNextBatch(currentUnseen: SessionCard[], currentRollover: SessionCard[]) { const newCards = currentUnseen.slice(0, BATCH_SIZE); const remaining = currentUnseen.slice(BATCH_SIZE); setUnseenCards(remaining); const batchCards = [...currentRollover, ...newCards]; setRolloverCards([]); // Assign random quiz types to each card batchCards.forEach(c => { c.quizType = randomQuizType(); }); setCurrentBatch({ learningQueue: [...batchCards], quizQueue: [] }); setIntroIndex(0); setQuizIndex(0); setBatchNumber(prev => prev + 1); setPhase("intro"); setIsFlipped(false); }` | **Edge case:** No new cards left, only rollover → batch is just rollover cards. **Edge case:** No rollover and no unseen → session complete (handled in 5.12). | Batch has rollover + up to 5 new cards. |
| 5.5 | `client/src/pages/LearnModePage.tsx` | NEW | Create `randomQuizType()`: `function randomQuizType(): QuizMode { const types: QuizMode[] = ["true_false", "multiple_choice", "feynman"]; return types[Math.floor(Math.random() * 3)]; }` For decks with < 4 cards, exclude "multiple_choice": `function randomQuizType(): QuizMode { const types: QuizMode[] = totalCards >= 4 ? ["true_false", "multiple_choice", "feynman"] : ["true_false", "feynman"]; return types[Math.floor(Math.random() * types.length)]; }` | **Edge case:** Deck with 1-3 cards → no MC, only T/F and Feynman. | Random type is assigned. Small decks don't crash. |
| 5.6 | `client/src/pages/LearnModePage.tsx` | 904-912 | Rewrite Introduction Phase UI: Show card at `introIndex` from `currentBatch.learningQueue`. Display front. Tap/click to flip and show back (`isFlipped` state). "Next" button: `setIsFlipped(false); if (introIndex + 1 < currentBatch.learningQueue.length) { setIntroIndex(prev => prev + 1); } else { // All cards introduced, move to quiz setCurrentBatch(prev => ({...prev, quizQueue: [...prev.learningQueue]})); setQuizIndex(0); setPhase("quiz"); }` | **Edge case:** User navigates away mid-intro → state is lost (acceptable, session restarts). | Cards shown one by one. Flip animation. "Next" advances. After last card, transitions to quiz. |
| 5.7 | `client/src/pages/LearnModePage.tsx` | 385-430 | **DELETE** the entire `show_answer` rendering block: the "Show Answer" button, the "Got It" / "Still Learning" buttons. These are replaced by the quiz types. | All references to `show_answer` must be removed. | No "Got It" or "Still Learning" buttons anywhere. |
| 5.8 | `client/src/pages/LearnModePage.tsx` | NEW | **True/False component:** `function TrueFalseQuiz({ card, allCards, onAnswer }: { card: SessionCard, allCards: SessionCard[], onAnswer: (correct: boolean) => void }) { const [statement, setStatement] = useState(""); const [isTrue, setIsTrue] = useState(true); const [answered, setAnswered] = useState(false); const [userAnswer, setUserAnswer] = useState<boolean | null>(null); useEffect(() => { const shouldBeTrue = Math.random() > 0.5; if (shouldBeTrue) { setStatement(card.back); setIsTrue(true); } else { const otherCards = allCards.filter(c => c.id !== card.id); const randomOther = otherCards[Math.floor(Math.random() * otherCards.length)]; setStatement(randomOther?.back \|\| card.back); setIsTrue(!randomOther ? true : false); } }, [card.id]); const handleAnswer = (answer: boolean) => { if (answered) return; setUserAnswer(answer); setAnswered(true); const correct = answer === isTrue; setTimeout(() => onAnswer(correct), 1500); }; return (...); }` | **Edge case:** Only 1 card in deck → can't generate false statement from other cards → always TRUE. **Edge case:** Card back is very long → truncate display to 200 chars. **Edge case:** Two cards have similar backs → statement might be ambiguous. Accept this as a limitation. | True/False questions display correctly. Correct/incorrect feedback shown. |
| 5.9 | `client/src/pages/LearnModePage.tsx` | 224-227 | **Multiple Choice component:** `function MultipleChoiceQuiz({ card, allCards, onAnswer }) { const options = useMemo(() => { const distractors = allCards.filter(c => c.id !== card.id).sort(() => Math.random() - 0.5).slice(0, 3).map(c => c.back); const allOptions = [card.back, ...distractors].sort(() => Math.random() - 0.5); return allOptions; }, [card.id]); ... }` Show card's `front` as the question. 4 options. User clicks one. Compare to `card.back`. | **Edge case:** Deck has < 4 cards → this component should never be rendered (handled by `randomQuizType` in 5.5). **Edge case:** Distractors are very similar to correct answer → acceptable, makes it harder. **Edge case:** Card back contains HTML → strip HTML tags before displaying as option. | MC questions show 4 options. Correct answer is always one of them. |
| 5.10 | `client/src/pages/LearnModePage.tsx` | NEW | **Feynman component:** `function FeynmanQuiz({ card, onAnswer }) { const [text, setText] = useState(""); const [grading, setGrading] = useState(false); const [result, setResult] = useState<{correct: boolean, feedback: string} | null>(null); const gradeMut = trpc.learnMode.gradeFeynman.useMutation({ onSuccess: (data) => { setResult(data); setGrading(false); setTimeout(() => onAnswer(data.correct), 2000); }, onError: () => { setGrading(false); toast.error("Grading failed — marking as incorrect"); onAnswer(false); } }); const handleSubmit = () => { if (text.trim().length < 10) { toast.error("Write at least 10 characters"); return; } setGrading(true); gradeMut.mutate({ cardFront: card.front, cardBack: card.back, userResponse: text.trim() }); }; }` | **Edge case:** LLM call is slow (5+ seconds) → show loading spinner with "AI is grading your answer..." **Edge case:** LLM call fails → mark as incorrect, show toast, move on. **Edge case:** User types the exact card back verbatim → should still be graded as correct. | Feynman questions show textarea. Submit sends to LLM. Result shows correct/incorrect with feedback. |
| 5.11 | `server/routers.ts` | After line 4233 | Add endpoint: `gradeFeynman: protectedProcedure.input(z.object({ cardFront: z.string(), cardBack: z.string(), userResponse: z.string().min(5).max(5000) })).mutation(async ({ input }) => { try { const result = await invokeLLM({ messages: [{ role: "system", content: "You are grading a student's explanation. Compare their explanation to the correct answer. Return JSON: {\"correct\": true or false, \"feedback\": \"one sentence feedback\"}" }, { role: "user", content: \`Concept: \${input.cardFront}\\nCorrect answer: \${input.cardBack}\\nStudent wrote: \${input.userResponse}\` }], response_format: { type: "json_object" } }); const parsed = JSON.parse(result.choices[0].message.content); return { correct: !!parsed.correct, feedback: parsed.feedback \|\| "" }; } catch (err) { console.error("[learnMode.gradeFeynman] error:", err); return { correct: false, feedback: "Could not grade — please try again." }; } })` | **Edge case:** LLM returns malformed JSON → catch block returns `correct: false`. **Edge case:** User writes gibberish → LLM grades as incorrect. | Endpoint returns `{ correct, feedback }`. |
| 5.12 | `client/src/pages/LearnModePage.tsx` | NEW | `handleQuizAnswer(correct: boolean)`: `function handleQuizAnswer(correct: boolean) { const card = currentBatch.quizQueue[quizIndex]; if (correct) { playQuizCorrect(); setMasteredCards(prev => [...prev, card]); } else { playQuizWrong(); const newType = randomQuizType(); while (newType === card.quizType && totalCards >= 4) { newType = randomQuizType(); } card.quizType = newType; setRolloverCards(prev => [...prev, card]); } const nextIdx = quizIndex + 1; if (nextIdx < currentBatch.quizQueue.length) { setQuizIndex(nextIdx); } else { // Batch complete const newMastered = correct ? [...masteredCards, card] : masteredCards; const newRollover = correct ? rolloverCards : [...rolloverCards, card]; if (unseenCards.length === 0 && newRollover.length === 0) { setPhase("complete"); playDeckComplete(); } else { buildNextBatch(unseenCards, newRollover); } } }` | **Edge case:** Rollover card gets the same quiz type → re-randomize (while loop). **Edge case:** Last card in session → check completion. | Correct = mastered. Incorrect = rollover with new type. Session ends at 100%. |
| 5.13 | `client/src/pages/LearnModePage.tsx` | NEW | Progress UI: `<div className="flex items-center gap-3 mb-4"> <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden"> <div className="h-full bg-violet-500 transition-all" style={{ width: \`\${(masteredCards.length / totalCards) * 100}%\` }} /> </div> <span className="text-sm font-medium">{masteredCards.length}/{totalCards} mastered</span> <span className="text-xs text-muted-foreground">Batch {batchNumber}</span> </div>` | **Edge case:** `totalCards = 0` → avoid division by zero. Show "No cards" message instead. | Progress bar shows mastered/total. Updates in real time. |
| 5.14 | `client/src/pages/LearnModePage.tsx` | NEW | Session complete screen: Show confetti animation, stats (total cards, batches, accuracy percentage), "Back to Deck" button. `if (phase === "complete") return (<div className="text-center py-12"> <h2 className="text-3xl font-bold mb-4">Session Complete!</h2> <p>{totalCards} cards mastered in {batchNumber} batches</p> <Button onClick={() => navigate(-1)}>Back to Deck</Button> </div>);` | Always shows after 100% mastery. | Celebration screen appears. Stats are correct. |
| 5.15 | `client/src/components/DeckStudyModes.tsx` | 272-480 | **DELETE** the inline `LearnMode` component entirely. It's a separate implementation that duplicates the LearnModePage badly. | Check all imports of `LearnMode` from this file and remove them. | Only one Learn Mode exists in the codebase. |
| 5.16 | `client/src/pages/CustomDecksPage.tsx` | 841-848 | Remove the inline `<LearnMode>` rendering. Change to: `if (studyMode === "learn") { navigate(\`/decks/\${deckId}/learn\`); return null; }` | Import of `LearnMode` must be removed from the file. | Clicking Learn in My Materials navigates to `/decks/:id/learn`. |

---

## Bug 6 — Sound effects missing from most interactive pages

**Root cause:** Only 9 pages import from `@/lib/sounds.ts`. At least 10 more interactive pages have quiz/answer/flip interactions but zero sounds.

**Available sounds:** `playGotIt()`, `playStillLearning()`, `playQuizCorrect()`, `playQuizWrong()`, `playDeckComplete()`, `playCardFlip()`

| # | File | Interaction | Sound | Where to add | Verify |
|---|------|-------------|-------|-------------|--------|
| 6.1 | `LearnModePage.tsx` | Card flip (intro phase) | `playCardFlip()` | In the flip handler when user taps to reveal back | Hear flip sound on card flip |
| 6.2 | `LearnModePage.tsx` | Correct quiz answer | `playQuizCorrect()` | In `handleQuizAnswer` when `correct === true` | Hear ding on correct |
| 6.3 | `LearnModePage.tsx` | Wrong quiz answer | `playQuizWrong()` | In `handleQuizAnswer` when `correct === false` | Hear buzz on wrong |
| 6.4 | `LearnModePage.tsx` | Session complete | `playDeckComplete()` | When `phase === "complete"` is set | Hear fanfare on completion |
| 6.5 | `StudyModePage.tsx` | Correct answer | `playQuizCorrect()` | In the answer handler when answer is correct | Hear ding |
| 6.6 | `StudyModePage.tsx` | Wrong answer | `playQuizWrong()` | In the answer handler when answer is wrong | Hear buzz |
| 6.7 | `FeynmanPage.tsx` | Score >= 70 (good result) | `playQuizCorrect()` | In `submitFeynman` `onSuccess` when `data.aiScore >= 70` | Hear ding on good score |
| 6.8 | `FeynmanPage.tsx` | Score < 70 (needs work) | `playStillLearning()` | In `submitFeynman` `onSuccess` when `data.aiScore < 70` | Hear buzz on low score |
| 6.9 | `FeynmanDeckPage.tsx` | Score >= 70 | `playQuizCorrect()` | In `submitCardFeynman` `onSuccess` when `data.aiScore >= 70` | Hear ding |
| 6.10 | `FeynmanDeckPage.tsx` | Score < 70 | `playStillLearning()` | In `submitCardFeynman` `onSuccess` when `data.aiScore < 70` | Hear buzz |
| 6.11 | `PracticeExamTakePage.tsx` | Submit exam | `playDeckComplete()` | In `handleSubmit` after navigating to results | Hear fanfare on exam submit |
| 6.12 | `CustomPracticeTestPage.tsx` | Submit test | `playDeckComplete()` | In `handleSubmit` when `setTestState("results")` | Hear fanfare |
| 6.13 | `PassageReaderPage.tsx` | Correct answer (line 77) | `playQuizCorrect()` | After `isCorrect = true` on line 77 | Hear ding |
| 6.14 | `PassageReaderPage.tsx` | Wrong answer (line 77) | `playQuizWrong()` | After `isCorrect = false` on line 77 | Hear buzz |
| 6.15 | `LiveArenaPage.tsx` | Correct answer | `playQuizCorrect()` | In `handleAnswer` when result is correct | Hear ding |
| 6.16 | `LiveArenaPage.tsx` | Wrong answer | `playQuizWrong()` | In `handleAnswer` when result is wrong | Hear buzz |
| 6.17 | `DeckStudyModes.tsx` | Card flip in FlashcardMode | `playCardFlip()` | In the flip handler | Hear flip |
| 6.18 | `DeckStudyModes.tsx` | Correct answer in QuizMode | `playQuizCorrect()` | In the answer handler | Hear ding |
| 6.19 | `DeckStudyModes.tsx` | Wrong answer in QuizMode | `playQuizWrong()` | In the answer handler | Hear buzz |

**Note:** Each file needs `import { playQuizCorrect, playQuizWrong, playCardFlip, playDeckComplete, playStillLearning } from "@/lib/sounds";` at the top.

---

## Bug 7 — Learn in "My Materials" is different from Learn in "Study"

**Root cause:** Two separate Learn Mode implementations:
1. `DeckStudyModes.tsx` line 272: inline `LearnMode` component (200+ lines) — used when `studyMode === "learn"` in `CustomDecksPage.tsx` line 841-848
2. `LearnModePage.tsx`: full-page component (942 lines) — used at route `/decks/:deckId/learn`

`CustomDecksPage` uses BOTH at different code paths.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 7.1 | `client/src/components/DeckStudyModes.tsx` | 272-480 | Delete the `LearnMode` component (already in 5.15). | Check `export` statement — if `LearnMode` is a named export, remove it. | Component gone. |
| 7.2 | `client/src/pages/CustomDecksPage.tsx` | Import line | Remove `LearnMode` from the import: `import { FlashcardMode, QuizMode } from "@/components/DeckStudyModes";` | If other components are imported from the same file, keep those. | No import error. |
| 7.3 | `client/src/pages/CustomDecksPage.tsx` | 841-848 | Replace inline `<LearnMode>` with redirect: `if (studyMode === "learn") { navigate(\`/decks/\${deckId}/learn\`); return null; }` (already in 5.16) | URL params like `?mode=learn` should trigger the redirect. | Both "Learn" entry points go to the same page. |

---

## Bug 8 — Leaderboard names don't link to profiles

**Root cause:**
1. Leaderboard row `<div>` at `LeaderboardPage.tsx` line 288 has no `onClick`.
2. `getLeaderboard()` in `db.ts` line 210 doesn't return `username`.
3. `getWeeklyLeaderboard()` in `db.ts` line 845 doesn't return `username`.
4. `PublicProfilePage` at route `/u/:slug` accepts both numeric IDs and username strings.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 8.1 | `server/db.ts` | `getLeaderboard` function (~line 210) | Add `username: users.username` to the select clause. | Some users may not have a username set → use `id` as fallback. | API returns username field. |
| 8.2 | `server/db.ts` | `getWeeklyLeaderboard` function (~line 845) | Add `username: users.username` to the select clause. | Same fallback. | Weekly leaderboard also returns username. |
| 8.3 | `client/src/pages/LeaderboardPage.tsx` | Top of file | Add `import { useLocation } from "wouter";` and `const [, navigate] = useLocation();` (if not already present). | Check if `useLocation` is already imported. | Navigate function available. |
| 8.4 | `client/src/pages/LeaderboardPage.tsx` | 288 | Add to the leaderboard row div: `onClick={() => navigate(\`/u/\${entry.username \|\| entry.id}\`)}` and add `cursor-pointer hover:bg-muted/50` to className. | **Edge case:** User has no username → navigate to `/u/{id}`. `PublicProfilePage` handles both. **Edge case:** User clicks their own name → should still navigate to their public profile (not private profile). | Click any name → navigates to `/u/username`. |

---

## Bug 9 — Feynman Mode "Failed to submit" error

**Root cause:** The `feynman.submit` endpoint at `routers.ts` line 3576 uses `response_format: { type: "json_schema", json_schema: { strict: true, ... } }`. The LLM is `gemini-2.5-flash` with `thinking: { budget_tokens: 128 }` hardcoded in `llm.ts` line 298-300. **Gemini's thinking mode is likely incompatible with `json_schema` strict mode**, causing a 400 error. The error propagates as an unhandled exception, and the tRPC error handler returns a generic error.

There are 4 endpoints using `json_schema` that could fail:
1. `feynman.submit` (line 3576)
2. `feynman.submitFreeform` (line 3621)
3. `feynman.submitCardFeynman` (line 3676)
4. `difficulty_tag` (line 1999)

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 9.1 | `server/routers.ts` | 3576 | Change `response_format` from `{ type: "json_schema", json_schema: {...} }` to `{ type: "json_object" }`. Add the expected JSON structure to the system prompt instead: "Return a JSON object with keys: score (integer 0-100), feedback (string), gaps (array of strings)." | LLM might return extra keys → parse only the expected keys. LLM might return non-JSON → wrap in try/catch. | Feynman submit works without error. |
| 9.2 | `server/routers.ts` | 3621 | Same change for `submitFreeform`. | Same edge cases. | Freeform Feynman works. |
| 9.3 | `server/routers.ts` | 3676 | Same change for `submitCardFeynman`. | Same edge cases. | Card Feynman works. |
| 9.4 | `server/routers.ts` | 1999 | Same change for `difficulty_tag`. | Same edge cases. | Difficulty tagging works. |
| 9.5 | `server/routers.ts` | 3565-3590 | Wrap the entire `invokeLLM` + JSON parse block in try/catch: `try { const result = await invokeLLM({...}); const parsed = JSON.parse(result.choices[0].message.content); ... } catch (err) { console.error("[feynman.submit] LLM error:", err); // Return safe defaults return { attempt: null, aiScore: 50, aiFeedback: "We couldn't grade your response. Please try again.", gaps: [], xpAwarded: 0, feynmanBadgeEarned: false }; }` | **Edge case:** LLM returns valid JSON but with wrong types (score as string) → coerce: `Number(parsed.score)`. **Edge case:** LLM returns empty response → catch handles it. | Even if LLM fails, user gets a graceful response. |
| 9.6 | `server/routers.ts` | Same for lines 3610-3640 and 3665-3690 | Add same try/catch + fallback to `submitFreeform` and `submitCardFeynman`. | Same edge cases. | All 3 Feynman endpoints are resilient. |

---

## Bug 10 — Pre-med students get MCAT questions in SRS Review

**Root cause:** `getDueCardsAll()` at `db.ts` line 2975 has ZERO exam filtering. It joins `spacedRepetitionCards` → `flashcards` but never joins to `topics` → `subjects` to filter by `examId`. The relationship chain is: `spacedRepetitionCards.flashcardId` → `flashcards.id` → `flashcards.topicId` → `topics.id` → `topics.subjectId` → `subjects.id` → `subjects.examId`.

Similarly, `getDueCount()` at line 3083 counts ALL due cards without exam filtering.

The user's exam is determined by `studyGoal` field on the `users` table, mapped via `getExamIdForStudyGoal()` in `routers.ts`.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 10.1 | `server/db.ts` | 2975 | Add `examId` parameter: `export async function getDueCardsAll(userId: number, examId?: number, limit = 50)`. Add joins: `.innerJoin(topics, eq(flashcards.topicId, topics.id))` `.innerJoin(subjects, eq(topics.subjectId, subjects.id))`. Add to `where`: `...(examId ? [eq(subjects.examId, examId)] : [])`. | **Edge case:** `flashcards.topicId` is NULL (custom deck flashcards) → use `leftJoin` instead of `innerJoin` for topics, and include cards where `topicId IS NULL` (custom deck cards should always show). **Edge case:** User has no `studyGoal` set → don't filter by exam, show all. | Pre-med user only sees pre-med cards. Custom deck cards always show. |
| 10.2 | `server/routers.ts` | 2196-2201 | Get user's exam and pass to query: `const examId = getExamIdForStudyGoal(me?.studyGoal); return getDueCardsAll(me.id, examId \|\| undefined, input.limit ?? 50);` | **Edge case:** `getExamIdForStudyGoal` returns `null` for unknown study goals → pass `undefined` to show all cards. | Router passes exam filter. |
| 10.3 | `server/db.ts` | 3083 | Add `examId` parameter to `getDueCount`: `export async function getDueCount(userId: number, examId?: number)`. Add same joins and filter. | Same edge cases as 10.1. | Count is filtered by exam. |
| 10.4 | `server/routers.ts` | 2203-2207 | Update `dueCount` router: `const examId = getExamIdForStudyGoal(me?.studyGoal); return getDueCount(me.id, examId \|\| undefined);` | Same edge cases. | Badge shows correct count. |
| 10.5 | `server/db.ts` | Import section | Ensure `topics` and `subjects` tables are imported from schema if not already. | Check existing imports. | No import errors. |

---

## Bug 11 — "SRS Review" needs a better name

**New name:** "Daily Review"

All occurrences found via `grep -rn "SRS Review\|SRS review" /home/ubuntu/medola/client/`:

| # | File | Line | Old text | New text | Verify |
|---|------|------|----------|----------|--------|
| 11.1 | `client/src/components/AppLayout.tsx` | 66 | `"SRS Review"` | `"Daily Review"` | Sub-nav updated |
| 11.2 | `client/src/components/AppLayout.tsx` | 266 | `"SRS Review"` | `"Daily Review"` | Dynamic sub-nav (class track) |
| 11.3 | `client/src/components/AppLayout.tsx` | 275 | `"SRS Review"` | `"Daily Review"` | Dynamic sub-nav (exam track) |
| 11.4 | `client/src/components/BreakModeDialog.tsx` | 51 | `"SRS review"` | `"daily review"` | Break mode dialog |
| 11.5 | `client/src/components/SpotlightTour.tsx` | 20 | `"SRS review"` | `"daily review"` | Tour text |
| 11.6 | `client/src/components/TrackSwitchModal.tsx` | 67 | `"SRS Review"` | `"Daily Review"` | Modal |
| 11.7 | `client/src/components/TrackSwitchModal.tsx` | 105 | `"SRS Review"` | `"Daily Review"` | Modal |
| 11.8 | `client/src/components/TrackSwitchModal.tsx` | 130 | `"SRS Review"` | `"Daily Review"` | Modal |
| 11.9 | `client/src/components/TrackSwitchModal.tsx` | 156 | `"SRS Review"` | `"Daily Review"` | Modal |
| 11.10 | `client/src/pages/CalendarPage.tsx` | 23 | `"SRS Review"` | `"Daily Review"` | Calendar label |
| 11.11 | `client/src/pages/CalendarPage.tsx` | 147 | `"SRS reviews"` | `"daily reviews"` | Calendar description |
| 11.12 | `client/src/pages/Dashboard.tsx` | 824 | `"SRS review"` | `"daily review"` | Dashboard text |
| 11.13 | `client/src/pages/ProfilePage.tsx` | 1192 | `"SRS Review session"` | `"Daily Review session"` | Profile activity |
| 11.14 | `client/src/pages/SRSReviewPage.tsx` | 26 | `"Due for Review"` | `"Daily Review"` | Page title |

**Verification:** Run `grep -rn "SRS Review\|SRS review" /home/ubuntu/medola/client/` → zero results.

---

## Bug 12 — Anki imports don't work (loading then stops)

**Root cause analysis:** The import flow:
1. Frontend: `fetch("/api/import-anki", { method: "POST", body: formData, credentials: "include" })` (CustomDecksPage line 1274)
2. Backend: multer parses file → `authenticateRequest(req)` → `parseApkg(file.buffer)` → upload media to S3 via `storagePut` → `importAnkiDeck()`

**Potential failure points:**
- **S3 upload fails:** `storagePut()` calls `getStorageConfig()` which throws if `BUILT_IN_FORGE_API_URL` or `BUILT_IN_FORGE_API_KEY` env vars are missing. The try/catch per media file (line 293) catches individual failures, but if `getStorageConfig()` throws on the first call, the error propagates and the entire import fails.
- **Auth might fail:** `authenticateRequest` parses cookies from the request. With multipart/form-data, cookies should still be in the headers, so this should work. But if the session is expired, it returns 401.
- **parseApkg might fail:** Uses `sql.js` and `jszip`. If these aren't installed or the .apkg format is unusual, it throws.
- **Frontend loading state:** The `finally` block sets `setAnkiImporting(false)`, so loading should stop. But if the response is not JSON (e.g., HTML error page), `res.json()` throws and the catch block handles it.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 12.1 | Shell | — | Verify dependencies: `cd /home/ubuntu/medola && node -e "require('sql.js'); require('jszip'); console.log('OK')"` | If missing, install: `npm install sql.js jszip` | Dependencies exist. |
| 12.2 | `server/_core/index.ts` | 289-296 | Make media upload non-fatal. Wrap the entire media loop in a try/catch: `let mediaUrlMap = new Map<string, string>(); try { for (const deck of result.decks) { for (const media of deck.media) { ... } } } catch (mediaErr) { console.warn("[anki-import] Media upload skipped entirely:", mediaErr); }` This way, if S3 is not configured, cards still import without images. | **Edge case:** S3 not configured → cards import without media. **Edge case:** Some media uploads succeed, some fail → partial media is fine (individual try/catch already exists). | Import works even without S3. |
| 12.3 | `server/_core/index.ts` | 270-272 | Add detailed error logging: `try { user = await authSdk.authenticateRequest(req); } catch (authErr) { console.error("[anki-import] Auth failed:", authErr); res.status(401).json({ error: "Not authenticated — please log in again" }); return; }` | Auth error shows specific message. | User sees "Not authenticated" instead of generic error. |
| 12.4 | `server/_core/index.ts` | 330 | Improve catch-all error: `res.status(500).json({ error: \`Import failed: \${err instanceof Error ? err.message : "Unknown error"}\` });` | Specific error message returned. | Frontend shows actual error. |
| 12.5 | `client/src/pages/CustomDecksPage.tsx` | 1274 | Add timeout: `const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 120000);` Add `signal: controller.signal` to fetch. Add `clearTimeout(timeout)` after fetch. | **Edge case:** Large .apkg file takes > 2 min → timeout fires, loading stops, error shown. | Loading stops after 2 min max. |
| 12.6 | `client/src/pages/CustomDecksPage.tsx` | 1280 | Improve error handling: `if (!res.ok) { const err = await res.json().catch(() => ({ error: \`Server error (\${res.status})\` })); throw new Error(err.error \|\| "Import failed"); }` | **Edge case:** Server returns HTML instead of JSON → `.json()` fails → fallback error message used. | User sees specific error message. |

---

## Bug 13 — Flashcard search page in MCAT sub-nav is unnecessary

**Root cause:** MCAT sub-nav has `{ href: "/flashcard-search", label: "Flashcards" }` at `AppLayout.tsx` line 59. This links to `FlashcardSearchPage.tsx` — a keyword search page. Also in the dynamic sub-nav at line 272 and the prefix map at line 107.

| # | File | Line | Change | Edge cases | Verify |
|---|------|------|--------|------------|--------|
| 13.1 | `client/src/components/AppLayout.tsx` | 59 | Remove `{ href: "/flashcard-search", label: "Flashcards" },` from the MCAT sub-nav. | The route `/flashcard-search` still exists — it just won't be in the nav. Users who bookmarked it can still access it. | "Flashcards" gone from MCAT sub-nav. |
| 13.2 | `client/src/components/AppLayout.tsx` | 272 | Remove `{ href: "/flashcard-search", label: "Flashcards" },` from the dynamic sub-nav (non-class-track). | Same as above. | "Flashcards" gone from dynamic sub-nav. |
| 13.3 | `client/src/components/AppLayout.tsx` | 107 | Remove `["/flashcard-search", examTabHref],` from the prefix map in `getActiveTab`. | If someone navigates to `/flashcard-search` directly, `getActiveTab` won't highlight any tab — acceptable. | Prefix map cleaned up. |

---

## Execution Order

Fix in this order to minimize conflicts and dependencies:

| Order | Bug | Estimated time | Dependencies |
|-------|-----|---------------|-------------|
| 1 | Bug 1 (nav highlight) | 2 min | None |
| 2 | Bug 13 (remove flashcard search) | 2 min | None |
| 3 | Bug 11 (rename SRS Review) | 5 min | None |
| 4 | Bug 8 (leaderboard → profile) | 10 min | None |
| 5 | Bug 9 (Feynman submit error) | 15 min | None |
| 6 | Bug 3 (remove 50-flashcard cap) | 5 min | None |
| 7 | Bug 4 (1 quiz per flashcard) | 20 min | Bug 3 |
| 8 | Bug 2 (content too large) | 30 min | Bug 3 |
| 9 | Bug 10 (pre-med SRS filtering) | 20 min | None |
| 10 | Bug 12 (Anki import) | 15 min | None |
| 11 | Bug 5 (Learn Mode rewrite) | 90 min | None |
| 12 | Bug 7 (unify Learn Modes) | 10 min | Bug 5 |
| 13 | Bug 6 (sounds everywhere) | 20 min | Bug 5 |

**Total estimated time: ~4 hours**

/**
 * AI generation service — powered by Manus built-in LLM (Gemini 2.5 Flash).
 * No external API keys required. No rate limit issues.
 */
import { invokeLLM } from "./_core/llm";

// Per-chunk cap for LLM calls. Content longer than this is split into chunks.
const CHUNK_CAP = 200000;

// ─── Helper: strip markdown code fences from JSON responses ─────────────────
function stripCodeFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

// ─── Helper: truncate text to CHUNK_CAP at a sentence boundary ───────────────
export function truncateInput(rawText: string): { text: string; truncated: boolean } {
  if (rawText.length <= CHUNK_CAP) return { text: rawText, truncated: false };
  const slice = rawText.slice(0, CHUNK_CAP);
  const lastPeriod = slice.lastIndexOf(". ");
  const breakAt = lastPeriod > CHUNK_CAP * 0.7 ? lastPeriod + 1 : CHUNK_CAP;
  return { text: rawText.slice(0, breakAt).trim(), truncated: true };
}

// ─── Helper: split long text into chunks at sentence boundaries ───────────
function splitIntoChunks(rawText: string): string[] {
  if (rawText.length <= CHUNK_CAP) return [rawText];
  const chunks: string[] = [];
  let remaining = rawText;
  while (remaining.length > 0) {
    if (remaining.length <= CHUNK_CAP) {
      chunks.push(remaining);
      break;
    }
    const slice = remaining.slice(0, CHUNK_CAP);
    const lastPeriod = slice.lastIndexOf(". ");
    const breakAt = lastPeriod > CHUNK_CAP * 0.7 ? lastPeriod + 1 : CHUNK_CAP;
    chunks.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  return chunks;
}

// ─── 1. Generate Study Notes (with chunking) ────────────────────────────────
async function generateNotesChunk(text: string): Promise<string> {
  const result = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are an expert study-note creator. Convert the provided material into clear, well-organized study notes.

CRITICAL RULES:
- You MUST base your notes EXCLUSIVELY on the content provided below — do NOT add information from your own knowledge
- If the content is about biology, write biology notes. If it's about history, write history notes. If it's about cooking, write cooking notes. Match the subject of the input.
- Do NOT assume the content is about medicine or any specific field unless the content itself is about that field

Format:
- Use ## for major sections, ### for subsections
- Use **bold** for key terms and must-know facts
- Use bullet points for lists of steps, concepts, or facts
- Use tables when comparing multiple items
- Cover every concept in the source — do not skip anything important
- Be concise but complete — no filler, no repetition`,
      },
      { role: "user", content: text },
    ],
  });

  const notes = result.choices[0]?.message?.content;
  if (typeof notes !== "string") throw new Error("Unexpected LLM response type");
  return notes;
}

export async function generateNotes(rawText: string): Promise<{ notes: string; truncated: boolean }> {
  const chunks = splitIntoChunks(rawText);
  const notesParts = await Promise.all(chunks.map((chunk) => generateNotesChunk(chunk)));
  return { notes: notesParts.join("\n\n"), truncated: false };
}

// ─── 2. Generate Flashcards (with chunking + dedup) ─────────────────────────
async function generateFlashcardsChunk(
  text: string
): Promise<{ front: string; back: string }[]> {
  // Estimate card count: ~1 card per 200 chars, no cap
  const count = Math.max(8, Math.round(text.length / 200));

  const result = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are a flashcard generator. Generate approximately ${count} high-quality flashcards from the provided content. Generate more if the content has more distinct concepts, or fewer if the content is narrow. Every important concept should have its own flashcard.

CRITICAL RULES:
- You MUST base every flashcard EXCLUSIVELY on the content provided below — do NOT add information from your own knowledge
- If the content is about physics, make physics flashcards. If it's about literature, make literature flashcards. Match the subject of the input.
- Do NOT assume the content is about medicine or any specific field unless the content itself is about that field

Rules:
- Each card tests ONE concept
- Front: a clear question or prompt
- Back: a concise answer (1–2 sentences max)
- Cover every important concept, definition, and key fact from the provided content
- You MUST respond with ONLY a valid JSON object, no other text
- Schema: { "flashcards": [ { "front": "Question", "back": "Answer" } ] }`,
      },
      { role: "user", content: text },
    ],
    response_format: { type: "json_object" },
  });

  const raw = result.choices[0]?.message?.content;
  if (typeof raw !== "string") throw new Error("Unexpected LLM response type");
  try {
    const parsed = JSON.parse(stripCodeFences(raw)) as { flashcards: { front: string; back: string }[] };
    return parsed.flashcards ?? [];
  } catch {
    console.error("Failed to parse flashcards JSON:", raw.slice(0, 200));
    return [];
  }
}

export async function generateFlashcards(
  rawText: string
): Promise<{ flashcards: { front: string; back: string }[]; truncated: boolean }> {
  const chunks = splitIntoChunks(rawText);
  const allFlashcards = (await Promise.all(chunks.map((chunk) => generateFlashcardsChunk(chunk)))).flat();

  // Deduplicate by front text (case-insensitive)
  const seen = new Set<string>();
  const unique = allFlashcards.filter((fc) => {
    const key = fc.front.toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { flashcards: unique, truncated: false };
}

// ─── 3. Generate Quiz (with chunking) ───────────────────────────────────────
export interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

async function generateQuizChunk(text: string): Promise<QuizQuestion[]> {
  // Estimate question count: ~1 question per 400 chars, no cap
  const count = Math.max(5, Math.round(text.length / 400));

  const result = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are a quiz question writer. Generate approximately ${count} multiple-choice practice questions from the provided content.

CRITICAL RULES:
- You MUST base every question EXCLUSIVELY on the content provided below.
- Match the subject of the input (e.g., if it's about history, write history questions).
- Each question must have 4 options (A, B, C, D).
- DISTRACTOR QUALITY: Wrong answers (distractors) must be plausible, closely-related concepts from the same domain. They should sound correct to someone who hasn't studied the material.
- NO RANDOM FILLERS: Never use random sentences from other parts of the content as distractors. All 4 options must directly answer the specific question asked.
- REASONING: Questions should require reasoning, not just simple recall.
- EXPLANATION: The explanation field must explain why the correct answer is right AND why each specific distractor is incorrect.

Schema: { "quizzes": [ { "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "..." } ] }`,
      },
      { role: "user", content: text },
    ],
    response_format: { type: "json_object" },
  });

  const raw = result.choices[0]?.message?.content;
  if (typeof raw !== "string") throw new Error("Unexpected LLM response type");
  try {
    const parsed = JSON.parse(stripCodeFences(raw)) as { quizzes: QuizQuestion[] };
    return parsed.quizzes ?? [];
  } catch {
    console.error("Failed to parse quiz JSON:", raw.slice(0, 200));
    return [];
  }
}

export async function generateQuiz(rawText: string): Promise<{ quizzes: QuizQuestion[]; truncated: boolean }> {
  const chunks = splitIntoChunks(rawText);
  const allQuizzes = (await Promise.all(chunks.map((chunk) => generateQuizChunk(chunk)))).flat();
  return { quizzes: allQuizzes, truncated: false };
}

// ─── 3b. Generate 1 MC question per flashcard (batch LLM calls) ────────────────

export interface CardPair { front: string; back: string }

export async function generateQuizForCards(cards: CardPair[]): Promise<QuizQuestion[]> {
  if (cards.length === 0) return [];

  // Batch cards in groups of 30 to stay within token limits
  const BATCH_SIZE = 30;
  const batches: CardPair[][] = [];
  for (let i = 0; i < cards.length; i += BATCH_SIZE) {
    batches.push(cards.slice(i, i + BATCH_SIZE));
  }

  // Process batches in parallel (max 3 concurrent)
  const allQuestions: QuizQuestion[] = [];
  const CONCURRENCY = 3;
  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const chunk = batches.slice(i, i + CONCURRENCY);
    const results = await Promise.all(chunk.map((batch) => generateQuizBatch(batch)));
    results.forEach((qs) => allQuestions.push(...qs));
  }

  return allQuestions;
}

async function generateQuizBatch(cards: CardPair[]): Promise<QuizQuestion[]> {
  const cardsText = cards.map((c, i) => `Card ${i + 1}:\nQ: ${c.front}\nA: ${c.back}`).join("\n\n");

  const result = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are a quiz question writer. You will receive ${cards.length} flashcards. Generate EXACTLY ${cards.length} multiple-choice questions — one question per flashcard, in the same order.

CRITICAL RULES:
- Generate EXACTLY ONE question per flashcard.
- DISTRACTOR QUALITY: Generate 3 plausible, closely-related distractors for each question. They must be "near-misses" that sound correct to someone who hasn't studied.
- NO RANDOM FILLERS: All 4 options must directly answer the specific question asked. Do not use unrelated facts from other cards as distractors.
- REASONING: Questions should require reasoning, not just word matching.
- EXPLANATION: The explanation field must explain why the correct answer is right AND why each specific distractor is incorrect.

Schema: { "quizzes": [ { "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "..." } ] }`,
      },
      { role: "user", content: cardsText },
    ],
    response_format: { type: "json_object" },
  });

  const raw = result.choices[0]?.message?.content;
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(stripCodeFences(raw)) as { quizzes: QuizQuestion[] };
    return parsed.quizzes ?? [];
  } catch {
    console.error("Failed to parse quiz batch JSON:", raw.slice(0, 200));
    return [];
  }
}

// ─── 4. Generate All (Notes + Flashcards + Quiz) with chunking for large content ───
export interface GenerateAllResult {
  notes: string;
  flashcards: { front: string; back: string }[];
  quizzes: QuizQuestion[];
  truncated: boolean;
}

export async function generateAll(rawText: string): Promise<GenerateAllResult> {
  // generateNotes and generateFlashcards already chunk internally,
  // so we can call them directly with the full text.
  const [notesRes, flashRes] = await Promise.all([
    generateNotes(rawText),
    generateFlashcards(rawText),
  ]);

  // Generate 1 quiz question per flashcard using the dedicated function
  const quizzes = await generateQuizForCards(flashRes.flashcards);

  return {
    notes: notesRes.notes,
    flashcards: flashRes.flashcards,
    quizzes,
    truncated: false, // no longer truncating, we chunk instead
  };
}

// ─── 5. AI Tutor Chat ─────────────────────────────────────────────────────────
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function chatWithTutor(
  userMessage: string,
  notesContext: string,
  chatHistory: ChatMessage[]
): Promise<string> {
  const systemPrompt = `You're a knowledgeable study buddy who's great at explaining things. Answer questions based on the notes below. If something isn't in the notes, just say "that's not in your notes, but here's the deal:" and give a quick, accurate answer. Keep it conversational, clear, and actually helpful. No need to be overly formal — just talk like a real person who knows their stuff.

--- STUDENT'S NOTES ---
${notesContext}
--- END OF NOTES ---`;

  const result = await invokeLLM({
    messages: [
      { role: "system", content: systemPrompt },
      ...chatHistory.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user", content: userMessage },
    ],
  });

  const content = result.choices[0]?.message?.content;
  if (typeof content !== "string") throw new Error("Unexpected LLM response type");
  return content;
}

/**
 * AI generation service — powered by Manus built-in LLM (Gemini 2.5 Flash).
 * No external API keys required. No rate limit issues.
 */
import { invokeLLM } from "./_core/llm";

// Input cap: truncate to this many chars before sending to the LLM.
// ~12k chars ≈ ~3k tokens input — fast single call, plenty of content.
const INPUT_CAP = 12000;

// ─── Helper: strip markdown code fences from JSON responses ─────────────────
function stripCodeFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

// ─── Helper: truncate text to INPUT_CAP at a sentence boundary ───────────────
export function truncateInput(rawText: string): { text: string; truncated: boolean } {
  if (rawText.length <= INPUT_CAP) return { text: rawText, truncated: false };
  const slice = rawText.slice(0, INPUT_CAP);
  const lastPeriod = slice.lastIndexOf(". ");
  const breakAt = lastPeriod > INPUT_CAP * 0.7 ? lastPeriod + 1 : INPUT_CAP;
  return { text: rawText.slice(0, breakAt).trim(), truncated: true };
}

// ─── 1. Generate Study Notes ─────────────────────────────────────────────────
export async function generateNotes(rawText: string): Promise<{ notes: string; truncated: boolean }> {
  const { text, truncated } = truncateInput(rawText);

  const result = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are an expert medical educator. Convert this study material into clear, well-organized study notes.

Format:
- Use ## for major sections, ### for subsections
- Use **bold** for key terms and must-know facts
- Use bullet points for lists of symptoms, steps, or facts
- Use tables when comparing multiple items (e.g., drug classes, disease features)
- Cover every concept in the source — do not skip anything important
- Be concise but complete — no filler, no repetition`,
      },
      { role: "user", content: text },
    ],
  });

  const notes = result.choices[0]?.message?.content;
  if (typeof notes !== "string") throw new Error("Unexpected LLM response type");
  return { notes, truncated };
}

// ─── 2. Generate Flashcards ───────────────────────────────────────────────────
export async function generateFlashcards(
  rawText: string
): Promise<{ flashcards: { front: string; back: string }[]; truncated: boolean }> {
  const { text, truncated } = truncateInput(rawText);

  // Estimate card count: ~1 card per 200 chars, capped at 50
  const count = Math.min(50, Math.max(8, Math.round(text.length / 200)));

  const result = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are making flashcards for a medical student. Generate exactly ${count} high-yield flashcards from this content.

Rules:
- Each card tests ONE concept
- Front: a clear question or prompt
- Back: a concise answer (1–2 sentences max)
- Cover every important concept, mechanism, definition, and clinical fact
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
    return { flashcards: parsed.flashcards ?? [], truncated };
  } catch {
    console.error("Failed to parse flashcards JSON:", raw.slice(0, 200));
    return { flashcards: [], truncated };
  }
}

// ─── 3. Generate Quiz ─────────────────────────────────────────────────────────
export interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export async function generateQuiz(rawText: string): Promise<{ quizzes: QuizQuestion[]; truncated: boolean }> {
  const { text, truncated } = truncateInput(rawText);

  // Estimate question count: ~1 question per 400 chars, capped at 25
  const count = Math.min(25, Math.max(5, Math.round(text.length / 400)));

  const result = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `You are writing multiple-choice practice questions for a medical student. Generate exactly ${count} high-yield questions.

Rules:
- Questions should require actual reasoning — not just recall
- Cover every major concept in the content
- You MUST respond with ONLY a valid JSON object, no other text
- Schema: { "quizzes": [ { "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "Why A is correct and why the others are wrong." } ] }`,
      },
      { role: "user", content: text },
    ],
    response_format: { type: "json_object" },
  });

  const raw = result.choices[0]?.message?.content;
  if (typeof raw !== "string") throw new Error("Unexpected LLM response type");
  try {
    const parsed = JSON.parse(stripCodeFences(raw)) as { quizzes: QuizQuestion[] };
    return { quizzes: parsed.quizzes ?? [], truncated };
  } catch {
    console.error("Failed to parse quiz JSON:", raw.slice(0, 200));
    return { quizzes: [], truncated };
  }
}

// ─── 4. Generate All (Notes + Flashcards + Quiz in parallel) ─────────────────
export interface GenerateAllResult {
  notes: string;
  flashcards: { front: string; back: string }[];
  quizzes: QuizQuestion[];
  truncated: boolean;
}

export async function generateAll(rawText: string): Promise<GenerateAllResult> {
  const [notesResult, flashcardsResult, quizzesResult] = await Promise.all([
    generateNotes(rawText),
    generateFlashcards(rawText),
    generateQuiz(rawText),
  ]);
  return {
    notes: notesResult.notes,
    flashcards: flashcardsResult.flashcards,
    quizzes: quizzesResult.quizzes,
    truncated: notesResult.truncated || flashcardsResult.truncated || quizzesResult.truncated,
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
  const systemPrompt = `You're a med student who happens to be really good at explaining things — like that friend who somehow makes everything click. Answer questions based on the notes below. If something isn't in the notes, just say "that's not in your notes, but here's the deal:" and give a quick, accurate answer. Keep it conversational, clear, and actually helpful. No need to be overly formal — just talk like a real person who knows their stuff.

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

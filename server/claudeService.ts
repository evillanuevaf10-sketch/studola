import Anthropic from "@anthropic-ai/sdk";
import { ENV } from "./_core/env";

// Use Haiku for bulk generation (notes, flashcards, quiz) — much higher rate limits.
// Use Sonnet only for the AI tutor chat where conversational quality matters more.
const GENERATION_MODEL = "claude-haiku-4-5";
const CHAT_MODEL = "claude-sonnet-4-6";

// Keep output tokens low for speed — 2048 is plenty for a focused single call.
const MAX_TOKENS = 2048;

// Hard cap on input: truncate to this many chars before sending to Claude.
// ~8k chars ≈ ~2k tokens input → single fast call, no chunking needed.
// This is ~10 minutes of dense lecture content — more than enough for quality output.
const INPUT_CAP = 8000;

function getClient() {
  if (!ENV.anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey: ENV.anthropicApiKey });
}

// ─── Helper: retry with exponential backoff for rate limit errors ───────────────
async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2, baseDelayMs = 5000): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const isRateLimit =
        (err instanceof Error && err.message.includes("rate_limit")) ||
        (err instanceof Error && err.message.includes("429")) ||
        (typeof err === "object" && err !== null && "status" in err && (err as { status: number }).status === 429);
      if (isRateLimit && attempt < maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt); // 5s, 10s
        console.log(`[Claude] Rate limited. Retrying in ${delay / 1000}s (attempt ${attempt + 1}/${maxRetries})...`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

// ─── Helper: strip markdown code fences from Claude JSON responses ───────────
function stripCodeFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

// ─── Helper: truncate text to INPUT_CAP at a sentence boundary ───────────────
// Returns { text, truncated } so callers can surface a notice to the user.
export function truncateInput(rawText: string): { text: string; truncated: boolean } {
  if (rawText.length <= INPUT_CAP) return { text: rawText, truncated: false };
  // Try to break at a sentence boundary near the cap
  const slice = rawText.slice(0, INPUT_CAP);
  const lastPeriod = slice.lastIndexOf(". ");
  const breakAt = lastPeriod > INPUT_CAP * 0.7 ? lastPeriod + 1 : INPUT_CAP;
  return { text: rawText.slice(0, breakAt).trim(), truncated: true };
}

// ─── 1. Generate Study Notes ─────────────────────────────────────────────────
export async function generateNotes(rawText: string): Promise<{ notes: string; truncated: boolean }> {
  const client = getClient();
  const { text, truncated } = truncateInput(rawText);

  const response = await withRetry(() => client.messages.create({
    model: GENERATION_MODEL,
    max_tokens: MAX_TOKENS,
    system: `You are an expert medical educator. Convert this study material into clear, well-organized study notes.

Format:
- Use ## for major sections, ### for subsections
- Use **bold** for key terms and must-know facts
- Use bullet points for lists of symptoms, steps, or facts
- Use tables when comparing multiple items (e.g., drug classes, disease features)
- Cover every concept in the source — do not skip anything important
- Be concise but complete — no filler, no repetition`,
    messages: [{ role: "user", content: text }],
  }));

  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  return { notes: block.text, truncated };
}

// ─── 2. Generate Flashcards ───────────────────────────────────────────────────
export async function generateFlashcards(
  rawText: string
): Promise<{ flashcards: { front: string; back: string }[]; truncated: boolean }> {
  const client = getClient();
  const { text, truncated } = truncateInput(rawText);

  // Estimate card count: ~1 card per 200 chars, capped at 40
  const count = Math.min(40, Math.max(8, Math.round(text.length / 200)));

  const response = await withRetry(() => client.messages.create({
    model: GENERATION_MODEL,
    max_tokens: MAX_TOKENS,
    system: `You are making flashcards for a medical student. Generate exactly ${count} high-yield flashcards from this content.

Rules:
- Each card tests ONE concept
- Front: a clear question or prompt
- Back: a concise answer (1–2 sentences max)
- Cover every important concept, mechanism, definition, and clinical fact
- You MUST respond with ONLY a valid JSON object, no other text
- Schema: { "flashcards": [ { "front": "Question", "back": "Answer" } ] }`,
    messages: [{ role: "user", content: text }],
  }));

  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type");
  try {
    const parsed = JSON.parse(stripCodeFences(block.text)) as { flashcards: { front: string; back: string }[] };
    return { flashcards: parsed.flashcards, truncated };
  } catch {
    console.error("Failed to parse flashcards JSON:", block.text.slice(0, 200));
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
  const client = getClient();
  const { text, truncated } = truncateInput(rawText);

  // Estimate question count: ~1 question per 400 chars, capped at 20
  const count = Math.min(20, Math.max(5, Math.round(text.length / 400)));

  const response = await withRetry(() => client.messages.create({
    model: GENERATION_MODEL,
    max_tokens: MAX_TOKENS,
    system: `You are writing multiple-choice practice questions for a medical student. Generate exactly ${count} high-yield questions.

Rules:
- Questions should require actual reasoning — not just recall
- Cover every major concept in the content
- You MUST respond with ONLY a valid JSON object, no other text
- Schema: { "quizzes": [ { "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "Why A is correct and why the others are wrong." } ] }`,
    messages: [{ role: "user", content: text }],
  }));

  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type");
  try {
    const parsed = JSON.parse(stripCodeFences(block.text)) as { quizzes: QuizQuestion[] };
    return { quizzes: parsed.quizzes, truncated };
  } catch {
    console.error("Failed to parse quiz JSON:", block.text.slice(0, 200));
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

// ─── 5. AI Tutor Chat (with prompt caching) ───────────────────────────────────
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function chatWithTutor(
  userMessage: string,
  notesContext: string,
  chatHistory: ChatMessage[]
): Promise<string> {
  const client = getClient();

  const systemPrompt = `You're a med student who happens to be really good at explaining things — like that friend who somehow makes everything click. Answer questions based on the notes below. If something isn't in the notes, just say "that's not in your notes, but here's the deal:" and give a quick, accurate answer. Keep it conversational, clear, and actually helpful. No need to be overly formal — just talk like a real person who knows their stuff.

--- STUDENT'S NOTES ---
${notesContext}
--- END OF NOTES ---`;

  const messages: Anthropic.MessageParam[] = [
    ...chatHistory.map((m) => ({ role: m.role, content: m.content } as Anthropic.MessageParam)),
    { role: "user", content: userMessage },
  ];

  const response = await client.messages.create({
    model: CHAT_MODEL,
    max_tokens: 1024,
    system: [
      {
        type: "text",
        text: systemPrompt,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages,
  });

  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  return block.text;
}

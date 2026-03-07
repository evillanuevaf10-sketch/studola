import Anthropic from "@anthropic-ai/sdk";
import { ENV } from "./_core/env";

// Use Haiku for bulk generation (notes, flashcards, quiz) — much higher rate limits.
// Use Sonnet only for the AI tutor chat where conversational quality matters more.
const GENERATION_MODEL = "claude-haiku-4-5";
const CHAT_MODEL = "claude-sonnet-4-6";
// Haiku has a much higher output token rate limit, so 4096 per call is safe.
const MAX_TOKENS = 4096;

// Smaller chunks = fewer tokens per call = less rate limit pressure.
// ~8k chars ≈ ~2k tokens input, which keeps output well under 4096.
const CHUNK_SIZE = 8000;

function getClient() {
  if (!ENV.anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey: ENV.anthropicApiKey });
}

// ─── Helper: retry with exponential backoff for rate limit errors ───────────────
async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3, baseDelayMs = 8000): Promise<T> {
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
        const delay = baseDelayMs * Math.pow(2, attempt); // 8s, 16s, 32s
        console.log(`[Claude] Rate limited. Retrying in ${delay / 1000}s (attempt ${attempt + 1}/${maxRetries})...`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

// ─── Helper: strip markdown code fences from Claude JSON responses ──────────────────
function stripCodeFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

// ─── Helper: split text into overlapping chunks ───────────────────────────────
// Splits on paragraph/sentence boundaries where possible to preserve context.
function chunkText(text: string, maxSize = CHUNK_SIZE): string[] {
  if (text.length <= maxSize) return [text];

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = start + maxSize;
    if (end >= text.length) {
      chunks.push(text.slice(start));
      break;
    }
    // Try to break at a paragraph boundary first, then sentence
    const paragraphBreak = text.lastIndexOf("\n\n", end);
    const sentenceBreak = text.lastIndexOf(". ", end);
    const breakAt =
      paragraphBreak > start + maxSize * 0.5
        ? paragraphBreak
        : sentenceBreak > start + maxSize * 0.5
        ? sentenceBreak + 1
        : end;

    chunks.push(text.slice(start, breakAt));
    // 500-char overlap to preserve context across chunk boundaries
    start = Math.max(start + 1, breakAt - 500);
  }

  return chunks;
}

// ─── Helper: estimate cards per chunk ────────────────────────────────────────
function estimateCardCountForChunk(text: string): number {
  const chars = text.trim().length;
  const estimate = Math.round(chars / 150);
  return Math.max(5, Math.min(estimate, 30)); // 5–30 cards per chunk
}

function estimateQuizCountForChunk(text: string): number {
  const chars = text.trim().length;
  const estimate = Math.round(chars / 300);
  return Math.max(3, Math.min(estimate, 20)); // 3–20 questions per chunk
}

// ─── 1. Generate Study Notes ─────────────────────────────────────────────────
// For notes we use a two-pass approach on large content:
// - If content fits in one call, generate directly
// - If large, generate notes per chunk then merge into a final outline
export async function generateNotes(rawText: string): Promise<string> {
  const client = getClient();

  if (rawText.length <= CHUNK_SIZE * 2) {
    // Single call — comprehensive notes
    const response = await withRetry(() => client.messages.create({
      model: GENERATION_MODEL,
      max_tokens: MAX_TOKENS,
      system: `You are an expert medical educator and note-taker. Your job is to convert raw study material into COMPREHENSIVE, DETAILED study notes that cover EVERY concept, fact, mechanism, definition, and clinical pearl in the source material — nothing should be left out.

Format requirements:
- Use Markdown with ## for major sections, ### for subsections
- Use **bold** for key terms, mechanisms, and must-know facts
- Use bullet points for lists of facts, symptoms, steps
- Use tables where comparing multiple items (e.g., drug classes, disease features)
- Include ALL definitions, ALL mechanisms, ALL clinical correlations mentioned
- Do NOT summarize or condense — be thorough and complete
- Do NOT add information not present in the source material`,
      messages: [{ role: "user", content: rawText }],
    }));
    const block = response.content[0];
    if (block.type !== "text") throw new Error("Unexpected response type from Claude");
    return block.text;
  }

  // Large content: generate notes per chunk, then merge
  const chunks = chunkText(rawText, CHUNK_SIZE * 2);
  const chunkNotes = await Promise.all(
    chunks.map((chunk, i) =>
      withRetry(() => client.messages.create({
        model: GENERATION_MODEL,
        max_tokens: MAX_TOKENS,
        system: `You are an expert medical note-taker. Convert this section of study material (part ${i + 1} of ${chunks.length}) into detailed notes covering EVERY concept. Use ## headings, **bold** for key terms, bullet points, and tables where helpful. Be thorough — do not summarize.`,
        messages: [{ role: "user", content: chunk }],
      })).then(r => {
        const b = r.content[0];
        if (b.type !== "text") throw new Error("Unexpected response type");
        return b.text;
      })
    )
  );

  // Merge: combine all chunk notes into one organized document
  const mergeResponse = await withRetry(() => client.messages.create({
    model: GENERATION_MODEL,
    max_tokens: MAX_TOKENS,
    system: `You are an expert medical educator. You have been given notes from multiple sections of the same study material. Merge them into one cohesive, well-organized study document. Remove duplicates, fix any overlapping content, and ensure logical flow. Keep ALL content — do not remove or condense any facts. Use ## for major sections, ### for subsections, **bold** for key terms.`,
    messages: [{ role: "user", content: chunkNotes.join("\n\n---\n\n") }],
  }));
  const mergeBlock = mergeResponse.content[0];
  if (mergeBlock.type !== "text") throw new Error("Unexpected response type from Claude");
  return mergeBlock.text;
}

// ─── 2. Generate Flashcards (chunked for large content) ───────────────────────
export async function generateFlashcards(
  notesText: string
): Promise<{ front: string; back: string }[]> {
  const client = getClient();
  const chunks = chunkText(notesText);

  const chunkResults = await Promise.all(
    chunks.map((chunk) => {
      const count = estimateCardCountForChunk(chunk);
      return withRetry(() => client.messages.create({
        model: GENERATION_MODEL,
        max_tokens: MAX_TOKENS,
        system: `You are making flashcards for a medical student. Generate exactly ${count} high-yield flashcards from this content. Cover every important concept, mechanism, definition, drug, and clinical fact. Each card tests ONE concept — front is a clear question or prompt, back is a concise answer (1–3 sentences max). You MUST respond with ONLY a valid JSON object, no other text. Schema: { "flashcards": [ { "front": "Question", "back": "Answer" } ] }`,
        messages: [{ role: "user", content: chunk }],
      })).then(r => {
        const b = r.content[0];
        if (b.type !== "text") throw new Error("Unexpected response type");
        try {
          const parsed = JSON.parse(stripCodeFences(b.text)) as { flashcards: { front: string; back: string }[] };
          return parsed.flashcards;
        } catch {
          // If JSON parse fails, return empty array for this chunk rather than crashing
          console.error("Failed to parse flashcards JSON for chunk:", b.text.slice(0, 200));
          return [] as { front: string; back: string }[];
        }
      });
    })
  );

  // Flatten all chunks and deduplicate by front text
  const allCards = chunkResults.flat();
  const seen = new Set<string>();
  return allCards.filter(card => {
    const key = card.front.toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── 3. Generate Quiz (chunked for large content) ─────────────────────────────
export interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export async function generateQuiz(notesText: string): Promise<QuizQuestion[]> {
  const client = getClient();
  const chunks = chunkText(notesText);

  const chunkResults = await Promise.all(
    chunks.map((chunk) => {
      const count = estimateQuizCountForChunk(chunk);
      return withRetry(() => client.messages.create({
        model: GENERATION_MODEL,
        max_tokens: MAX_TOKENS,
        system: `You are writing multiple-choice practice questions for a medical student. Generate exactly ${count} high-yield questions from this content. Questions should require actual clinical reasoning — not just recall. Cover every major concept. You MUST respond with ONLY a valid JSON object, no other text. Schema: { "quizzes": [ { "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "Why A is correct and why the others are wrong." } ] }`,
        messages: [{ role: "user", content: chunk }],
      })).then(r => {
        const b = r.content[0];
        if (b.type !== "text") throw new Error("Unexpected response type");
        try {
          const parsed = JSON.parse(stripCodeFences(b.text)) as { quizzes: QuizQuestion[] };
          return parsed.quizzes;
        } catch {
          console.error("Failed to parse quiz JSON for chunk:", b.text.slice(0, 200));
          return [] as QuizQuestion[];
        }
      });
    })
  );

  // Flatten and deduplicate by question text
  const allQuestions = chunkResults.flat();
  const seen = new Set<string>();
  return allQuestions.filter(q => {
    const key = q.question.toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── 4. Generate All (Notes + Flashcards + Quiz in parallel) ─────────────────
export interface GenerateAllResult {
  notes: string;
  flashcards: { front: string; back: string }[];
  quizzes: QuizQuestion[];
}

export async function generateAll(rawText: string): Promise<GenerateAllResult> {
  const [notes, flashcards, quizzes] = await Promise.all([
    generateNotes(rawText),
    generateFlashcards(rawText),
    generateQuiz(rawText),
  ]);
  return { notes, flashcards, quizzes };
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

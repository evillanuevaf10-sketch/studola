import Anthropic from "@anthropic-ai/sdk";
import { ENV } from "./_core/env";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 8192; // raised to support large decks

function getClient() {
  if (!ENV.anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey: ENV.anthropicApiKey });
}

// ─── Helper: strip markdown code fences from Claude JSON responses ────────────
function stripCodeFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

// ─── Helper: estimate how many cards/questions to generate ───────────────────
// ~1 flashcard per 150 chars of source content, capped at 100 per call
function estimateCardCount(text: string): number {
  const chars = text.trim().length;
  const estimate = Math.round(chars / 150);
  return Math.max(10, Math.min(estimate, 100));
}

function estimateQuizCount(text: string): number {
  const chars = text.trim().length;
  const estimate = Math.round(chars / 300);
  return Math.max(10, Math.min(estimate, 60));
}

// ─── 1. Generate Study Notes ─────────────────────────────────────────────────
export async function generateNotes(rawText: string): Promise<string> {
  const client = getClient();
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system:
      "You're a med student who's really good at breaking down complex material. Take this raw lecture/study content and turn it into clean, organized study notes. Focus on the high-yield stuff — key concepts, mechanisms, definitions, anything that's actually going to show up on an exam. Use Markdown with clear headings (##), subheadings (###), bullet points, and **bold** for important terms. Stick to what's in the source material — don't add stuff that isn't there.",
    messages: [{ role: "user", content: rawText }],
  });
  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  return block.text;
}

// ─── 2. Generate Flashcards ───────────────────────────────────────────────────
export async function generateFlashcards(
  notesText: string
): Promise<{ front: string; back: string }[]> {
  const client = getClient();
  const count = estimateCardCount(notesText);
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: `You're a med student making flashcards for a study session. Generate ${count} high-yield flashcards from these notes — cover every important concept, mechanism, definition, and fact. Each card should test one concept — keep the front as a clear question or prompt, and the back as a concise answer. You MUST respond with ONLY a valid JSON object — no other text before or after it. Use this exact schema: { "flashcards": [ { "front": "Question or concept", "back": "Answer or definition" } ] }`,
    messages: [{ role: "user", content: notesText }],
  });
  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  const parsed = JSON.parse(stripCodeFences(block.text)) as { flashcards: { front: string; back: string }[] };
  return parsed.flashcards;
}

// ─── 3. Generate Quiz ─────────────────────────────────────────────────────────
export interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export async function generateQuiz(notesText: string): Promise<QuizQuestion[]> {
  const client = getClient();
  const count = estimateQuizCount(notesText);
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: `You're a med student writing practice questions for your study group. Generate ${count} solid multiple-choice questions from these notes — cover every major concept. Make them require actual thinking — not just memorization. You MUST respond with ONLY a valid JSON object. Use this exact schema: { "quizzes": [ { "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "Why A is correct and why the others are wrong." } ] }`,
    messages: [{ role: "user", content: notesText }],
  });
  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  const parsed = JSON.parse(stripCodeFences(block.text)) as { quizzes: QuizQuestion[] };
  return parsed.quizzes;
}

// ─── 4. Generate All (Notes + Flashcards + Quiz in one call) ──────────────────
export interface GenerateAllResult {
  notes: string;
  flashcards: { front: string; back: string }[];
  quizzes: QuizQuestion[];
}

export async function generateAll(rawText: string): Promise<GenerateAllResult> {
  const client = getClient();
  const cardCount = estimateCardCount(rawText);
  const quizCount = estimateQuizCount(rawText);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: `You are an expert medical educator. Given raw study material, produce three things in a single JSON response:
1. Comprehensive study notes in Markdown (headings, bold key terms, bullet points)
2. ${cardCount} high-yield flashcards covering every important concept, mechanism, definition, and fact
3. ${quizCount} multiple-choice quiz questions requiring real clinical reasoning

You MUST respond with ONLY a valid JSON object — no other text. Use this exact schema:
{
  "notes": "## Markdown notes here...",
  "flashcards": [{ "front": "Question or concept", "back": "Answer or definition" }],
  "quizzes": [{ "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "..." }]
}`,
    messages: [{ role: "user", content: rawText }],
  });

  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  const parsed = JSON.parse(stripCodeFences(block.text)) as GenerateAllResult;
  return parsed;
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
    model: MODEL,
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

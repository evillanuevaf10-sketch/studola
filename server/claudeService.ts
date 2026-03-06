import Anthropic from "@anthropic-ai/sdk";
import { ENV } from "./_core/env";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 4096;

function getClient() {
  if (!ENV.anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey: ENV.anthropicApiKey });
}

// ─── Helper: strip markdown code fences from Claude JSON responses ────────────
// Claude sometimes wraps JSON in ```json ... ``` even when told not to.
function stripCodeFences(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

// ─── 1. Generate Study Notes ─────────────────────────────────────────────────
export async function generateNotes(rawText: string): Promise<string> {
  const client = getClient();
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system:
      "You are an expert MCAT tutor and medical school professor. Take the provided raw lecture text and convert it into highly organized, hierarchical study notes. Focus on key concepts, definitions, mechanisms, and anything high-yield for the MCAT. Use Markdown with clear headings (##), subheadings (###), bullet points, and **bold** for key terms. Do not add information that is not in the source text.",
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
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system:
      'You are an MCAT tutor. Generate 15 high-yield flashcards from the provided notes. Each flashcard should test a single concept. You MUST respond with ONLY a valid JSON object — no other text before or after it. Use this exact schema: { "flashcards": [ { "front": "Question or concept", "back": "Answer or definition" } ] }',
    messages: [{ role: "user", content: notesText }],
  });
  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  const parsed = JSON.parse(stripCodeFences(block.text)) as { flashcards: { front: string; back: string }[] };
  return parsed.flashcards;
}

// ─── 3. Generate MCAT-Style Quiz ─────────────────────────────────────────────
export interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export async function generateQuiz(notesText: string): Promise<QuizQuestion[]> {
  const client = getClient();
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system:
      'You are an MCAT question writer. Generate 5 multiple-choice questions from the provided notes. Questions must be MCAT-style: they should require reasoning and application, not just recall. You MUST respond with ONLY a valid JSON object. Use this exact schema: { "quizzes": [ { "question": "...", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correct_answer": "A", "explanation": "Why A is correct and the others are wrong." } ] }',
    messages: [{ role: "user", content: notesText }],
  });
  const block = response.content[0];
  if (block.type !== "text") throw new Error("Unexpected response type from Claude");
  const parsed = JSON.parse(stripCodeFences(block.text)) as { quizzes: QuizQuestion[] };
  return parsed.quizzes;
}

// ─── 4. AI Tutor Chat (with prompt caching) ───────────────────────────────────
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

  // Build system prompt with cached notes context block
  const systemPrompt = `You are a friendly, encouraging MCAT tutor. Answer the student's questions based ONLY on the context notes provided below. If the answer is not in the notes, say 'That's not covered in your current notes, but here's what you should know:' and then provide the correct scientific answer. Keep answers concise, clear, and encouraging. Never make the student feel bad for not knowing something.

--- STUDENT'S NOTES ---
${notesContext}
--- END OF NOTES ---`;

  // Build messages: history + new user message
  const messages: Anthropic.MessageParam[] = [
    ...chatHistory.map((m) => ({ role: m.role, content: m.content } as Anthropic.MessageParam)),
    { role: "user", content: userMessage },
  ];

  // Use prompt caching on the system prompt (notes context is expensive to re-send)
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

/**
 * File content extractor for the AI Study Hub.
 * Supports: PDF, Word (.docx), plain text, images (via Claude vision),
 * audio/video (via Whisper transcription), and YouTube links.
 */
import { ENV } from "./_core/env";

// ─── PDF ─────────────────────────────────────────────────────────────────────
export async function extractPdf(buffer: Buffer): Promise<string> {
  // pdf-parse is a CommonJS module; use require to avoid .default issues
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfParse = require("pdf-parse") as (buf: Buffer) => Promise<{ text: string }>;
  const result = await pdfParse(buffer);
  return result.text.trim();
}

// ─── Word (.docx) ─────────────────────────────────────────────────────────────
export async function extractDocx(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return result.value.trim();
}

// ─── Plain text / markdown ────────────────────────────────────────────────────
export function extractPlainText(buffer: Buffer): string {
  return buffer.toString("utf-8").trim();
}

// ─── Image (Claude vision) ────────────────────────────────────────────────────
export async function extractImage(buffer: Buffer, mimeType: string): Promise<string> {
  const Anthropic = (await import("@anthropic-ai/sdk")).default;
  if (!ENV.anthropicApiKey) throw new Error("ANTHROPIC_API_KEY not set");
  const client = new Anthropic({ apiKey: ENV.anthropicApiKey });
  const base64 = buffer.toString("base64");
  const validTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
  type ImageMediaType = (typeof validTypes)[number];
  const mediaType: ImageMediaType = validTypes.includes(mimeType as ImageMediaType)
    ? (mimeType as ImageMediaType)
    : "image/jpeg";
  const response = await client.messages.create({
    model: "claude-3-5-sonnet-20241022",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mediaType, data: base64 },
          },
          {
            type: "text",
            text: "Extract all text content from this image. If it contains diagrams, tables, or charts, describe them in detail. Format the output as structured text suitable for studying.",
          },
        ],
      },
    ],
  });
  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Claude vision");
  return content.text.trim();
}

// ─── Audio / Video (Whisper) ──────────────────────────────────────────────────
export async function transcribeAudioUrl(audioUrl: string): Promise<string> {
  const { transcribeAudio } = await import("./_core/voiceTranscription");
  const result = await transcribeAudio({ audioUrl, language: "en", prompt: "MCAT medical study content" });
  if ("error" in result) throw new Error(result.error);
  return result.text.trim();
}

// ─── YouTube / Video link ─────────────────────────────────────────────────────
export async function extractYouTubeTranscript(url: string): Promise<string> {
  // Extract video ID from various YouTube URL formats
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  ];
  let videoId: string | null = null;
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) { videoId = match[1]; break; }
  }
  if (!videoId) throw new Error("Could not extract YouTube video ID from URL: " + url);
  const { YoutubeTranscript } = await import("youtube-transcript");
  const segments = await YoutubeTranscript.fetchTranscript(videoId);
  if (!segments || segments.length === 0) {
    throw new Error("No transcript available for this video. Try a video with captions enabled.");
  }
  return segments.map((s: { text: string }) => s.text).join(" ").trim();
}

// ─── Generic video URL (non-YouTube) — upload to S3 then transcribe ───────────
export async function extractVideoUrl(videoUrl: string): Promise<string> {
  // For non-YouTube video URLs, use Whisper directly on the URL
  return transcribeAudioUrl(videoUrl);
}

// ─── Dispatcher ───────────────────────────────────────────────────────────────
export type FileExtractResult = { text: string; method: string };

export async function extractFileContent(
  buffer: Buffer,
  mimeType: string,
  filename: string,
): Promise<FileExtractResult> {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";

  // PDF
  if (mimeType === "application/pdf" || ext === "pdf") {
    const text = await extractPdf(buffer);
    return { text, method: "pdf" };
  }

  // Word
  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimeType === "application/msword" ||
    ext === "docx" || ext === "doc"
  ) {
    const text = await extractDocx(buffer);
    return { text, method: "docx" };
  }

  // Images
  if (mimeType.startsWith("image/") || ["jpg", "jpeg", "png", "gif", "webp", "bmp", "tiff"].includes(ext)) {
    const text = await extractImage(buffer, mimeType);
    return { text, method: "image_ocr" };
  }

  // Audio
  if (
    mimeType.startsWith("audio/") ||
    ["mp3", "wav", "ogg", "m4a", "flac", "aac", "weba", "webm"].includes(ext)
  ) {
    // Upload to S3 first, then transcribe via URL
    const { storagePut } = await import("./storage");
    const key = `ai-hub-audio/${Date.now()}-${filename}`;
    const { url } = await storagePut(key, buffer, mimeType);
    const text = await transcribeAudioUrl(url);
    return { text, method: "audio_transcription" };
  }

  // Video
  if (
    mimeType.startsWith("video/") ||
    ["mp4", "mov", "avi", "mkv", "webm"].includes(ext)
  ) {
    const { storagePut } = await import("./storage");
    const key = `ai-hub-video/${Date.now()}-${filename}`;
    const { url } = await storagePut(key, buffer, mimeType);
    const text = await transcribeAudioUrl(url);
    return { text, method: "video_transcription" };
  }

  // Plain text fallback (txt, md, csv, etc.)
  const text = extractPlainText(buffer);
  return { text, method: "plain_text" };
}

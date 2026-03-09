/**
 * File content extractor for the AI Study Hub.
 * Supports: PDF, Word (.docx), plain text, images (via Claude vision),
 * audio/video (via Whisper transcription), and YouTube links.
 */
import { ENV } from "./_core/env";

// ─── PDF ─────────────────────────────────────────────────────────────────────
export async function extractPdf(buffer: Buffer): Promise<string> {
  // pdf-parse v2 uses class-based API: new PDFParse({ data: buffer })
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  await parser.destroy();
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
    model: "claude-sonnet-4-6",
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

  // Use Supadata API — works from server IPs (bypasses YouTube bot-detection)
  const supadataKey = ENV.supadataApiKey;
  if (!supadataKey) throw new Error("SUPADATA_API_KEY not configured. Contact support.");

  const apiUrl = `https://api.supadata.ai/v1/youtube/transcript?videoId=${videoId}&text=true`;

  // Retry up to 3 times with exponential backoff for 429 rate-limit responses
  const MAX_RETRIES = 3;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      // Exponential backoff: 2s, 4s, 8s
      const delayMs = Math.pow(2, attempt) * 1000;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    const response = await fetch(apiUrl, {
      headers: { "x-api-key": supadataKey },
    });

    if (response.ok) {
      const data = await response.json() as { content?: string; lang?: string };
      const text = data.content;
      if (!text || text.trim().length === 0) {
        throw new Error("No transcript available for this video. Try a video with captions enabled.");
      }
      return text.trim();
    }

    const body = await response.text().catch(() => "");

    if (response.status === 429) {
      // Rate limited — retry after backoff
      lastError = new Error(
        "The transcript service is busy right now. Please wait a few seconds and try again."
      );
      continue;
    }

    // Non-retryable errors — throw immediately
    if (response.status === 404 || /not found/i.test(body)) {
      throw new Error("Video not found. Please check the URL and try again.");
    }
    if (response.status === 422 || /no.*transcript|disabled/i.test(body)) {
      throw new Error(
        "This video doesn't have captions enabled. Try a different video, or paste the transcript text directly into the text box below."
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error("Transcript service authentication failed. Please contact support.");
    }
    throw new Error(`Transcript service error (${response.status}). Please try again.`);
  }

  // All retries exhausted for 429
  throw lastError ?? new Error("Transcript service unavailable. Please try again in a moment.");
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

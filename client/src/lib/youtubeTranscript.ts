/**
 * Client-side YouTube transcript extractor.
 *
 * Uses the YouTube innertube API directly from the browser.
 * Browser requests are not subject to the same bot-detection blocks as server IPs.
 *
 * Strategy:
 * 1. POST to /youtubei/v1/player with WEB client context (no auth needed for public videos)
 * 2. Extract captionTracks from the response
 * 3. Fetch the first English caption track URL (returns JSON3 or XML)
 * 4. Parse and return plain text
 */

export interface TranscriptResult {
  text: string;
  videoId: string;
  language: string;
}

/** Extract the 11-character video ID from any YouTube URL format. */
export function extractYouTubeVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
  name?: { simpleText?: string };
}

interface PlayerResponse {
  playabilityStatus?: { status?: string; reason?: string };
  captions?: {
    playerCaptionsTracklistRenderer?: {
      captionTracks?: CaptionTrack[];
    };
  };
}

/** Fetch caption tracks from YouTube innertube API (called from browser). */
async function fetchCaptionTracks(videoId: string): Promise<CaptionTrack[]> {
  // WEB client — works from browser without authentication for public videos
  const body = {
    videoId,
    context: {
      client: {
        clientName: "WEB",
        clientVersion: "2.20231219.01.00",
        hl: "en",
        gl: "US",
      },
    },
  };

  const res = await fetch(
    "https://www.youtube.com/youtubei/v1/player?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-YouTube-Client-Name": "1",
        "X-YouTube-Client-Version": "2.20231219.01.00",
      },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    throw new Error(`YouTube API returned ${res.status}`);
  }

  const data = (await res.json()) as PlayerResponse;
  const status = data?.playabilityStatus?.status;

  if (status === "LOGIN_REQUIRED") {
    throw new Error(
      "This video is age-restricted or private. Try a different video."
    );
  }
  if (status === "ERROR" || status === "UNPLAYABLE") {
    const reason = data?.playabilityStatus?.reason ?? "Video unavailable";
    throw new Error(reason);
  }

  const tracks =
    data?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  return tracks;
}

/** Parse timed-text XML into plain text. */
function parseTimedTextXml(xml: string): string {
  return xml
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Main entry point: fetch and return the transcript for a YouTube URL. */
export async function fetchYouTubeTranscriptClientSide(
  url: string
): Promise<TranscriptResult> {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) {
    throw new Error(
      "Could not extract YouTube video ID from URL. Please check the link and try again."
    );
  }

  const tracks = await fetchCaptionTracks(videoId);

  if (!tracks || tracks.length === 0) {
    throw new Error(
      "This video doesn't have captions available. Try a different video, or paste the transcript text directly into the text box below."
    );
  }

  // Prefer English manual captions, then English auto-generated, then any
  const preferred =
    tracks.find((c) => c.languageCode === "en" && c.kind !== "asr") ||
    tracks.find((c) => c.languageCode === "en") ||
    tracks.find((c) => c.languageCode?.startsWith("en")) ||
    tracks[0];

  // Fetch the caption content — try JSON3 format first, fall back to XML
  const captionUrl = preferred.baseUrl + "&fmt=json3";
  const ttRes = await fetch(captionUrl);

  if (!ttRes.ok) {
    throw new Error(`Failed to fetch caption track (${ttRes.status})`);
  }

  let text = "";
  const contentType = ttRes.headers.get("content-type") ?? "";

  if (contentType.includes("json") || captionUrl.includes("fmt=json3")) {
    try {
      interface Json3Event {
        segs?: Array<{ utf8?: string }>;
      }
      const json = (await ttRes.json()) as { events?: Json3Event[] };
      text = (json.events ?? [])
        .flatMap((e) => (e.segs ?? []).map((s) => s.utf8 ?? ""))
        .filter((s) => s && s !== "\n")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
    } catch {
      // JSON parse failed, try as XML
      const xml = await ttRes.text();
      text = parseTimedTextXml(xml);
    }
  } else {
    const xml = await ttRes.text();
    text = parseTimedTextXml(xml);
  }

  if (!text || text.length < 10) {
    throw new Error("Transcript is empty. Try a different video.");
  }

  return { text, videoId, language: preferred.languageCode };
}

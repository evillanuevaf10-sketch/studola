/**
 * Anki .apkg Parser for Studola
 *
 * Parses .apkg files (ZIP archives containing SQLite + media) and returns
 * structured deck/card data ready for insertion into Studola's database.
 *
 * Handles: basic cards, cloze cards, cards with images, multi-model decks,
 * empty decks, and both collection.anki2 and collection.anki21 formats.
 */
// @ts-ignore -- sql.js has no bundled types
import initSqlJs, { type Database } from "sql.js";
import JSZip from "jszip";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ParsedCard {
  front: string;
  back: string;
  cardType: "basic" | "cloze";
  tags: string[];
}

export interface ParsedMedia {
  /** Original filename in the Anki deck (e.g. "cell_diagram.png") */
  originalName: string;
  /** The raw file data */
  data: Uint8Array;
  /** Detected MIME type */
  mimeType: string;
}

export interface ParsedDeck {
  name: string;
  description: string;
  cards: ParsedCard[];
  media: ParsedMedia[];
  /** Map of original media filenames to their index in the media array */
  mediaMap: Map<string, number>;
}

export interface ParseResult {
  decks: ParsedDeck[];
  totalCards: number;
  totalMedia: number;
  errors: string[];
}

// ─── Anki internal types ─────────────────────────────────────────────────────

interface AnkiModel {
  name: string;
  type: number; // 0 = basic/standard, 1 = cloze
  flds: Array<{ name: string; ord: number }>;
  tmpls: Array<{ name: string; qfmt: string; afmt: string; ord: number }>;
}

// ─── Helper functions ────────────────────────────────────────────────────────

const FIELD_SEPARATOR = String.fromCharCode(0x1f);

function detectMimeType(filename: string): string {
  const ext = filename.toLowerCase().split(".").pop() || "";
  const mimeMap: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    mp4: "video/mp4",
  };
  return mimeMap[ext] || "application/octet-stream";
}

/**
 * For basic (type=0) models, use the template to determine front/back.
 * The first field is typically the front, second is the back.
 */
function extractBasicCard(
  fields: string[],
  model: AnkiModel,
  _templateOrd: number
): { front: string; back: string } {
  // Most basic models have 2 fields: Front and Back
  // Some have more (e.g. Front, Back, Extra)
  const front = fields[0] || "";
  const back = fields.slice(1).filter(Boolean).join("<br>");
  return { front, back };
}

/**
 * For cloze (type=1) models, the first field contains the cloze text.
 * Additional fields are "extra" info shown on the back.
 */
function extractClozeCard(
  fields: string[],
  _model: AnkiModel
): { front: string; back: string } {
  const clozeText = fields[0] || "";
  const extra = fields.slice(1).filter(Boolean).join("<br>");
  return { front: clozeText, back: extra };
}

/**
 * Rewrite media references in card HTML.
 * Anki uses <img src="filename.png"> with just the filename.
 * We need to map these to the actual media files.
 */
function rewriteMediaRefs(
  html: string,
  mediaNameToUrl: Map<string, string>
): string {
  if (!html) return html;

  // Replace <img src='filename'> and <img src="filename"> patterns
  let result = html.replace(
    /(<img\s+[^>]*src\s*=\s*)(["'])([^"']+)\2/gi,
    (match, prefix, quote, filename) => {
      const url = mediaNameToUrl.get(filename);
      if (url) {
        return `${prefix}${quote}${url}${quote}`;
      }
      return match; // Leave unchanged if no mapping found
    }
  );

  // Also handle [sound:filename.mp3] references
  result = result.replace(/\[sound:([^\]]+)\]/g, (match, filename) => {
    const url = mediaNameToUrl.get(filename);
    if (url) {
      return `<audio src="${url}" controls></audio>`;
    }
    return match;
  });

  return result;
}

// ─── Main parser ─────────────────────────────────────────────────────────────

export async function parseApkg(fileBuffer: Buffer | Uint8Array): Promise<ParseResult> {
  const errors: string[] = [];
  const allMedia: ParsedMedia[] = [];
  const mediaMap = new Map<string, number>();

  // Step 1: Unzip the .apkg file
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(fileBuffer);
  } catch (e) {
    return {
      decks: [],
      totalCards: 0,
      totalMedia: 0,
      errors: ["Invalid .apkg file: not a valid ZIP archive"],
    };
  }

  // Step 2: Find and open the SQLite database
  const dbFile = zip.file("collection.anki21") || zip.file("collection.anki2");
  if (!dbFile) {
    return {
      decks: [],
      totalCards: 0,
      totalMedia: 0,
      errors: [
        "Invalid .apkg file: no collection.anki2 or collection.anki21 found",
      ],
    };
  }

  const SQL = await initSqlJs();
  const dbData = await dbFile.async("uint8array");
  let db: Database;
  try {
    db = new SQL.Database(dbData);
  } catch (e) {
    return {
      decks: [],
      totalCards: 0,
      totalMedia: 0,
      errors: ["Invalid .apkg file: corrupted SQLite database"],
    };
  }

  // Step 3: Extract media mapping and files
  const mediaJsonFile = zip.file("media");
  let ankiMediaMap: Record<string, string> = {};
  if (mediaJsonFile) {
    try {
      ankiMediaMap = JSON.parse(await mediaJsonFile.async("string"));
    } catch {
      errors.push("Warning: could not parse media mapping, images may be missing");
    }
  }

  // Extract all media files
  for (const [numberedName, originalName] of Object.entries(ankiMediaMap)) {
    const mediaFile = zip.file(numberedName);
    if (mediaFile) {
      try {
        const data = await mediaFile.async("uint8array");
        const idx = allMedia.length;
        allMedia.push({
          originalName,
          data,
          mimeType: detectMimeType(originalName),
        });
        mediaMap.set(originalName, idx);
      } catch {
        errors.push(`Warning: could not extract media file "${originalName}"`);
      }
    } else {
      errors.push(`Warning: media file "${originalName}" referenced but not found in archive`);
    }
  }

  // Step 4: Read models (card templates) and decks from the col table
  let models: Record<string, AnkiModel> = {};
  let ankiDecks: Record<string, { name: string }> = {};

  try {
    const colResult = db.exec("SELECT models, decks FROM col");
    if (colResult.length > 0 && colResult[0].values.length > 0) {
      models = JSON.parse(colResult[0].values[0][0] as string);
      ankiDecks = JSON.parse(colResult[0].values[0][1] as string);
    }
  } catch (e) {
    db.close();
    return {
      decks: [],
      totalCards: 0,
      totalMedia: 0,
      errors: ["Failed to read collection metadata from database"],
    };
  }

  // Step 5: Read all notes
  let noteRows: any[][] = [];
  try {
    const notesResult = db.exec("SELECT id, mid, flds, tags FROM notes");
    if (notesResult.length > 0) {
      noteRows = notesResult[0].values;
    }
  } catch (e) {
    errors.push("Warning: could not read notes table");
  }

  // Step 6: Read all cards to map notes to decks
  let cardRows: any[][] = [];
  try {
    const cardsResult = db.exec("SELECT id, nid, did, ord FROM cards");
    if (cardsResult.length > 0) {
      cardRows = cardsResult[0].values;
    }
  } catch (e) {
    errors.push("Warning: could not read cards table");
  }

  db.close();

  // Build note-to-deck mapping (a note can have cards in different decks)
  // We use the first card's deck for each note
  const noteToDeck = new Map<number, number>();
  const noteToOrds = new Map<number, number[]>();
  for (const [_cardId, noteId, deckId, ord] of cardRows) {
    if (!noteToDeck.has(noteId as number)) {
      noteToDeck.set(noteId as number, deckId as number);
    }
    const ords = noteToOrds.get(noteId as number) || [];
    ords.push(ord as number);
    noteToOrds.set(noteId as number, ords);
  }

  // Step 7: Group notes by deck and transform into ParsedCards
  const deckCardsMap = new Map<string, ParsedCard[]>();

  for (const [noteId, modelId, fieldsStr, tagsStr] of noteRows) {
    const model = models[String(modelId)];
    if (!model) {
      errors.push(`Warning: note ${noteId} references unknown model ${modelId}, skipping`);
      continue;
    }

    const fields = (fieldsStr as string).split(FIELD_SEPARATOR);
    const tags = (tagsStr as string)
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0);

    const deckId = noteToDeck.get(noteId as number);
    const deckName = deckId
      ? ankiDecks[String(deckId)]?.name || "Imported Deck"
      : "Imported Deck";

    // Determine card type based on model type
    const isCloze = model.type === 1;

    let front: string;
    let back: string;

    if (isCloze) {
      const extracted = extractClozeCard(fields, model);
      front = extracted.front;
      back = extracted.back;
    } else {
      // For basic models, each template ord generates a separate card
      const ords = noteToOrds.get(noteId as number) || [0];
      // We create one card per note (using the first template)
      const extracted = extractBasicCard(fields, model, ords[0]);
      front = extracted.front;
      back = extracted.back;
    }

    const card: ParsedCard = {
      front,
      back,
      cardType: isCloze ? "cloze" : "basic",
      tags,
    };

    const existing = deckCardsMap.get(deckName) || [];
    existing.push(card);
    deckCardsMap.set(deckName, existing);
  }

  // Step 8: Build final deck objects
  const parsedDecks: ParsedDeck[] = [];
  for (const [name, cards] of Array.from(deckCardsMap.entries())) {
    parsedDecks.push({
      name,
      description: `Imported from Anki deck "${name}"`,
      cards,
      media: allMedia,
      mediaMap,
    });
  }

  // Handle edge case: no notes found but decks exist
  if (parsedDecks.length === 0 && Object.keys(ankiDecks).length > 0) {
    const nonDefaultDecks = Object.values(ankiDecks).filter(
      (d) => d.name !== "Default"
    );
    if (nonDefaultDecks.length > 0) {
      parsedDecks.push({
        name: nonDefaultDecks[0].name,
        description: `Imported from Anki (empty deck)`,
        cards: [],
        media: [],
        mediaMap: new Map(),
      });
      errors.push("Warning: deck contains no cards");
    }
  }

  return {
    decks: parsedDecks,
    totalCards: noteRows.length,
    totalMedia: allMedia.length,
    errors,
  };
}

/**
 * Apply media URL rewrites to all cards in a parsed deck.
 * Call this after uploading media files and obtaining their URLs.
 */
export function rewriteDeckMedia(
  deck: ParsedDeck,
  mediaUrlMap: Map<string, string>
): ParsedDeck {
  return {
    ...deck,
    cards: deck.cards.map((card) => ({
      ...card,
      front: rewriteMediaRefs(card.front, mediaUrlMap),
      back: rewriteMediaRefs(card.back, mediaUrlMap),
    })),
  };
}

/**
 * Anki .apkg file parser
 *
 * .apkg format:
 *   - A ZIP archive containing:
 *     - collection.anki2  (SQLite database, Anki 2.x format)
 *     - collection.anki21 (SQLite database, Anki 2.1+ format — preferred)
 *     - media             (JSON map of numeric keys → original filenames)
 *     - 0, 1, 2, ...      (media files)
 *
 * SQLite schema (relevant tables):
 *   notes  — id, guid, mid (model id), mod, usn, tags, flds (fields joined by \x1f), sfld, csum, flags, data
 *   cards  — id, nid (note id), did (deck id), ord, mod, usn, type, queue, due, ivl, factor, reps, lapses, ...
 *   col    — id, crt, mod, scm, ver, dty, usn, ls, conf, models (JSON), decks (JSON), dconf (JSON), tags (JSON)
 *
 * We extract notes.flds (split on \x1f) and use field[0] as front, field[1] as back.
 * Deck name comes from col.decks JSON.
 */

import AdmZip from "adm-zip";
import Database from "better-sqlite3";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

export interface AnkiCard {
  front: string;
  back: string;
  tags: string[];
}

export interface AnkiDeck {
  name: string;
  cards: AnkiCard[];
}

export interface ParsedApkg {
  decks: AnkiDeck[];
  totalCards: number;
  warnings: string[];
}

/**
 * Strip HTML tags from a string, decode common HTML entities,
 * and remove Anki cloze deletion markers {{c1::answer}} → answer.
 */
export function stripAnkiHtml(raw: string): string {
  if (!raw) return "";
  // Remove cloze markers: {{c1::text}} → text, {{c1::text::hint}} → text
  let s = raw.replace(/\{\{c\d+::(.*?)(?:::[^}]*)?\}\}/g, "$1");
  // Remove <br>, <br/>, <br /> → newline
  s = s.replace(/<br\s*\/?>/gi, "\n");
  // Remove all other HTML tags
  s = s.replace(/<[^>]+>/g, "");
  // Decode HTML entities
  s = s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)));
  // Collapse multiple blank lines
  s = s.replace(/\n{3,}/g, "\n\n");
  return s.trim();
}

/**
 * Parse an Anki .apkg Buffer and return structured deck data.
 */
export async function parseAnkiApkg(buffer: Buffer): Promise<ParsedApkg> {
  const warnings: string[] = [];
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "anki-"));

  try {
    // 1. Unzip the .apkg
    const zip = new AdmZip(buffer);
    zip.extractAllTo(tmpDir, true);

    // 2. Find the SQLite database — prefer anki21 (newer format)
    const dbPath21 = path.join(tmpDir, "collection.anki21");
    const dbPath2 = path.join(tmpDir, "collection.anki2");
    const dbPath = fs.existsSync(dbPath21) ? dbPath21 : dbPath2;

    if (!fs.existsSync(dbPath)) {
      throw new Error("No collection.anki2 or collection.anki21 found in .apkg file.");
    }

    // 3. Open the SQLite database (read-only)
    const db = new Database(dbPath, { readonly: true, fileMustExist: true });

    // 4. Read deck names from col.decks JSON
    const colRow = db.prepare("SELECT decks FROM col LIMIT 1").get() as { decks: string } | undefined;
    const deckMap: Record<string, string> = {}; // deckId → deckName

    if (colRow?.decks) {
      try {
        const decksJson = JSON.parse(colRow.decks) as Record<string, { id: string | number; name: string }>;
        for (const [id, deck] of Object.entries(decksJson)) {
          if (deck.name && deck.name !== "Default") {
            deckMap[String(id)] = deck.name;
          }
        }
      } catch {
        warnings.push("Could not parse deck names from collection; using 'Imported Deck'.");
      }
    }

    // 5. Read all notes
    const notes = db
      .prepare("SELECT id, flds, tags FROM notes")
      .all() as { id: number; flds: string; tags: string }[];

    // 6. Read cards to map note → deck
    const cards = db
      .prepare("SELECT nid, did FROM cards")
      .all() as { nid: number; did: number }[];

    // Build note → deck mapping (a note can have multiple cards; use first card's deck)
    const noteToDeck: Record<number, number> = {};
    for (const card of cards) {
      if (!(card.nid in noteToDeck)) {
        noteToDeck[card.nid] = card.did;
      }
    }

    db.close();

    // 7. Group notes by deck
    const deckCards: Record<string, AnkiCard[]> = {};

    for (const note of notes) {
      const fields = note.flds.split("\x1f");
      const front = stripAnkiHtml(fields[0] || "");
      const back = stripAnkiHtml(fields[1] || "");

      if (!front && !back) continue; // skip empty notes

      const deckId = noteToDeck[note.id];
      const deckName = deckId ? (deckMap[String(deckId)] || "Imported Deck") : "Imported Deck";

      const tags = note.tags
        .trim()
        .split(/\s+/)
        .filter((t) => t.length > 0);

      if (!deckCards[deckName]) deckCards[deckName] = [];
      deckCards[deckName].push({ front, back, tags });
    }

    // 8. Build result
    const decks: AnkiDeck[] = Object.entries(deckCards).map(([name, cardList]) => ({
      name,
      cards: cardList,
    }));

    const totalCards = decks.reduce((sum, d) => sum + d.cards.length, 0);

    if (totalCards === 0) {
      warnings.push("No cards found in this .apkg file. The deck may be empty or use an unsupported note type.");
    }

    return { decks, totalCards, warnings };
  } finally {
    // Clean up temp dir
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}

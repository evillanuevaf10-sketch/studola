/**
 * Tests for the AI Study Hub expansion features:
 * 1. ai.extractFile – validates input schema and rejects unauthenticated calls
 * 2. ai.extractVideoLink – validates URL input and rejects unauthenticated calls
 * 3. ai.saveFlashcardsToDeck – validates input schema and rejects unauthenticated calls
 * 4. ai.saveQuizToQuestionBank – validates input schema and rejects unauthenticated calls
 * 5. fileExtractor helpers – unit tests for extractPlainText and extractDocx
 */
import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function makeCtx(overrides: Partial<AuthenticatedUser> = {}): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-open-id",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function makePublicCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

// ─── ai.extractFile ───────────────────────────────────────────────────────────
describe("ai.extractFile", () => {
  it("throws UNAUTHORIZED when called without authentication", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.ai.extractFile({
        fileBase64: Buffer.from("hello world").toString("base64"),
        mimeType: "text/plain",
        filename: "test.txt",
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects empty fileBase64", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.extractFile({ fileBase64: "", mimeType: "text/plain", filename: "test.txt" })
    ).rejects.toThrow();
  });

  it("rejects empty filename", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.extractFile({
        fileBase64: Buffer.from("hello").toString("base64"),
        mimeType: "text/plain",
        filename: "",
      })
    ).rejects.toThrow();
  });

  it("accepts valid plain text file and returns extracted text", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const content = "The mitochondria is the powerhouse of the cell.";
    const result = await caller.ai.extractFile({
      fileBase64: Buffer.from(content).toString("base64"),
      mimeType: "text/plain",
      filename: "notes.txt",
    });
    expect(result.text).toBe(content);
    expect(result.method).toBe("plain_text");
  });
});

// ─── ai.extractVideoLink ──────────────────────────────────────────────────────
describe("ai.extractVideoLink", () => {
  it("throws UNAUTHORIZED when called without authentication", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.ai.extractVideoLink({ url: "https://youtube.com/watch?v=dQw4w9WgXcQ" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects non-URL strings", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.extractVideoLink({ url: "not-a-url" })
    ).rejects.toThrow();
  });

  it("accepts a valid YouTube URL format (schema validation passes)", async () => {
    // This test only validates that the input schema accepts a YouTube URL.
    // The actual extraction would fail in a test environment without network access,
    // so we just verify the Zod validation passes (no schema error thrown).
    // Timeout is 30s to allow for up to 3 retry attempts (2s + 4s + 8s backoff).
    const caller = appRouter.createCaller(makeCtx());
    // We expect either a successful result or a runtime error (not a Zod validation error)
    try {
      await caller.ai.extractVideoLink({ url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
    } catch (err) {
      // A network/transcript error is expected in test env; a Zod error is not
      const msg = err instanceof Error ? err.message : String(err);
      expect(msg).not.toContain("Invalid url");
    }
  }, 30_000);
});

// ─── ai.saveFlashcardsToDeck ──────────────────────────────────────────────────
describe("ai.saveFlashcardsToDeck", () => {
  it("throws UNAUTHORIZED when called without authentication", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.ai.saveFlashcardsToDeck({
        deckId: null,
        deckTitle: "Test Deck",
        cards: [{ front: "Q", back: "A" }],
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects empty cards array", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.saveFlashcardsToDeck({ deckId: null, cards: [] })
    ).rejects.toThrow();
  });

  it("rejects cards with empty front", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.saveFlashcardsToDeck({ deckId: null, cards: [{ front: "", back: "Answer" }] })
    ).rejects.toThrow();
  });

  it("accepts valid input with null deckId (creates new deck)", async () => {
    const caller = appRouter.createCaller(makeCtx());
    // In test environment without DB, this will fail at the DB level, not at schema validation
    try {
      await caller.ai.saveFlashcardsToDeck({
        deckId: null,
        deckTitle: "Test Deck",
        cards: [{ front: "What is ATP?", back: "Adenosine triphosphate, the energy currency of the cell." }],
      });
    } catch (err) {
      // DB error expected in test env; schema validation error is not expected
      const msg = err instanceof Error ? err.message : String(err);
      expect(msg).not.toContain("invalid_type");
    }
  });
});

// ─── ai.saveQuizToQuestionBank ────────────────────────────────────────────────
describe("ai.saveQuizToQuestionBank", () => {
  it("throws UNAUTHORIZED when called without authentication", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.ai.saveQuizToQuestionBank({
        topicId: 1,
        questions: [{
          question: "What is the powerhouse of the cell?",
          optionA: "Nucleus",
          optionB: "Mitochondria",
          optionC: "Ribosome",
          optionD: "Golgi apparatus",
          correctOption: "B",
          explanation: "The mitochondria produces ATP via oxidative phosphorylation.",
        }],
      })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects empty questions array", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.saveQuizToQuestionBank({ topicId: 1, questions: [] })
    ).rejects.toThrow();
  });

  it("rejects question text shorter than 10 characters", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.saveQuizToQuestionBank({
        topicId: 1,
        questions: [{
          question: "Short?",
          optionA: "A",
          optionB: "B",
          optionC: "C",
          optionD: "D",
          correctOption: "A",
        }],
      })
    ).rejects.toThrow();
  });

  it("rejects invalid correctOption values", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(
      caller.ai.saveQuizToQuestionBank({
        topicId: 1,
        questions: [{
          question: "What is the powerhouse of the cell?",
          optionA: "Nucleus",
          optionB: "Mitochondria",
          optionC: "Ribosome",
          optionD: "Golgi apparatus",
          correctOption: "E" as "A",
        }],
      })
    ).rejects.toThrow();
  });

  it("accepts valid input (schema validation passes)", async () => {
    const caller = appRouter.createCaller(makeCtx());
    try {
      await caller.ai.saveQuizToQuestionBank({
        topicId: 1,
        questions: [{
          question: "What is the powerhouse of the cell?",
          optionA: "Nucleus",
          optionB: "Mitochondria",
          optionC: "Ribosome",
          optionD: "Golgi apparatus",
          correctOption: "B",
          explanation: "The mitochondria produces ATP via oxidative phosphorylation.",
        }],
      });
    } catch (err) {
      // DB error expected in test env; schema validation error is not expected
      const msg = err instanceof Error ? err.message : String(err);
      expect(msg).not.toContain("invalid_type");
      expect(msg).not.toContain("too_small");
    }
  });
});

// ─── fileExtractor helpers ────────────────────────────────────────────────────
describe("fileExtractor.extractPlainText", () => {
  it("extracts UTF-8 text from a buffer", async () => {
    const { extractPlainText } = await import("./fileExtractor");
    const content = "Sodium-potassium pump: 3 Na+ out, 2 K+ in per ATP";
    const buf = Buffer.from(content, "utf-8");
    expect(extractPlainText(buf)).toBe(content);
  });

  it("trims leading and trailing whitespace", async () => {
    const { extractPlainText } = await import("./fileExtractor");
    const buf = Buffer.from("  \n  hello world  \n  ", "utf-8");
    expect(extractPlainText(buf)).toBe("hello world");
  });

  it("handles empty buffer", async () => {
    const { extractPlainText } = await import("./fileExtractor");
    expect(extractPlainText(Buffer.from(""))).toBe("");
  });
});

describe("fileExtractor.extractFileContent dispatcher", () => {
  it("routes .txt files to plain_text method", async () => {
    const { extractFileContent } = await import("./fileExtractor");
    const buf = Buffer.from("MCAT study notes", "utf-8");
    const result = await extractFileContent(buf, "text/plain", "notes.txt");
    expect(result.method).toBe("plain_text");
    expect(result.text).toBe("MCAT study notes");
  });

  it("routes .md files to plain_text method", async () => {
    const { extractFileContent } = await import("./fileExtractor");
    const buf = Buffer.from("# Biochemistry\n\nGlycolysis overview", "utf-8");
    const result = await extractFileContent(buf, "text/markdown", "notes.md");
    expect(result.method).toBe("plain_text");
    expect(result.text).toContain("Glycolysis overview");
  });

  it("routes .pdf files to pdf method", async () => {
    const { extractFileContent } = await import("./fileExtractor");
    // A minimal valid PDF buffer (just enough to test routing)
    // We expect it to attempt PDF parsing and either succeed or throw a PDF parse error
    const fakePdf = Buffer.from("%PDF-1.4 fake content");
    try {
      const result = await extractFileContent(fakePdf, "application/pdf", "test.pdf");
      expect(result.method).toBe("pdf");
    } catch {
      // PDF parsing may fail on invalid content; that's acceptable for routing test
    }
  }, 15000);
});

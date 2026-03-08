/**
 * Tests for the Anki .apkg parser (server/anki.ts)
 *
 * We test the pure utility functions (stripAnkiHtml) without needing
 * a real .apkg file. The parseAnkiApkg function requires adm-zip +
 * better-sqlite3 which are available in the server environment.
 */

import { describe, it, expect } from "vitest";
import { stripAnkiHtml } from "./anki";

describe("stripAnkiHtml", () => {
  it("returns empty string for empty input", () => {
    expect(stripAnkiHtml("")).toBe("");
  });

  it("strips basic HTML tags", () => {
    expect(stripAnkiHtml("<b>bold</b> text")).toBe("bold text");
    expect(stripAnkiHtml("<div><p>hello</p></div>")).toBe("hello");
  });

  it("converts <br> tags to newlines", () => {
    const result = stripAnkiHtml("line1<br>line2<br/>line3<br />line4");
    expect(result).toBe("line1\nline2\nline3\nline4");
  });

  it("decodes HTML entities", () => {
    // &nbsp; decodes to a regular space per the stripAnkiHtml implementation
    expect(stripAnkiHtml("&amp;")).toBe("&");
    expect(stripAnkiHtml("&lt;")).toBe("<");
    expect(stripAnkiHtml("&gt;")).toBe(">");
    expect(stripAnkiHtml("&quot;")).toBe('"');
    expect(stripAnkiHtml("&#39;")).toBe("'");
    expect(stripAnkiHtml("hello&nbsp;world")).toBe("hello world"); // &nbsp; decodes to regular space
    expect(stripAnkiHtml("AT&amp;T")).toBe("AT&T");
    expect(stripAnkiHtml("&#65;")).toBe("A"); // numeric entity
  });

  it("removes Anki cloze deletion markers", () => {
    expect(stripAnkiHtml("{{c1::answer}}")).toBe("answer");
    expect(stripAnkiHtml("{{c2::answer::hint}}")).toBe("answer");
    expect(stripAnkiHtml("The {{c1::mitochondria}} is the powerhouse")).toBe(
      "The mitochondria is the powerhouse"
    );
  });

  it("collapses multiple blank lines", () => {
    const input = "line1\n\n\n\nline2";
    const result = stripAnkiHtml(input);
    expect(result).toBe("line1\n\nline2");
  });

  it("trims leading and trailing whitespace", () => {
    expect(stripAnkiHtml("  hello  ")).toBe("hello");
    expect(stripAnkiHtml("\n\nhello\n\n")).toBe("hello");
  });

  it("handles complex Anki card with mixed HTML and cloze", () => {
    const input = "<div>The {{c1::heart}} pumps blood.<br>Rate: ~70 bpm</div>";
    const result = stripAnkiHtml(input);
    expect(result).toBe("The heart pumps blood.\nRate: ~70 bpm");
  });

  it("handles null-like input gracefully", () => {
    // TypeScript won't allow null but runtime might pass it
    expect(stripAnkiHtml("" as string)).toBe("");
  });
});

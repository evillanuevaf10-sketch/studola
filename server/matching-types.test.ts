import { describe, it, expect } from "vitest";
import { parseMatchingPairs, matchingPairsToString } from "../shared/types";

describe("parseMatchingPairs", () => {
  it("returns correct pairs from valid JSON", () => {
    const input = JSON.stringify([
      { term: "Mitochondria", definition: "Powerhouse of the cell" },
      { term: "Nucleus", definition: "Control center" },
      { term: "Ribosome", definition: "Protein synthesis" },
      { term: "Golgi", definition: "Protein packaging" },
    ]);
    const result = parseMatchingPairs(input);
    expect(result).toHaveLength(4);
    expect(result[0]).toEqual({ term: "Mitochondria", definition: "Powerhouse of the cell" });
    expect(result[3]).toEqual({ term: "Golgi", definition: "Protein packaging" });
  });

  it("returns empty array for invalid JSON", () => {
    expect(parseMatchingPairs("not json at all")).toEqual([]);
    expect(parseMatchingPairs("{broken")).toEqual([]);
    expect(parseMatchingPairs("")).toEqual([]);
  });

  it("returns empty array when JSON is not an array", () => {
    expect(parseMatchingPairs(JSON.stringify({ term: "a", definition: "b" }))).toEqual([]);
    expect(parseMatchingPairs(JSON.stringify(42))).toEqual([]);
    expect(parseMatchingPairs(JSON.stringify(null))).toEqual([]);
  });

  it("filters out pairs with missing or empty fields", () => {
    const input = JSON.stringify([
      { term: "Valid", definition: "Pair" },
      { term: "", definition: "Empty term" },
      { term: "Empty def", definition: "" },
      { definition: "No term key" },
      { term: "No def key" },
      { term: "  ", definition: "Whitespace term" },
    ]);
    const result = parseMatchingPairs(input);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ term: "Valid", definition: "Pair" });
  });

  it("handles 8 pairs correctly (max allowed)", () => {
    const pairs = Array.from({ length: 8 }, (_, i) => ({
      term: `Term ${i + 1}`,
      definition: `Def ${i + 1}`,
    }));
    const result = parseMatchingPairs(JSON.stringify(pairs));
    expect(result).toHaveLength(8);
  });

  it("returns empty array for plain flashcard back text (non-matching card)", () => {
    expect(parseMatchingPairs("This is a regular flashcard answer")).toEqual([]);
    expect(parseMatchingPairs("The mitochondria is the powerhouse")).toEqual([]);
  });
});

describe("matchingPairsToString", () => {
  it("serializes pairs to JSON string", () => {
    const pairs = [
      { term: "A", definition: "1" },
      { term: "B", definition: "2" },
    ];
    const result = matchingPairsToString(pairs);
    expect(typeof result).toBe("string");
    const parsed = JSON.parse(result);
    expect(parsed).toEqual(pairs);
  });

  it("round-trips through parseMatchingPairs", () => {
    const original = [
      { term: "Mitochondria", definition: "Powerhouse" },
      { term: "Nucleus", definition: "Control center" },
      { term: "Ribosome", definition: "Protein synthesis" },
      { term: "Lysosome", definition: "Waste disposal" },
    ];
    const serialized = matchingPairsToString(original);
    const parsed = parseMatchingPairs(serialized);
    expect(parsed).toEqual(original);
  });

  it("serializes empty array to empty JSON array string", () => {
    expect(matchingPairsToString([])).toBe("[]");
  });
});

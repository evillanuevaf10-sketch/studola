import { describe, it, expect } from "vitest";
import { parseOcclusionData, OcclusionBox, OcclusionData } from "../shared/types";

describe("parseOcclusionData", () => {
  it("returns null for null input", () => {
    expect(parseOcclusionData(null)).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(parseOcclusionData("")).toBeNull();
  });

  it("returns null for invalid JSON", () => {
    expect(parseOcclusionData("not-json")).toBeNull();
  });

  it("returns null for JSON without imageUrl", () => {
    expect(parseOcclusionData(JSON.stringify({ boxes: [] }))).toBeNull();
  });

  it("returns null for JSON without boxes", () => {
    expect(parseOcclusionData(JSON.stringify({ imageUrl: "https://example.com/img.png" }))).toBeNull();
  });

  it("returns null for non-array boxes", () => {
    expect(parseOcclusionData(JSON.stringify({ imageUrl: "https://example.com/img.png", boxes: "not-array" }))).toBeNull();
  });

  it("parses valid OcclusionData", () => {
    const data: OcclusionData = {
      imageUrl: "https://example.com/img.png",
      boxes: [
        { id: "1", x: 10, y: 20, width: 30, height: 40, label: "Heart" },
        { id: "2", x: 50, y: 60, width: 20, height: 15, label: "Lung" },
      ],
    };
    const result = parseOcclusionData(JSON.stringify(data));
    expect(result).not.toBeNull();
    expect(result!.imageUrl).toBe("https://example.com/img.png");
    expect(result!.boxes).toHaveLength(2);
    expect(result!.boxes[0].label).toBe("Heart");
    expect(result!.boxes[1].label).toBe("Lung");
  });

  it("parses OcclusionData with empty label", () => {
    const data: OcclusionData = {
      imageUrl: "https://example.com/img.png",
      boxes: [{ id: "1", x: 0, y: 0, width: 100, height: 100, label: "" }],
    };
    const result = parseOcclusionData(JSON.stringify(data));
    expect(result).not.toBeNull();
    expect(result!.boxes[0].label).toBe("");
  });

  it("preserves percentage-based coordinates", () => {
    const data: OcclusionData = {
      imageUrl: "https://example.com/img.png",
      boxes: [{ id: "box-1", x: 12.5, y: 33.3, width: 25.0, height: 10.5, label: "Aorta" }],
    };
    const result = parseOcclusionData(JSON.stringify(data));
    expect(result!.boxes[0].x).toBeCloseTo(12.5);
    expect(result!.boxes[0].y).toBeCloseTo(33.3);
    expect(result!.boxes[0].width).toBeCloseTo(25.0);
    expect(result!.boxes[0].height).toBeCloseTo(10.5);
  });
});

describe("OcclusionBox type", () => {
  it("has required fields", () => {
    const box: OcclusionBox = { id: "a", x: 0, y: 0, width: 10, height: 10, label: "Test" };
    expect(box.id).toBe("a");
    expect(box.label).toBe("Test");
  });
});

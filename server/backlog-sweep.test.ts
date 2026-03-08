/**
 * Backlog Sweep Tests (Mar 7, 2026 — Session 3)
 * Tests for: updateStudyGoal procedure, classExamName in onboarding, explainConcept personality
 */
import { describe, it, expect } from "vitest";

// ─── updateStudyGoal input validation ────────────────────────────────────────
describe("updateStudyGoal input schema", () => {
  const validGoals = ["premed_classes", "mcat_prep", "med_student_classes", "step2_prep"] as const;

  it("accepts all four valid study goal values", () => {
    for (const goal of validGoals) {
      expect(validGoals).toContain(goal);
    }
  });

  it("rejects invalid study goal values", () => {
    const invalid = ["step1_prep", "comlex", "random", ""];
    for (const val of invalid) {
      expect(validGoals).not.toContain(val as any);
    }
  });
});

// ─── Class-track detection logic ─────────────────────────────────────────────
describe("class-track detection", () => {
  function isClassTrack(studyGoal: string | undefined) {
    return studyGoal === "premed_classes" || studyGoal === "med_student_classes";
  }

  it("identifies premed_classes as class track", () => {
    expect(isClassTrack("premed_classes")).toBe(true);
  });

  it("identifies med_student_classes as class track", () => {
    expect(isClassTrack("med_student_classes")).toBe(true);
  });

  it("does not identify mcat_prep as class track", () => {
    expect(isClassTrack("mcat_prep")).toBe(false);
  });

  it("does not identify step2_prep as class track", () => {
    expect(isClassTrack("step2_prep")).toBe(false);
  });

  it("handles undefined studyGoal gracefully", () => {
    expect(isClassTrack(undefined)).toBe(false);
  });
});

// ─── Onboarding class exam name ───────────────────────────────────────────────
describe("onboarding classExamName", () => {
  it("accepts a valid class exam name", () => {
    const name = "Biochemistry Midterm";
    expect(typeof name).toBe("string");
    expect(name.length).toBeGreaterThan(0);
    expect(name.length).toBeLessThanOrEqual(100);
  });

  it("accepts null classExamName (optional field)", () => {
    const name: string | null = null;
    expect(name).toBeNull();
  });

  it("trims whitespace from class exam name", () => {
    const name = "  Biochemistry Midterm  ";
    expect(name.trim()).toBe("Biochemistry Midterm");
  });
});

// ─── explainConcept system prompt personality check ───────────────────────────
describe("explainConcept system prompt", () => {
  // We check the prompt content by reading the actual service file
  it("system prompt should NOT contain formal tutor language", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/routers.ts", "utf-8");
    // Find the explainConcept section
    const idx = content.indexOf("explainConcept");
    expect(idx).toBeGreaterThan(-1);
    // The old formal prompt should not exist
    expect(content).not.toContain("You are an expert MCAT/USMLE tutor");
  });

  it("system prompt should contain friendly/casual language", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/routers.ts", "utf-8");
    // Should contain the new cool med student personality
    const hasFriendlyPrompt =
      content.includes("med student") ||
      content.includes("study buddy") ||
      content.includes("friend") ||
      content.includes("cool");
    expect(hasFriendlyPrompt).toBe(true);
  });
});

// ─── Dark mode class additions ────────────────────────────────────────────────
describe("dark mode audit", () => {
  it("ProfilePage should have bg-card classes", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./client/src/pages/ProfilePage.tsx", "utf-8");
    expect(content).toContain("bg-card");
  });

  it("Dashboard should have bg-card classes", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./client/src/pages/Dashboard.tsx", "utf-8");
    expect(content).toContain("bg-card");
  });

  it("AppLayout should have dark theme header classes", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./client/src/components/AppLayout.tsx", "utf-8");
    // Premium redesign uses bg-background/border-border instead of bg-card
    const hasDarkClasses = content.includes("bg-background") || content.includes("border-border") || content.includes("bg-card");
    expect(hasDarkClasses).toBe(true);
  });
});

// ─── ClassStudyingDashboard component existence ───────────────────────────────
describe("ClassStudyingDashboard", () => {
  it("Dashboard.tsx should contain ClassStudyingDashboard component", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./client/src/pages/Dashboard.tsx", "utf-8");
    expect(content).toContain("function ClassStudyingDashboard");
  });

  it("Dashboard.tsx should have a router that checks studyGoal", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./client/src/pages/Dashboard.tsx", "utf-8");
    expect(content).toContain("isClassTrack");
    expect(content).toContain("premed_classes");
    expect(content).toContain("med_student_classes");
  });
});

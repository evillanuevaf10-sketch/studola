/**
 * ImageOcclusionStudy
 *
 * Renders an image with grey occlusion boxes. The user can:
 * - Click a box to reveal its label (turns violet)
 * - Mark each box as "I knew it" or "I didn't know it"
 * - Use "Reveal All" to show all labels at once
 * - Click "Done" to submit a score (% of boxes marked as known)
 *
 * The component is self-contained and calls `onComplete(score)` when done,
 * where `score` is 0–1 (fraction of boxes marked as known).
 */

import React, { useState } from "react";
import { Eye, Check, X, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OcclusionData } from "../../../shared/types";

// ─── Types ────────────────────────────────────────────────────────────────────

type BoxState = "hidden" | "revealed" | "known" | "unknown";

interface Props {
  data: OcclusionData;
  /** Called when the user clicks Done. score is 0–1. */
  onComplete: (score: number) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ImageOcclusionStudy({ data, onComplete }: Props) {
  const [boxStates, setBoxStates] = useState<Record<string, BoxState>>(() =>
    Object.fromEntries(data.boxes.map((b) => [b.id, "hidden"]))
  );
  const [phase, setPhase] = useState<"study" | "rate">("study");

  const allRevealed = data.boxes.every((b) => boxStates[b.id] !== "hidden");
  const allRated = data.boxes.every((b) => boxStates[b.id] === "known" || boxStates[b.id] === "unknown");

  function revealBox(id: string) {
    setBoxStates((prev) => {
      if (prev[id] === "hidden") return { ...prev, [id]: "revealed" };
      return prev;
    });
  }

  function revealAll() {
    setBoxStates((prev) =>
      Object.fromEntries(
        data.boxes.map((b) => [b.id, prev[b.id] === "hidden" ? "revealed" : prev[b.id]])
      )
    );
  }

  function rateBox(id: string, knew: boolean) {
    setBoxStates((prev) => ({ ...prev, [id]: knew ? "known" : "unknown" }));
  }

  function rateAll(knew: boolean) {
    setBoxStates((prev) =>
      Object.fromEntries(
        data.boxes.map((b) => [b.id, prev[b.id] === "revealed" ? (knew ? "known" : "unknown") : prev[b.id]])
      )
    );
  }

  function handleDone() {
    const known = data.boxes.filter((b) => boxStates[b.id] === "known").length;
    onComplete(data.boxes.length > 0 ? known / data.boxes.length : 1);
  }

  function proceedToRate() {
    // Reveal any still-hidden boxes before rating
    setBoxStates((prev) =>
      Object.fromEntries(
        data.boxes.map((b) => [b.id, prev[b.id] === "hidden" ? "revealed" : prev[b.id]])
      )
    );
    setPhase("rate");
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  const knownCount = data.boxes.filter((b) => boxStates[b.id] === "known").length;
  const unknownCount = data.boxes.filter((b) => boxStates[b.id] === "unknown").length;
  const revealedCount = data.boxes.filter((b) => boxStates[b.id] === "revealed").length;

  return (
    <div className="flex flex-col gap-4">
      {/* Image with boxes */}
      <div className="relative w-full rounded-xl studola-card overflow-hidden border border-border select-none">
        <img
          src={data.imageUrl}
          alt="Occlusion study"
          className="w-full h-auto block pointer-events-none"
          draggable={false}
        />
        {data.boxes.map((box) => {
          const state = boxStates[box.id];
          return (
            <StudyBox
              key={box.id}
              box={box}
              state={state}
              phase={phase}
              onClick={() => {
                if (phase === "study") revealBox(box.id);
              }}
              onRate={(knew) => rateBox(box.id, knew)}
            />
          );
        })}
      </div>

      {/* Controls */}
      {phase === "study" && (
        <div className="flex items-center gap-2 flex-wrap">
          {!allRevealed && (
            <Button type="button" variant="outline" size="sm" onClick={revealAll} className="gap-1.5">
              <Eye className="w-3.5 h-3.5" />
              Reveal All
            </Button>
          )}
          <span className="text-sm text-muted-foreground">
            {revealedCount}/{data.boxes.length} revealed
          </span>
          <Button
            type="button"
            size="sm"
            className="ml-auto gap-1.5"
            onClick={proceedToRate}
            disabled={data.boxes.length === 0}
          >
            Rate Yourself
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}

      {phase === "rate" && (
        <div className="flex flex-col gap-3">
          <p className="text-base font-medium text-foreground">
            For each box, did you know the answer?
          </p>

          {/* Per-box rating */}
          <div className="flex flex-col gap-2">
            {data.boxes.map((box) => {
              const state = boxStates[box.id];
              return (
                <div
                  key={box.id}
                  className={[
                    "flex items-center gap-3 px-3 py-2 rounded-lg border transition-colors",
                    state === "known" ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20" :
                    state === "unknown" ? "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20" :
                    "border-border bg-card",
                  ].join(" ")}
                >
                  <span className="flex-1 text-base font-medium text-foreground truncate">
                    {box.label || <span className="text-muted-foreground italic">Unlabelled</span>}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant={state === "known" ? "default" : "outline"}
                    className={[
                      "h-7 w-7 shrink-0",
                      state === "known" ? "bg-emerald-500 hover:bg-emerald-600 border-emerald-500" : "hover:border-emerald-400 hover:text-emerald-600 dark:text-emerald-400",
                    ].join(" ")}
                    onClick={() => rateBox(box.id, true)}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant={state === "unknown" ? "default" : "outline"}
                    className={[
                      "h-7 w-7 shrink-0",
                      state === "unknown" ? "bg-red-500 hover:bg-red-600 border-red-500" : "hover:border-red-400 hover:text-red-600 dark:text-red-400",
                    ].join(" ")}
                    onClick={() => rateBox(box.id, false)}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>

          {/* Bulk rate */}
          <div className="flex items-center gap-2 pt-1">
            <Button type="button" size="sm" variant="outline" onClick={() => rateAll(true)} className="gap-1.5 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 dark:bg-emerald-900/20">
              <Check className="w-3.5 h-3.5" /> All Known
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => rateAll(false)} className="gap-1.5 text-red-600 dark:text-red-400 border-red-300 dark:border-red-700 hover:bg-red-50 dark:bg-red-900/20">
              <X className="w-3.5 h-3.5" /> All Unknown
            </Button>
            <div className="ml-auto flex items-center gap-3">
              <span className="text-sm text-muted-foreground">
                {knownCount} known · {unknownCount} unknown
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleDone}
                disabled={!allRated}
                className="gap-1.5"
              >
                Done
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── StudyBox ─────────────────────────────────────────────────────────────────

interface StudyBoxProps {
  box: { id: string; label: string; x: number; y: number; width: number; height: number };
  state: BoxState;
  phase: "study" | "rate";
  onClick: () => void;
  onRate: (knew: boolean) => void;
}

function StudyBox({ box, state, phase, onClick }: StudyBoxProps) {
  const isHidden = state === "hidden";
  const isRevealed = state === "revealed";
  const isKnown = state === "known";
  const isUnknown = state === "unknown";

  return (
    <div
      className={[
        "absolute transition-all duration-200",
        isHidden ? "cursor-pointer hover:opacity-80" : "",
        isHidden ? "bg-slate-600/80 border-2 border-slate-500" : "",
        isRevealed ? "bg-violet-400/60 border-2 border-violet-500" : "",
        isKnown ? "bg-emerald-400/60 border-2 border-emerald-500" : "",
        isUnknown ? "bg-red-400/60 border-2 border-red-500" : "",
      ].join(" ")}
      style={{
        left: `${box.x}%`,
        top: `${box.y}%`,
        width: `${box.width}%`,
        height: `${box.height}%`,
      }}
      onClick={onClick}
    >
      {/* Label shown when revealed/rated */}
      {!isHidden && box.label && (
        <span className={[
          "absolute inset-0 flex items-center justify-center text-[11px] font-bold px-1 text-center leading-tight",
          isRevealed ? "text-violet-900 dark:text-violet-100" : isKnown ? "text-emerald-900 dark:text-emerald-100" : "text-red-900 dark:text-red-100",
        ].join(" ")}>
          {box.label}
        </span>
      )}

      {/* Hidden state: show question mark */}
      {isHidden && (
        <span className="absolute inset-0 flex items-center justify-center text-white font-bold text-sm">
          ?
        </span>
      )}

      {/* Phase indicator icons */}
      {phase === "rate" && isKnown && (
        <div className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center">
          <Check className="w-2.5 h-2.5 text-white" />
        </div>
      )}
      {phase === "rate" && isUnknown && (
        <div className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-red-500 flex items-center justify-center">
          <X className="w-2.5 h-2.5 text-white" />
        </div>
      )}
    </div>
  );
}

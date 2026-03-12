import { useState, useEffect, useRef } from "react";
import { X, ArrowRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

export type TourStep = {
  /** CSS selector or element id to highlight */
  targetId: string;
  title: string;
  description: string;
  /** Preferred tooltip placement */
  placement?: "top" | "bottom" | "left" | "right";
};

const TOUR_STEPS: TourStep[] = [
  {
    targetId: "tour-next-action",
    title: "Your Next Action",
    description:
      "This card always tells you the single most important thing to do right now — daily review, Daily Challenge, Study Plan task, or continuing where you left off. One clear focus, every session.",
    placement: "bottom",
  },
  {
    targetId: "tour-stat-row",
    title: "Your Stats at a Glance",
    description:
      "Streak, XP, level, and exam countdown — everything you need to track momentum without digging through menus.",
    placement: "bottom",
  },
  {
    targetId: "tour-daily-challenge",
    title: "Daily Challenge",
    description:
      "10 questions on today's topic with a 1.5× XP bonus. A new challenge drops every day — it's the fastest way to earn XP and discover weak spots.",
    placement: "top",
  },
  {
    targetId: "tour-weak-area",
    title: "Weak-Area Diagnostic",
    description:
      "Studola tracks every answer you give and surfaces the topics where you're struggling most. Drill them here to close the gap before exam day.",
    placement: "top",
  },
  {
    targetId: "tour-ai-study-hub",
    title: "AI Study Hub",
    description:
      "Upload PDFs, audio, images, or paste a YouTube link. The AI turns any material into flashcards, quizzes, and notes — then you can save them directly to your decks.",
    placement: "top",
  },
];

type Rect = { top: number; left: number; width: number; height: number };

function getRect(id: string): Rect | null {
  const el = document.getElementById(id);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top + window.scrollY, left: r.left + window.scrollX, width: r.width, height: r.height };
}

const PAD = 10; // spotlight padding around element

export default function SpotlightTour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const markSeen = trpc.dashboard.markTourSeen.useMutation();
  const utils = trpc.useUtils();
  const tooltipRef = useRef<HTMLDivElement>(null);

  const current = TOUR_STEPS[step];

  useEffect(() => {
    // Scroll target into view then measure
    const el = document.getElementById(current.targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      // Wait for scroll to settle
      const t = setTimeout(() => setRect(getRect(current.targetId)), 400);
      return () => clearTimeout(t);
    } else {
      setRect(null);
    }
  }, [step, current.targetId]);

  function finish() {
    markSeen.mutate(undefined, {
      onSuccess: () => utils.auth.me.invalidate(),
    });
    onDone();
  }

  function next() {
    if (step < TOUR_STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      finish();
    }
  }

  // Tooltip positioning
  const placement = current.placement ?? "bottom";
  const TOOLTIP_W = 320;
  const TOOLTIP_H = 160; // estimate

  let tooltipStyle: React.CSSProperties = {};
  if (rect) {
    const spotTop = rect.top - PAD;
    const spotLeft = rect.left - PAD;
    const spotW = rect.width + PAD * 2;
    const spotH = rect.height + PAD * 2;

    if (placement === "bottom") {
      tooltipStyle = {
        top: spotTop + spotH + 12,
        left: Math.max(8, spotLeft + spotW / 2 - TOOLTIP_W / 2),
      };
    } else if (placement === "top") {
      tooltipStyle = {
        top: spotTop - TOOLTIP_H - 12,
        left: Math.max(8, spotLeft + spotW / 2 - TOOLTIP_W / 2),
      };
    } else if (placement === "right") {
      tooltipStyle = {
        top: spotTop + spotH / 2 - TOOLTIP_H / 2,
        left: spotLeft + spotW + 12,
      };
    } else {
      tooltipStyle = {
        top: spotTop + spotH / 2 - TOOLTIP_H / 2,
        left: Math.max(8, spotLeft - TOOLTIP_W - 12),
      };
    }
    // Clamp to viewport width
    const vw = window.innerWidth;
    if ((tooltipStyle.left as number) + TOOLTIP_W > vw - 8) {
      tooltipStyle.left = vw - TOOLTIP_W - 8;
    }
  } else {
    // Fallback: center of screen
    tooltipStyle = {
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
    };
  }

  return (
    <>
      {/* Dark overlay with cutout */}
      <div
        className="fixed inset-0 z-[9998] pointer-events-none"
        style={{
          background: rect
            ? `radial-gradient(ellipse ${rect.width + PAD * 4}px ${rect.height + PAD * 4}px at ${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px, transparent 0%, transparent 40%, rgba(0,0,0,0.65) 70%)`
            : "rgba(0,0,0,0.65)",
        }}
      />
      {/* Spotlight border ring */}
      {rect && (
        <div
          className="fixed z-[9999] pointer-events-none rounded-2xl ring-2 ring-violet-400 ring-offset-0 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        />
      )}
      {/* Tooltip card */}
      <div
        ref={tooltipRef}
        className="fixed z-[10000] w-80 bg-card rounded-2xl shadow-2xl border border-border p-5"
        style={tooltipStyle}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 px-2 py-0.5 rounded-full border border-violet-200 dark:border-violet-700">
              {step + 1} / {TOUR_STEPS.length}
            </span>
            <h3 className="text-base font-bold text-foreground">{current.title}</h3>
          </div>
          <button
            onClick={finish}
            className="text-muted-foreground hover:text-foreground transition-colors ml-2 flex-shrink-0"
            aria-label="Skip tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-base text-muted-foreground leading-relaxed mb-4">{current.description}</p>
        {/* Step dots */}
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {TOUR_STEPS.map((_, i) => (
              <div
                key={i}
                className={cn(
                  "w-1.5 h-1.5 rounded-full transition-all",
                  i === step ? "bg-violet-500 w-4" : i < step ? "bg-violet-300" : "bg-slate-200"
                )}
              />
            ))}
          </div>
          <button
            onClick={next}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl studola-card bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-colors"
          >
            {step < TOUR_STEPS.length - 1 ? (
              <>Next <ArrowRight className="w-3.5 h-3.5" /></>
            ) : (
              "Let's go!"
            )}
          </button>
        </div>
      </div>
    </>
  );
}

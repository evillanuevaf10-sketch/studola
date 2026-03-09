import React, { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ChevronRight, RotateCcw, Sparkles, Trophy, BookOpen } from "lucide-react";
import confetti from "canvas-confetti";

interface FirstWinFlowProps {
  onComplete: () => void;
}

type FlowState = "loading" | "intro" | "cards" | "celebration" | "error";

export default function FirstWinFlow({ onComplete }: FirstWinFlowProps) {
  const [flowState, setFlowState] = useState<FlowState>("loading");
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [seenCards, setSeenCards] = useState<Set<number>>(new Set());
  const celebrationFired = useRef(false);

  const { data, isLoading, isError } = trpc.onboarding.getFirstWinCards.useQuery(undefined, {
    retry: 1,
    retryDelay: 1000,
  });

  useEffect(() => {
    if (isLoading) return;
    if (isError || !data || data.cards.length === 0) {
      setFlowState("error");
      return;
    }
    setFlowState("intro");
  }, [isLoading, isError, data]);

  function handleStartCards() {
    setFlowState("cards");
    setCardIndex(0);
    setIsFlipped(false);
    setSeenCards(new Set());
  }

  function handleFlip() {
    setIsFlipped(true);
    setSeenCards(prev => { const next = new Set(prev); next.add(cardIndex); return next; });
  }

  function handleNext() {
    if (!data) return;
    const nextIdx = cardIndex + 1;
    if (nextIdx >= data.cards.length) {
      // All cards done — show celebration
      setFlowState("celebration");
      if (!celebrationFired.current) {
        celebrationFired.current = true;
        setTimeout(() => {
          confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.5 },
            colors: ["#7c3aed", "#6366f1", "#f59e0b", "#10b981"],
          });
          setTimeout(() => {
            confetti({
              particleCount: 60,
              spread: 50,
              origin: { x: 0.1, y: 0.6 },
              colors: ["#7c3aed", "#6366f1"],
            });
            confetti({
              particleCount: 60,
              spread: 50,
              origin: { x: 0.9, y: 0.6 },
              colors: ["#f59e0b", "#10b981"],
            });
          }, 300);
        }, 100);
      }
    } else {
      setCardIndex(nextIdx);
      setIsFlipped(false);
    }
  }

  const currentCard = data?.cards[cardIndex];
  const totalCards = data?.cards.length ?? 5;
  const progressPct = ((cardIndex + (isFlipped ? 1 : 0)) / totalCards) * 100;

  // Loading state
  if (flowState === "loading") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-base text-muted-foreground">Preparing your first lesson…</p>
        </div>
      </div>
    );
  }

  // Error / skip state
  if (flowState === "error") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <div className="text-center max-w-sm px-6">
          <div className="w-14 h-14 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-7 h-7 text-violet-600 dark:text-violet-400" />
          </div>
          <h2 className="text-2xl font-display font-700 tracking-tight text-foreground mb-2">You're all set!</h2>
          <p className="text-base text-muted-foreground mb-6">Your study plan is ready. Let's get started.</p>
          <Button onClick={onComplete} className="bg-violet-600 hover:bg-violet-700 text-white px-8">
            Go to Dashboard <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  // Intro state
  if (flowState === "intro") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6">
        <div className="w-full max-w-md text-center">
          <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-6">
            <BookOpen className="w-8 h-8 text-violet-600 dark:text-violet-400" />
          </div>
          <h2 className="text-3xl font-display font-800 tracking-tight text-foreground mb-3">
            Let's learn your first 5 concepts
          </h2>
          <p className="text-muted-foreground mb-2">
            From <span className="font-semibold text-foreground">{data?.topicName}</span>
          </p>
          <p className="text-base text-muted-foreground mb-8">
            This takes about 2 minutes. Flip each card to see the answer, then move on.
          </p>

          <div className="flex items-center justify-center gap-2 mb-8">
            {Array.from({ length: totalCards }).map((_, i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-violet-200"
              />
            ))}
          </div>

          <Button
            onClick={handleStartCards}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white py-4 text-base font-semibold"
          >
            Start Learning <ChevronRight className="w-4 h-4 ml-1" />
          </Button>

          <button
            onClick={onComplete}
            className="mt-4 text-base text-muted-foreground hover:text-foreground transition-colors"
          >
            Skip for now
          </button>
        </div>
      </div>
    );
  }

  // Cards state
  if (flowState === "cards" && currentCard) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-background">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-border/50">
          <div className="flex items-center justify-between mb-3 max-w-lg mx-auto w-full">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span className="text-base font-medium text-muted-foreground">{data?.topicName}</span>
            </div>
            <span className="text-base text-muted-foreground">{cardIndex + 1} / {totalCards}</span>
          </div>
          <div className="max-w-lg mx-auto w-full">
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-violet-500 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card area */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
          <div className="w-full max-w-lg">
            {/* Flashcard */}
            <div
              className="relative w-full"
              style={{ perspective: "1000px" }}
            >
              <div
                className={`relative w-full transition-all duration-500`}
                style={{
                  transformStyle: "preserve-3d",
                  transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                  minHeight: "220px",
                }}
              >
                {/* Front */}
                <div
                  className="absolute inset-0 w-full rounded-2xl border border-border bg-card p-8 flex flex-col items-center justify-center text-center"
                  style={{ backfaceVisibility: "hidden" }}
                >
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-4">Question</p>
                  <p className="text-lg font-semibold text-foreground leading-relaxed">{currentCard.front}</p>
                </div>

                {/* Back */}
                <div
                  className="absolute inset-0 w-full rounded-2xl border border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20 dark:border-violet-800 p-8 flex flex-col items-center justify-center text-center"
                  style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                >
                  <p className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-4">Answer</p>
                  <p className="text-lg font-semibold text-foreground leading-relaxed">{currentCard.back}</p>
                </div>
              </div>
            </div>

            {/* Spacer to prevent layout shift */}
            <div style={{ minHeight: "220px" }} className="invisible" aria-hidden />

            {/* Actions */}
            <div className="mt-8 space-y-3">
              {!isFlipped ? (
                <Button
                  onClick={handleFlip}
                  className="w-full bg-violet-600 hover:bg-violet-700 text-white py-4 text-base font-semibold"
                >
                  <RotateCcw className="w-4 h-4 mr-2" /> Flip Card
                </Button>
              ) : (
                <Button
                  onClick={handleNext}
                  className="w-full bg-violet-600 hover:bg-violet-700 text-white py-4 text-base font-semibold"
                >
                  {cardIndex + 1 >= totalCards ? "See My Results →" : "Next Card →"}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Celebration state
  if (flowState === "celebration") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6">
        <div className="w-full max-w-md text-center">
          <div className="w-20 h-20 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-6 shadow-lg">
            <Trophy className="w-10 h-10 text-violet-600 dark:text-violet-400" />
          </div>

          <h2 className="text-3xl font-bold text-foreground mb-3">
            You just learned {totalCards} new concepts!
          </h2>
          <p className="text-muted-foreground mb-2">
            From <span className="font-semibold text-foreground">{data?.topicName}</span>
          </p>
          <p className="text-base text-muted-foreground mb-8">
            That's how every great score starts — one concept at a time.
          </p>

          <div className="flex items-center justify-center gap-3 mb-8">
            {Array.from({ length: totalCards }).map((_, i) => (
              <div
                key={i}
                className="w-8 h-8 rounded-full bg-violet-500 flex items-center justify-center"
              >
                <CheckCircle2 className="w-4 h-4 text-white" />
              </div>
            ))}
          </div>

          <Button
            onClick={onComplete}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white py-4 text-base font-semibold"
          >
            <Sparkles className="w-4 h-4 mr-2" /> Go to My Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return null;
}

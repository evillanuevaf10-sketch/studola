import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState, useCallback } from "react";
import {
  ArrowLeft, Brain, CheckCircle, Zap, RotateCcw, BookOpen,
  Clock, TrendingUp, AlertCircle, Palmtree, Star
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BreakModeDialog } from "@/components/BreakModeDialog";
import { BreakModeBanner } from "@/components/BreakModeBanner";
import { cn } from "@/lib/utils";
import { playGotIt, playStillLearning, playCardFlip, playDeckComplete } from "@/lib/sounds";
import { usePageTitle } from "@/hooks/usePageTitle";

// ─── Quality Button ───────────────────────────────────────────────────────────
interface QualityButtonProps {
  quality: number;
  label: string;
  sublabel: string;
  color: string;
  onClick: () => void;
}
function QualityButton({ label, sublabel, color, onClick }: QualityButtonProps) {
  usePageTitle("Daily Review");
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center rounded-xl studola-card border-2 px-3 py-2.5 transition-all active:scale-95 hover:shadow-md min-w-[72px]",
        color
      )}
    >
      <span className="text-sm font-bold leading-none">{label}</span>
      <span className="text-[10px] mt-0.5 opacity-70 leading-none">{sublabel}</span>
    </button>
  );
}

// ─── Interval Badge ───────────────────────────────────────────────────────────
function IntervalBadge({ interval, repetitions }: { interval: number; repetitions: number }) {
  const label = interval === 1 ? "Tomorrow" : interval < 7 ? `${interval}d` : interval < 30 ? `${Math.round(interval / 7)}w` : `${Math.round(interval / 30)}mo`;
  return (
    <span className="text-[10px] text-muted-foreground bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-full">
      Rep {repetitions} · Next: {label}
    </span>
  );
}

export default function SRSReviewPage() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: dueCards, isLoading } = trpc.srs.dueCards.useQuery({ limit: 50 });
  const reviewCard = trpc.flashcards.reviewCard.useMutation();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalReviewed, setTotalReviewed] = useState(0);
  const [showXpFloat, setShowXpFloat] = useState(false);
  const [lastXp, setLastXp] = useState(0);
  const [lastReviewInterval, setLastReviewInterval] = useState<number | null>(null);
  const [showBreakDialog, setShowBreakDialog] = useState(false);
  const { data: breakStatus } = trpc.srs.breakStatus.useQuery(undefined, { staleTime: 30000 });
  const [confidenceRating, setConfidenceRating] = useState<number>(3);

  const cards = dueCards ?? [];
  const currentCard = cards[currentIndex];
  const totalCards = cards.length;

  const handleQuality = useCallback(async (quality: number) => {
    if (!currentCard) return;
    const correct = quality >= 3;
    if (correct) {
      setCorrectCount((c) => c + 1);
      playGotIt();
    } else {
      playStillLearning();
    }
    setTotalReviewed((t) => t + 1);

    if (currentCard.flashcardId == null) return;
    const ratingToSend = confidenceRating;
    setConfidenceRating(3); // reset for next card
    try {
      const result = await reviewCard.mutateAsync({
        flashcardId: currentCard.flashcardId ?? 0,
        quality,
        topicId: currentCard.topicId,
        confidenceRating: ratingToSend,
      });
      if (result.xpGain) {
        setLastXp(result.xpGain);
        setShowXpFloat(true);
        setTimeout(() => setShowXpFloat(false), 1200);
      }
      const computedInterval = quality === 0 ? 1 : quality <= 2 ? 1 : quality === 4 ? 6 : 14;
      setLastReviewInterval(computedInterval);
      setTimeout(() => setLastReviewInterval(null), 2000);
      utils.gamification.stats.invalidate();
    } catch {}

    setIsFlipped(false);
    if (currentIndex + 1 >= totalCards) {
      setCompleted(true);
      playDeckComplete();
      utils.srs.dueCards.invalidate();
    } else {
      setCurrentIndex((i) => i + 1);
    }
  }, [currentCard, currentIndex, totalCards, reviewCard, utils]);

  // ─── Loading ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-8 flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <Brain className="w-12 h-12 text-violet-500 mx-auto mb-4 animate-pulse" />
            <p className="text-muted-foreground">Loading your review queue…</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ─── Empty State ────────────────────────────────────────────────────────────
  if (!isLoading && totalCards === 0) {
    return (
      <AppLayout>
        <div className="container py-8 max-w-lg mx-auto text-center">
          <div className="w-20 h-20 rounded-full bg-violet-50 dark:bg-violet-900/20 border-2 border-violet-200 dark:border-violet-700 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-violet-500" />
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground mb-2">All caught up!</h1>
          <p className="text-muted-foreground mb-6">
            You have no flashcards due for review right now. Keep studying to build your review queue.
          </p>
          <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card p-6 mb-6 text-base text-violet-700 dark:text-violet-300">
            <p className="font-semibold mb-1">How spaced repetition works</p>
            <p className="text-violet-600 dark:text-violet-400">When you rate a card as "Easy" or "Good," it won't reappear for days or weeks. Cards you find "Hard" or "Again" come back sooner. This optimizes your memory retention automatically.</p>
          </div>
          <Button className="btn-gradient" onClick={() => navigate("/dashboard")}>
            <BookOpen className="w-4 h-4 mr-2" /> Study New Cards
          </Button>
        </div>
      </AppLayout>
    );
  }

  // ─── Completed State ────────────────────────────────────────────────────────
  if (completed) {
    const pct = totalReviewed > 0 ? Math.round((correctCount / totalReviewed) * 100) : 0;
    return (
      <AppLayout>
        <div className="container py-8 max-w-lg mx-auto text-center">
          <div className="w-20 h-20 rounded-full bg-violet-50 dark:bg-violet-900/20 border-2 border-violet-200 dark:border-violet-700 flex items-center justify-center mx-auto mb-6">
            <TrendingUp className="w-10 h-10 text-violet-500" />
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground mb-2">Review Complete!</h1>
          <p className="text-muted-foreground mb-6">
            You reviewed {totalReviewed} card{totalReviewed !== 1 ? "s" : ""} with {pct}% accuracy.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 mb-6">
            <div className="rounded-xl studola-card border bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700 p-5">
              <div className="text-xl font-bold text-violet-700 dark:text-violet-300">{totalReviewed}</div>
              <div className="text-sm text-muted-foreground">Reviewed</div>
            </div>
            <div className="rounded-xl studola-card border bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700 p-5">
              <div className="text-xl font-bold text-green-700 dark:text-green-400">{correctCount}</div>
              <div className="text-sm text-muted-foreground">Correct</div>
            </div>
            <div className="rounded-xl studola-card border bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700 p-5">
              <div className="text-xl font-bold text-amber-700 dark:text-amber-400">{pct}%</div>
              <div className="text-sm text-muted-foreground">Accuracy</div>
            </div>
          </div>
          <Button className="btn-gradient w-full mb-3" onClick={() => navigate("/dashboard")}>
            Back to Dashboard
          </Button>
          <Button variant="outline" className="w-full" onClick={() => { setCurrentIndex(0); setCompleted(false); setCorrectCount(0); setTotalReviewed(0); }}>
            <RotateCcw className="w-4 h-4 mr-2" /> Review Again
          </Button>
        </div>
      </AppLayout>
    );
  }

  // ─── Main Review View ────────────────────────────────────────────────────────
  const progressPct = totalCards > 0 ? (currentIndex / totalCards) * 100 : 0;

  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/dashboard")}
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Dashboard
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-base font-semibold text-foreground flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-violet-500" />
                Due Today Review
              </span>
              <span className="text-base text-muted-foreground shrink-0 ml-2">{currentIndex + 1} / {totalCards}</span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        {/* Break mode banner */}
        {breakStatus?.active && (
          <BreakModeBanner
            endDate={breakStatus.endDate}
            daysRemaining={breakStatus.daysRemaining}
          />
        )}
        {/* SRS info banner */}
        <div className="flex items-center gap-2 mb-4 text-sm text-muted-foreground bg-slate-50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Rate each card honestly — the algorithm adjusts review intervals based on your confidence.</span>
        </div>

        {/* Card metadata */}
        {currentCard && (
          <div className="flex items-center gap-2 mb-3">
            <IntervalBadge interval={currentCard.interval} repetitions={currentCard.repetitions} />
            <span className="text-[10px] text-muted-foreground">
              EF: {currentCard.easeFactor.toFixed(2)}
            </span>
          </div>
        )}

        {/* XP float */}
        {showXpFloat && (
          <div className="fixed top-20 right-6 z-50 pointer-events-none">
            <div className="animate-xp-float flex items-center gap-1 bg-violet-500 text-white text-sm font-bold px-3 py-1 rounded-full shadow-lg">
              <Zap className="w-3.5 h-3.5" />+{lastXp} XP
            </div>
          </div>
        )}

        {/* Flashcard */}
        <div
          className="flashcard-container mb-6"

        >
          <div className={cn("flashcard-inner", isFlipped && "flipped")}>
            {/* Front */}
            <div
              className="flashcard-front glass-card flex flex-col items-center justify-center p-4 sm:p-8 cursor-pointer select-none"
              onClick={() => { playCardFlip(); setIsFlipped(true); }}
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 font-semibold">
                Question
              </span>
              <p className="text-base sm:text-lg font-semibold text-foreground text-center leading-relaxed">
                {currentCard?.front}
              </p>
              {currentCard?.hint && (
                <p className="mt-4 text-base text-muted-foreground text-center italic">
                  Hint: {currentCard.hint}
                </p>
              )}
              <p className="mt-6 text-sm text-muted-foreground">Tap to reveal answer</p>
            </div>
            {/* Back */}
            <div
              className="flashcard-back glass-card flex flex-col items-center justify-center p-4 sm:p-8 select-none border-violet-200 dark:border-violet-700 bg-primary/10"

            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-300 dark:border-violet-700 font-semibold">
                Answer
              </span>
              <p className="text-base sm:text-base text-foreground text-center leading-relaxed">
                {currentCard?.back}
              </p>
            </div>
          </div>
        </div>

        {/* Controls */}
        {!isFlipped ? (
          <div className="flex justify-center">
            <Button className="btn-gradient px-8" onClick={() => { playCardFlip(); setIsFlipped(true); }}>
              Reveal Answer
            </Button>
          </div>
        ) : (
          <div>
            {/* Confidence slider */}
            <div className="mb-4 px-2">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-muted-foreground flex items-center gap-2">
                  <Star className="w-3 h-3 text-yellow-400" />
                  Confidence before revealing
                </span>
                <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                  {["—", "Very Low", "Low", "Medium", "High", "Very High"][confidenceRating]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground">1</span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={confidenceRating}
                  onChange={(e) => setConfidenceRating(Number(e.target.value))}
                  className="flex-1 h-2 accent-violet-500 cursor-pointer"
                  aria-label="Confidence rating"
                />
                <span className="text-[10px] text-muted-foreground">5</span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => handleQuality(1)}
                className="w-full sm:w-auto flex flex-col items-center justify-center rounded-xl studola-card border-2 border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:bg-red-900/30 px-8 py-3.5 transition-all active:scale-95 hover:shadow-md sm:min-w-[130px]"
              >
                <span className="text-base font-bold leading-none">Struggled</span>
                <span className="text-[11px] mt-1 opacity-70 leading-none">Review soon</span>
              </button>
              <button
                onClick={() => handleQuality(4)}
                className="w-full sm:w-auto flex flex-col items-center justify-center rounded-xl studola-card border-2 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:bg-violet-900/30 px-8 py-3.5 transition-all active:scale-95 hover:shadow-md sm:min-w-[130px]"
              >
                <span className="text-base font-bold leading-none">Got It</span>
                <span className="text-[11px] mt-1 opacity-70 leading-none">Good interval</span>
              </button>
            </div>
            {lastReviewInterval !== null && (
              <p className="text-center text-sm font-semibold text-violet-600 dark:text-violet-400 mt-1.5 animate-fade-in-up">
                Next review in {lastReviewInterval} day{lastReviewInterval !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        )}

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mt-6">
          {cards.slice(Math.max(0, currentIndex - 4), Math.min(totalCards, currentIndex + 5)).map((_, i) => {
            const idx = Math.max(0, currentIndex - 4) + i;
            return (
              <div
                key={idx}
                className={cn(
                  "rounded-full transition-all duration-300",
                  idx === currentIndex ? "w-4 h-2 bg-violet-500" : "w-2 h-2 bg-slate-200"
                )}
              />
            );
          })}
        </div>

        {/* Skip */}
        <div className="flex justify-center mt-4">
          <button
            className="text-sm text-muted-foreground hover:text-foreground underline underline-offset-2"
            onClick={() => {
              if (currentIndex + 1 >= totalCards) { setCompleted(true); } else { setCurrentIndex((i) => i + 1); setIsFlipped(false); }
            }}
          >
            Skip this card
          </button>
        </div>
      </div>
    </AppLayout>
  );
}

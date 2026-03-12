import { useState, useEffect, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { playGotIt, playStillLearning, playCardFlip, playDeckComplete } from "@/lib/sounds";
import {
  ArrowLeft, Brain, CheckCircle, Zap, RotateCcw, BookOpen,
  TrendingUp, Clock, Star, Palmtree,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { BreakModeDialog } from "@/components/BreakModeDialog";
import { BreakModeBanner } from "@/components/BreakModeBanner";
import { MatchingCardStudy } from "@/components/MatchingCardStudy";
import ImageOcclusionStudy from "@/components/ImageOcclusionStudy";
import { parseOcclusionData } from "@shared/types";

// ─── Quality button config ────────────────────────────────────────────────────
const QUALITY_BUTTONS = [
  { quality: 0, label: "Blackout", sublabel: "No idea", key: "1", color: "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 hover:bg-red-100 dark:bg-red-900/30" },
  { quality: 2, label: "Hard", sublabel: "Struggled", key: "2", color: "border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-900/20 text-orange-700 hover:bg-orange-100 dark:bg-orange-900/30" },
  { quality: 4, label: "Good", sublabel: "Got it", key: "3", color: "border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:bg-violet-900/30" },
  { quality: 5, label: "Easy", sublabel: "Perfect", key: "4", color: "border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:bg-blue-900/30" },
];

// ─── Interval label helper ────────────────────────────────────────────────────
function intervalLabel(days: number) {
  if (days <= 1) return "Tomorrow";
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.round(days / 7)}w`;
  return `${Math.round(days / 30)}mo`;
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CustomDeckReviewPage() {
  usePageTitle("Deck Review");
  const params = useParams<{ deckId: string }>();
  const [, navigate] = useLocation();
  const deckId = parseInt(params.deckId);
  const utils = trpc.useUtils();

  const { data: dueCards, isLoading } = trpc.customDecks.getDueCards.useQuery(
    { deckId, limit: 50 },
    { staleTime: 0 }
  );
  const { data: deckInfo } = trpc.customDecks.get.useQuery({ deckId });
  const reviewCard = trpc.customDecks.reviewCard.useMutation();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalReviewed, setTotalReviewed] = useState(0);
  const [showXpFloat, setShowXpFloat] = useState(false);
  const [lastXp, setLastXp] = useState(0);
  const [lastInterval, setLastInterval] = useState<number | null>(null);
  const [showBreakDialog, setShowBreakDialog] = useState(false);
  const { data: breakStatus } = trpc.srs.breakStatus.useQuery(undefined, { staleTime: 30000 });
  const [confidenceRating, setConfidenceRating] = useState<number>(3);
  // For matching cards: null = game in progress, number = suggested quality after game
  const [matchingCompleted, setMatchingCompleted] = useState<number | null>(null);

  const cards = dueCards ?? [];
  const currentCard = cards[currentIndex];
  const totalCards = cards.length;
  const progressPct = totalCards > 0 ? (currentIndex / totalCards) * 100 : 0;

  // ─── Keyboard shortcuts ───────────────────────────────────────────────────
  const handleRate = useCallback(async (quality: number) => {
    if (!currentCard || reviewCard.isPending) return;
    const correct = quality >= 3;
    if (correct) { setCorrectCount((c) => c + 1); playGotIt(); }
    else { playStillLearning(); }
    setTotalReviewed((t) => t + 1);
    const ratingToSend = confidenceRating;
    setConfidenceRating(3); // reset for next card
    try {
      const result = await reviewCard.mutateAsync({ customDeckCardId: currentCard.customDeckCardId!, quality, confidenceRating: ratingToSend });
      if (result.xpGain) {
        setLastXp(result.xpGain);
        setShowXpFloat(true);
        setTimeout(() => setShowXpFloat(false), 1200);
      }
      const computed = quality === 0 ? 1 : quality <= 2 ? 1 : quality === 4 ? 6 : 14;
      setLastInterval(computed);
      setTimeout(() => setLastInterval(null), 2000);
      utils.gamification.stats.invalidate();
      utils.customDecks.getDueCount.invalidate();
    } catch {}
    setIsFlipped(false);
    setMatchingCompleted(null); // reset for next card
    if (currentIndex + 1 >= totalCards) {
      setCompleted(true);
      playDeckComplete();
      utils.customDecks.getDueCards.invalidate({ deckId });
    } else {
      setCurrentIndex((i) => i + 1);
    }
  }, [currentCard, currentIndex, totalCards, reviewCard, utils, deckId]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (completed) return;
      if (e.code === "Space") { e.preventDefault(); if (!isFlipped) { playCardFlip(); setIsFlipped(true); } }
      if (!isFlipped) return;
      if (e.key === "1") handleRate(0);
      if (e.key === "2") handleRate(2);
      if (e.key === "3") handleRate(4);
      if (e.key === "4") handleRate(5);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isFlipped, completed, handleRate]);

  // ─── Loading ──────────────────────────────────────────────────────────────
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

  // ─── No cards due ─────────────────────────────────────────────────────────
  if (!isLoading && totalCards === 0) {
    return (
      <AppLayout>
        <div className="container py-8 max-w-lg mx-auto text-center">
          <div className="w-20 h-20 rounded-full bg-violet-50 dark:bg-violet-900/20 border-2 border-violet-200 dark:border-violet-700 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-violet-500" />
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground mb-2">All caught up!</h1>
          <p className="text-muted-foreground mb-6">
            No cards are due for review in <strong>{deckInfo?.title ?? "this deck"}</strong> right now. Come back later or study all cards from the deck page.
          </p>
          <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card p-6 mb-6 text-base text-violet-700 dark:text-violet-300">
            <p className="font-semibold mb-1">How spaced repetition works</p>
            <p className="text-violet-600 dark:text-violet-400">Cards you rate "Easy" or "Good" won't reappear for days or weeks. Cards you find hard come back sooner — optimizing your memory automatically.</p>
          </div>
          <Button className="btn-gradient" onClick={() => navigate("/decks")}>
            <BookOpen className="w-4 h-4 mr-2" /> Back to My Decks
          </Button>
        </div>
      </AppLayout>
    );
  }

  // ─── Completed ────────────────────────────────────────────────────────────
  if (completed) {
    const pct = totalReviewed > 0 ? Math.round((correctCount / totalReviewed) * 100) : 0;
    return (
      <AppLayout>
        <div className="container py-8 max-w-lg mx-auto text-center">
          <div className="w-20 h-20 rounded-full bg-violet-50 dark:bg-violet-900/20 border-2 border-violet-200 dark:border-violet-700 flex items-center justify-center mx-auto mb-6">
            <Star className="w-10 h-10 text-violet-500" />
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground mb-2">Session Complete!</h1>
          <p className="text-muted-foreground mb-6">
            You reviewed {totalReviewed} card{totalReviewed !== 1 ? "s" : ""} from <strong>{deckInfo?.title ?? "your deck"}</strong> with {pct}% accuracy.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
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
          <Button className="btn-gradient w-full mb-3" onClick={() => navigate("/decks")}>
            <BookOpen className="w-4 h-4 mr-2" /> Back to My Decks
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => { setCurrentIndex(0); setCompleted(false); setCorrectCount(0); setTotalReviewed(0); setIsFlipped(false); }}
          >
            <RotateCcw className="w-4 h-4 mr-2" /> Review Again
          </Button>
        </div>
      </AppLayout>
    );
  }

  // ─── Main review view ─────────────────────────────────────────────────────
  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/decks")}
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> My Decks
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-base font-semibold text-foreground flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-violet-500" />
                {deckInfo?.title ?? "Deck Review"}
              </span>
              <span className="text-base text-muted-foreground shrink-0 ml-2">
                {currentIndex + 1} / {totalCards}
              </span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
          {!breakStatus?.active && (
            <button
              onClick={() => setShowBreakDialog(true)}
              className="shrink-0 flex items-center gap-1 text-sm text-muted-foreground hover:text-amber-600 dark:text-amber-400 transition-colors px-2 py-1 rounded-lg hover:bg-amber-50 dark:bg-amber-900/20"
              title="Take a vacation break"
            >
              <Palmtree className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Break</span>
            </button>
          )}
        </div>

        {/* Break mode dialog */}
        <BreakModeDialog
          open={showBreakDialog}
          onOpenChange={setShowBreakDialog}
        />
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
            <span className="text-[10px] text-muted-foreground bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-full">
              Rep {currentCard.repetitions} · Next: {intervalLabel(currentCard.interval)}
            </span>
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

        {/* Next-review label */}
        {lastInterval !== null && (
          <div className="fixed top-20 left-6 z-50 pointer-events-none">
            <div className="animate-xp-float flex items-center gap-1 bg-blue-500 text-white text-xs font-semibold px-3 py-1 rounded-full shadow">
              <TrendingUp className="w-3 h-3" /> Next: {intervalLabel(lastInterval)}
            </div>
          </div>
        )}

        {/* Flashcard — matching/image_occlusion cards get their own UI */}
        {currentCard?.cardType === "matching" ? (
          <div className="mb-6">
            {matchingCompleted === null ? (
              <MatchingCardStudy
                prompt={currentCard.front}
                back={currentCard.back}
                onComplete={(correct, total) => {
                  // Suggest quality: perfect = 5, otherwise 3
                  const suggested = correct === total ? 5 : 3;
                  setMatchingCompleted(suggested);
                }}
                onSkip={() => setMatchingCompleted(3)}
              />
            ) : (
              <div className="studola-card rounded-2xl border bg-card p-6 text-center">
                <p className="text-base font-semibold text-foreground mb-1">Matching complete!</p>
                <p className="text-sm text-muted-foreground">Rate how well you knew these pairs:</p>
              </div>
            )}
          </div>
        ) : currentCard?.cardType === "image_occlusion" ? (
          <div className="mb-6">
            {matchingCompleted === null ? (
              <div className="flex flex-col gap-3">
                <p className="text-base font-medium text-center text-foreground">{currentCard.front}</p>
                {(() => {
                  const od = parseOcclusionData(currentCard.occlusionData ?? null);
                  if (!od) return <div className="text-center text-muted-foreground py-8">No occlusion data found for this card.</div>;
                  return (
                    <ImageOcclusionStudy
                      data={od}
                      onComplete={(score) => {
                        const suggested = score >= 0.8 ? 5 : score >= 0.5 ? 4 : 2;
                        setMatchingCompleted(suggested);
                      }}
                    />
                  );
                })()}
              </div>
            ) : (
              <div className="studola-card rounded-2xl border bg-card p-6 text-center">
                <p className="text-base font-semibold text-foreground mb-1">Occlusion complete!</p>
                <p className="text-sm text-muted-foreground">Rate how well you knew these labels:</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flashcard-container mb-6">
            <div className={cn("flashcard-inner", isFlipped && "flipped")}>
              {/* Front */}
              <div
                className="flashcard-front glass-card flex flex-col items-center justify-center p-4 sm:p-8 cursor-pointer select-none"
                onClick={() => { playCardFlip(); setIsFlipped(true); }}
              >
                <span className="mb-4 text-xs px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 font-semibold">
                  Question
                </span>
                {currentCard?.frontImageUrl && (
                  <img src={currentCard.frontImageUrl} alt="" className="max-h-40 rounded-xl object-contain mb-4" />
                )}
                <p className="text-base sm:text-lg font-semibold text-foreground text-center leading-relaxed">
                  {currentCard?.front}
                </p>
                <p className="mt-6 text-sm text-muted-foreground">Tap or press Space to reveal</p>
              </div>
              {/* Back */}
              <div
                className="flashcard-back glass-card flex flex-col items-center justify-center p-4 sm:p-8 select-none border-violet-200 dark:border-violet-700 bg-primary/10"

              >
                <span className="mb-4 text-xs px-3 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-300 dark:border-violet-700 font-semibold">
                  Answer
                </span>
                {currentCard?.backImageUrl && (
                  <img src={currentCard.backImageUrl} alt="" className="max-h-40 rounded-xl object-contain mb-4" />
                )}
                <p className="text-base sm:text-base text-foreground text-center leading-relaxed">
                  {currentCard?.back}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Rating buttons — show for non-matching cards when flipped, or for matching cards after game */}
        {(currentCard?.cardType !== "matching" ? isFlipped : matchingCompleted !== null) ? (
          <div className="space-y-2">
            {/* Confidence slider */}
            <div className="mb-3 px-1">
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
            <p className="text-sm text-center text-muted-foreground mb-3">
              How well did you know this? <span className="opacity-60">(keys 1–4)</span>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUALITY_BUTTONS.map((btn) => (
                <button
                  key={btn.quality}
                  onClick={() => handleRate(btn.quality)}
                  disabled={reviewCard.isPending}
                  className={cn(
                    "flex flex-col items-center py-3 px-2 rounded-xl studola-card border-2 font-bold transition-all active:scale-95 disabled:opacity-50",
                    btn.color
                  )}
                >
                  <span className="text-sm font-bold">{btn.label}</span>
                  <span className="text-xs opacity-70 mt-0.5">{btn.sublabel}</span>
                  <span className="text-xs opacity-50 mt-1">[{btn.key}]</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          currentCard?.cardType !== "matching" ? (
            <div className="flex justify-center">
              <Button
                size="lg"
                className="btn-gradient px-10"
                onClick={() => { playCardFlip(); setIsFlipped(true); }}
              >
                Reveal Answer
              </Button>
            </div>
          ) : null
        )}

        {/* Session stats footer */}
        <div className="mt-8 flex items-center justify-center gap-6 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <CheckCircle className="w-3.5 h-3.5 text-green-500" />
            {correctCount} correct
          </span>
          <span className="flex items-center gap-2">
            <Brain className="w-3.5 h-3.5 text-violet-500" />
            {totalReviewed} reviewed
          </span>
          <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 text-xs">
            <Zap className="w-3 h-3 mr-1" />
            {totalReviewed > 0 ? Math.round((correctCount / totalReviewed) * 100) : 0}% accuracy
          </Badge>
        </div>
      </div>
    </AppLayout>
  );
}

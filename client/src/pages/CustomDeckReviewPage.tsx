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
  TrendingUp, Clock, Star,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fsrs, createEmptyCard, Rating, State, type Card as FSRSCard } from "ts-fsrs";

// ─── FSRS interval preview ───────────────────────────────────────────────────
function cardToFSRS(card: { fsrsStability?: number | null; fsrsDifficulty?: number | null; fsrsState?: number | null; fsrsElapsedDays?: number | null; fsrsScheduledDays?: number | null; fsrsReps?: number | null; fsrsLapses?: number | null; lastReviewedAt?: Date | string | null }): FSRSCard {
  const isNew = !card.fsrsStability;
  if (isNew) return createEmptyCard();
  return {
    due: card.lastReviewedAt ? new Date(card.lastReviewedAt) : new Date(),
    stability: card.fsrsStability ?? 1,
    difficulty: card.fsrsDifficulty ?? 5,
    elapsed_days: card.fsrsElapsedDays ?? 0,
    scheduled_days: card.fsrsScheduledDays ?? 0,
    reps: card.fsrsReps ?? 0,
    lapses: card.fsrsLapses ?? 0,
    state: (card.fsrsState ?? 0) as State,
    last_review: card.lastReviewedAt ? new Date(card.lastReviewedAt) : undefined,
    learning_steps: 0,
  };
}

// Returns predicted scheduled_days for each rating: [again, hard, good, easy]
function computeFSRSIntervals(card: Parameters<typeof cardToFSRS>[0]): [number, number, number, number] {
  try {
    const f = fsrs();
    const fsrsCard = cardToFSRS(card);
    const result = f.repeat(fsrsCard, new Date());
    return [
      result[Rating.Again]?.card.scheduled_days ?? 0,
      result[Rating.Hard]?.card.scheduled_days ?? 1,
      result[Rating.Good]?.card.scheduled_days ?? 3,
      result[Rating.Easy]?.card.scheduled_days ?? 7,
    ];
  } catch {
    return [0, 1, 3, 7];
  }
}

// ─── Quality button config ─────────────────────────────────────────────────────
const QUALITY_BUTTONS = [
  { quality: 0, label: "Blackout", sublabel: "No idea", key: "1", color: "border-red-300 bg-red-50 text-red-700 hover:bg-red-100" },
  { quality: 2, label: "Hard", sublabel: "Struggled", key: "2", color: "border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100" },
  { quality: 4, label: "Good", sublabel: "Got it", key: "3", color: "border-teal-300 bg-teal-50 text-teal-700 hover:bg-teal-100" },
  { quality: 5, label: "Easy", sublabel: "Perfect", key: "4", color: "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100" },
];

// ─── Cloze rendering helpers ─────────────────────────────────────────────────
function parseClozeSegments(text: string) {
  const parts = text.split(/(\{\{[^}]+\}\})/g);
  return parts.map((p) => {
    if (/^\{\{[^}]+\}\}$/.test(p)) return { text: p.slice(2, -2), isCloze: true };
    return { text: p, isCloze: false };
  });
}

function ClozeCardFront({ text }: { text: string }) {
  const segments = parseClozeSegments(text);
  return (
    <p className="text-sm sm:text-lg font-semibold text-foreground text-center leading-relaxed">
      {segments.map((seg, i) =>
        seg.isCloze ? (
          <span key={i} className="inline-block bg-slate-300 text-transparent rounded px-4 mx-0.5 select-none" style={{ minWidth: "3rem" }}>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </p>
  );
}

function ClozeCardBack({ text }: { text: string }) {
  const segments = parseClozeSegments(text);
  return (
    <p className="text-sm sm:text-base text-foreground text-center leading-relaxed">
      {segments.map((seg, i) =>
        seg.isCloze ? (
          <span key={i} className="bg-teal-100 text-teal-800 px-1 rounded font-semibold mx-0.5">{seg.text}</span>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </p>
  );
}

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
    try {
      const result = await reviewCard.mutateAsync({ customDeckCardId: currentCard.customDeckCardId!, quality });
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
            <Brain className="w-12 h-12 text-teal-500 mx-auto mb-4 animate-pulse" />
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
          <div className="w-20 h-20 rounded-full bg-teal-50 border-2 border-teal-200 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-teal-500" />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">All caught up!</h1>
          <p className="text-muted-foreground mb-6">
            No cards are due for review in <strong>{deckInfo?.title ?? "this deck"}</strong> right now. Come back later or study all cards from the deck page.
          </p>
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 mb-6 text-sm text-teal-700">
            <p className="font-semibold mb-1">How spaced repetition works</p>
            <p className="text-teal-600">Cards you rate "Easy" or "Good" won't reappear for days or weeks. Cards you find hard come back sooner — optimizing your memory automatically.</p>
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
          <div className="w-20 h-20 rounded-full bg-teal-50 border-2 border-teal-200 flex items-center justify-center mx-auto mb-6">
            <Star className="w-10 h-10 text-teal-500" />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Session Complete!</h1>
          <p className="text-muted-foreground mb-6">
            You reviewed {totalReviewed} card{totalReviewed !== 1 ? "s" : ""} from <strong>{deckInfo?.title ?? "your deck"}</strong> with {pct}% accuracy.
          </p>
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="rounded-xl border bg-teal-50 border-teal-200 p-3">
              <div className="text-xl font-bold text-teal-700">{totalReviewed}</div>
              <div className="text-xs text-muted-foreground">Reviewed</div>
            </div>
            <div className="rounded-xl border bg-green-50 border-green-200 p-3">
              <div className="text-xl font-bold text-green-700">{correctCount}</div>
              <div className="text-xs text-muted-foreground">Correct</div>
            </div>
            <div className="rounded-xl border bg-amber-50 border-amber-200 p-3">
              <div className="text-xl font-bold text-amber-700">{pct}%</div>
              <div className="text-xs text-muted-foreground">Accuracy</div>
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
              <span className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-teal-500" />
                {deckInfo?.title ?? "Deck Review"}
              </span>
              <span className="text-sm text-muted-foreground shrink-0 ml-2">
                {currentIndex + 1} / {totalCards}
              </span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        {/* SRS info banner */}
        <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Rate each card honestly — the algorithm adjusts review intervals based on your confidence.</span>
        </div>

        {/* Card metadata */}
        {currentCard && (
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] text-muted-foreground bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
              {(currentCard as any).fsrsReps > 0 ? `Rep ${(currentCard as any).fsrsReps}` : "New card"}
              {(currentCard as any).fsrsStability ? ` · Stability ${((currentCard as any).fsrsStability as number).toFixed(1)}d` : ""}
            </span>
          </div>
        )}

        {/* XP float */}
        {showXpFloat && (
          <div className="fixed top-20 right-6 z-50 pointer-events-none">
            <div className="animate-xp-float flex items-center gap-1 bg-teal-500 text-white text-sm font-bold px-3 py-1 rounded-full shadow-lg">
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

        {/* Flashcard */}
        <div className="flashcard-container mb-6">
          <div className={cn("flashcard-inner", isFlipped && "flipped")}>
            {/* Front */}
            <div
              className="flashcard-front glass-card flex flex-col items-center justify-center p-4 sm:p-8 cursor-pointer select-none"
              onClick={() => { playCardFlip(); setIsFlipped(true); }}
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 font-semibold">
                Question
              </span>
              {currentCard?.frontImageUrl && (
                <img src={currentCard.frontImageUrl} alt="" className="max-h-40 rounded-xl object-contain mb-4" />
              )}
              {(currentCard as any)?.cardType === "cloze" ? (
                <ClozeCardFront text={currentCard?.front ?? ""} />
              ) : (
                <p className="text-sm sm:text-lg font-semibold text-foreground text-center leading-relaxed">
                  {currentCard?.front}
                </p>
              )}
              <p className="mt-6 text-xs text-muted-foreground">Tap or press Space to reveal</p>
            </div>
            {/* Back */}
            <div
              className="flashcard-back glass-card flex flex-col items-center justify-center p-4 sm:p-8 select-none border-teal-200"
              style={{ background: "oklch(0.97 0.012 195)" }}
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-teal-100 text-teal-700 border border-teal-300 font-semibold">
                Answer
              </span>
              {currentCard?.backImageUrl && (
                <img src={currentCard.backImageUrl} alt="" className="max-h-40 rounded-xl object-contain mb-4" />
              )}
              {(currentCard as any)?.cardType === "cloze" ? (
                <ClozeCardBack text={currentCard?.front ?? ""} />
              ) : (
                <p className="text-sm sm:text-base text-foreground text-center leading-relaxed">
                  {currentCard?.back}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Rating buttons */}
        {isFlipped ? (
          <div className="space-y-2">
            <p className="text-xs text-center text-muted-foreground mb-3">
              How well did you know this? <span className="opacity-60">(keys 1–4)</span>
            </p>
            <div className="grid grid-cols-4 gap-2">
              {(() => {
                const intervals = currentCard ? computeFSRSIntervals(currentCard as any) : [0, 1, 3, 7] as [number, number, number, number];
                return QUALITY_BUTTONS.map((btn, i) => (
                  <button
                    key={btn.quality}
                    onClick={() => handleRate(btn.quality)}
                    disabled={reviewCard.isPending}
                    className={cn(
                      "flex flex-col items-center py-3 px-2 rounded-xl border-2 font-bold transition-all active:scale-95 disabled:opacity-50",
                      btn.color
                    )}
                  >
                    <span className="text-sm font-bold">{btn.label}</span>
                    <span className="text-xs opacity-70 mt-0.5">{btn.sublabel}</span>
                    <span className="text-[10px] font-semibold mt-1 opacity-80">{intervalLabel(intervals[i])}</span>
                    <span className="text-xs opacity-40 mt-0.5">[{btn.key}]</span>
                  </button>
                ));
              })()}
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <Button
              size="lg"
              className="btn-gradient px-10"
              onClick={() => { playCardFlip(); setIsFlipped(true); }}
            >
              Reveal Answer
            </Button>
          </div>
        )}

        {/* Session stats footer */}
        <div className="mt-8 flex items-center justify-center gap-6 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5 text-green-500" />
            {correctCount} correct
          </span>
          <span className="flex items-center gap-1">
            <Brain className="w-3.5 h-3.5 text-teal-500" />
            {totalReviewed} reviewed
          </span>
          <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50 text-xs">
            <Zap className="w-3 h-3 mr-1" />
            {totalReviewed > 0 ? Math.round((correctCount / totalReviewed) * 100) : 0}% accuracy
          </Badge>
        </div>
      </div>
    </AppLayout>
  );
}

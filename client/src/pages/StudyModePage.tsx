import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, RotateCcw, ArrowRight, BookOpen, Brain, Trophy, Zap, ChevronLeft } from "lucide-react";
import confetti from "canvas-confetti";
import { cn } from "@/lib/utils";
import { playQuizCorrect, playQuizWrong, playDeckComplete, playCardFlip } from "@/lib/sounds";

// ─── Types ────────────────────────────────────────────────────────────────────
type StudyCard = {
  id: number;
  front: string;
  back: string;
  hint?: string | null;
  topicId: number;
  srsRecord: {
    cardStatus: "NEW" | "LEARNING" | "REVIEW" | "MASTERED";
    repetitions: number;
    interval: number;
  } | null;
};

type SessionPhase = "loading" | "intro" | "quiz" | "complete";

type CardResult = {
  cardId: number;
  correct: boolean;
  attempts: number;
};

// ─── Flip Card Component ──────────────────────────────────────────────────────
function FlipCard({
  front,
  back,
  hint,
  isFlipped,
  onFlip,
  badge,
}: {
  front: string;
  back: string;
  hint?: string | null;
  isFlipped: boolean;
  onFlip: () => void;
  badge?: string;
}) {
  return (
    <div
      className="relative w-full cursor-pointer select-none"
      style={{ perspective: "1200px", minHeight: "260px" }}
      onClick={onFlip}
    >
      <div
        className="relative w-full h-full transition-transform duration-500"
        style={{
          transformStyle: "preserve-3d",
          transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          minHeight: "260px",
        }}
      >
        {/* Front */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-border bg-card shadow-lg p-8"
          style={{ backfaceVisibility: "hidden" }}
        >
          {badge && (
            <span className="absolute top-4 left-4 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
              {badge}
            </span>
          )}
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-4">Question</p>
          <p className="text-xl font-semibold text-center text-foreground leading-relaxed">{front}</p>
          {hint && (
            <p className="mt-4 text-base text-muted-foreground italic text-center">Hint: {hint}</p>
          )}
          <p className="mt-6 text-sm text-muted-foreground">Tap to reveal answer</p>
        </div>

        {/* Back */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-primary/30 bg-primary/5 shadow-lg p-8"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-4">Answer</p>
          <p className="text-xl font-semibold text-center text-foreground leading-relaxed">{back}</p>
        </div>
      </div>
    </div>
  );
}

// ─── Introduction Phase ───────────────────────────────────────────────────────
function IntroPhase({
  cards,
  onDone,
  storageKey,
}: {
  cards: StudyCard[];
  onDone: () => void;
  storageKey: string;
}) {
  const [index, setIndex] = useState(() => {
    try {
      const v = sessionStorage.getItem(storageKey + ":intro");
      return v ? Math.min(parseInt(v, 10), cards.length - 1) : 0;
    } catch { return 0; }
  });
  const [flipped, setFlipped] = useState(false);
  const current = cards[index];
  const isLast = index === cards.length - 1;

  // Persist intro position so a page refresh resumes here
  useEffect(() => {
    try { sessionStorage.setItem(storageKey + ":intro", String(index)); } catch {}
  }, [index, storageKey]);

  function next() {
    if (isLast) {
      try { sessionStorage.removeItem(storageKey + ":intro"); } catch {}
      onDone();
    } else {
      setFlipped(false);
      setTimeout(() => setIndex((i) => i + 1), 50);
    }
  }

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-xl mx-auto">
      {/* Header */}
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          <span className="font-semibold text-foreground">Introduction</span>
          <Badge variant="secondary" className="text-xs">Card {index + 1} of {cards.length}</Badge>
        </div>
        <p className="text-sm text-muted-foreground hidden sm:block">Learn each card before the quiz</p>
      </div>

      {/* Progress */}
      <Progress value={((index + 1) / cards.length) * 100} className="w-full h-1.5" />

      {/* Card */}
      <FlipCard
        front={current.front}
        back={current.back}
        hint={current.hint}
        isFlipped={flipped}
        onFlip={() => setFlipped((f) => !f)}
        badge={current.srsRecord?.cardStatus === "NEW" ? "New" : current.srsRecord?.cardStatus === "LEARNING" ? "Relearning" : "Review"}
      />

      {/* Controls */}
      <div className="flex gap-3 w-full">
        {!flipped ? (
          <Button
            className="flex-1"
            variant="outline"
            onClick={() => setFlipped(true)}
          >
            Show Answer
          </Button>
        ) : (
          <Button className="flex-1" onClick={next}>
            {isLast ? (
              <>Start Quiz <Brain className="w-4 h-4 ml-2" /></>
            ) : (
              <>Next Card <ArrowRight className="w-4 h-4 ml-2" /></>
            )}
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground text-center">
        Study all {cards.length} cards, then you'll be quizzed on them
      </p>
    </div>
  );
}

// ─── Quiz Phase ────────────────────────────────────────────────────────────────────────────────
function QuizPhase({
  cards,
  onComplete,
  storageKey,
}: {
  cards: StudyCard[];
  onComplete: (results: CardResult[]) => void;
  storageKey: string;
}) {
  // Restore answered card IDs from sessionStorage so a refresh resumes progress
  const [queue, setQueue] = useState<StudyCard[]>(() => {
    try {
      const saved = sessionStorage.getItem(storageKey + ":quiz-answered");
      if (saved) {
        const answeredIds: number[] = JSON.parse(saved);
        return cards.filter((c) => !answeredIds.includes(c.id));
      }
    } catch {}
    return [...cards];
  });
  const [penaltyBox, setPenaltyBox] = useState<{ card: StudyCard; showAfter: number }[]>([]);
  const [answered, setAnswered] = useState<CardResult[]>([]);
  const [sessionAnswered, setSessionAnswered] = useState<Map<number, CardResult>>(new Map());
  const [flipped, setFlipped] = useState(false);
  const [showResult, setShowResult] = useState<"correct" | "incorrect" | null>(null);
  const [cardsShownSincePenalty, setCardsShownSincePenalty] = useState(0);
  const totalCards = cards.length;

  // Build current active queue by injecting penalty cards when due
  const activeQueue = useCallback((): StudyCard[] => {
    const due = penaltyBox
      .filter((p) => p.showAfter <= cardsShownSincePenalty)
      .map((p) => p.card);
    return [...due, ...queue];
  }, [queue, penaltyBox, cardsShownSincePenalty]);

  const currentCard = activeQueue()[0];
  const masteredCount = sessionAnswered.size > 0
    ? Array.from(sessionAnswered.values()).filter((r) => r.correct).length
    : 0;
  const totalRemaining = queue.length + penaltyBox.length;

  function handleAnswer(correct: boolean) {
    if (!currentCard || showResult) return;
    setShowResult(correct ? "correct" : "incorrect");
    if (correct) playQuizCorrect(); else playQuizWrong();

    setTimeout(() => {
      setShowResult(null);
      setFlipped(false);

      const existing = sessionAnswered.get(currentCard.id);
      const attempts = (existing?.attempts ?? 0) + 1;
      const result: CardResult = { cardId: currentCard.id, correct, attempts };

      setSessionAnswered((prev) => new Map(prev).set(currentCard.id, result));
      setCardsShownSincePenalty((n) => n + 1);

      if (correct) {
        // Remove from penalty box if it was there
        setPenaltyBox((pb) => pb.filter((p) => p.card.id !== currentCard.id));
        // Remove from queue
        setQueue((q) => q.filter((c) => c.id !== currentCard.id));
        setAnswered((prev) => [...prev.filter((r) => r.cardId !== currentCard.id), result]);
      } else {
        // Put in penalty box — show again after 2-3 other cards
        const showAfter = cardsShownSincePenalty + 2 + Math.floor(Math.random() * 2);
        setPenaltyBox((pb) => {
          const existing = pb.find((p) => p.card.id === currentCard.id);
          if (existing) {
            return pb.map((p) =>
              p.card.id === currentCard.id ? { ...p, showAfter } : p
            );
          }
          return [...pb, { card: currentCard, showAfter }];
        });
        // Remove from main queue (it's now in penalty box)
        setQueue((q) => q.filter((c) => c.id !== currentCard.id));
      }
    }, 800);
  }

  // Persist answered card IDs so a page refresh resumes progress
  useEffect(() => {
    try {
      const answeredIds = answered.map((r) => r.cardId);
      sessionStorage.setItem(storageKey + ":quiz-answered", JSON.stringify(answeredIds));
    } catch {}
  }, [answered, storageKey]);

  // Check if session is complete
  useEffect(() => {
    if (queue.length === 0 && penaltyBox.length === 0 && sessionAnswered.size > 0) {
      // Clear saved progress when session finishes
      try { sessionStorage.removeItem(storageKey + ":quiz-answered"); } catch {}
      const results = Array.from(sessionAnswered.values());
      onComplete(results);
    }
  }, [queue, penaltyBox, sessionAnswered, onComplete, storageKey]);

  if (!currentCard) return null;

  const progressPct = Math.round((answered.length / totalCards) * 100);

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-xl mx-auto">
      {/* Header */}
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-primary" />
          <span className="font-semibold text-foreground">Quiz</span>
          <Badge variant="secondary" className="text-xs">
            Card {answered.length + 1} of {totalCards}
          </Badge>
        </div>
        {penaltyBox.length > 0 && (
          <Badge variant="destructive" className="text-xs gap-1">
            <RotateCcw className="w-3 h-3" />
            {penaltyBox.length} to retry
          </Badge>
        )}
      </div>

      {/* Progress */}
      <Progress value={progressPct} className="w-full h-1.5" />

      {/* Card */}
      <div className={cn("w-full transition-all duration-300", showResult === "correct" && "scale-[1.02]", showResult === "incorrect" && "scale-[0.98]")}>
        <FlipCard
          front={currentCard.front}
          back={currentCard.back}
          hint={currentCard.hint}
          isFlipped={flipped}
          onFlip={() => !showResult && setFlipped((f) => !f)}
        />
      </div>

      {/* Result overlay */}
      {showResult && (
        <div className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-full font-semibold text-sm animate-in fade-in zoom-in-95",
          showResult === "correct" ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
        )}>
          {showResult === "correct" ? (
            <><CheckCircle2 className="w-4 h-4" /> Correct! +2 XP</>
          ) : (
            <><XCircle className="w-4 h-4" /> We'll come back to this</>
          )}
        </div>
      )}

      {/* Controls */}
      {!flipped && !showResult && (
        <Button className="w-full" variant="outline" onClick={() => setFlipped(true)}>
          Show Answer
        </Button>
      )}

      {flipped && !showResult && (
        <div className="flex gap-3 w-full">
          <Button
            className="flex-1 border-red-200 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20"
            variant="outline"
            onClick={() => handleAnswer(false)}
          >
            <XCircle className="w-4 h-4 mr-2" />
            Still Learning
          </Button>
          <Button
            className="flex-1 bg-green-600 hover:bg-green-700 text-white"
            onClick={() => handleAnswer(true)}
          >
            <CheckCircle2 className="w-4 h-4 mr-2" />
            Got It
          </Button>
        </div>
      )}

      <p className="text-sm text-muted-foreground text-center">
        {penaltyBox.length > 0
          ? `${penaltyBox.length} card${penaltyBox.length !== 1 ? "s" : ""} will be shown again — keep going!`
          : `${totalRemaining} card${totalRemaining !== 1 ? "s" : ""} remaining`}
      </p>
    </div>
  );
}

// ─── Complete Phase ───────────────────────────────────────────────────────────
function CompletePhase({
  results,
  totalCards,
  onRestart,
  onExit,
}: {
  results: CardResult[];
  totalCards: number;
  onRestart: () => void;
  onExit: () => void;
}) {
  const correct = results.filter((r) => r.correct).length;
  const pct = Math.round((correct / totalCards) * 100);
  const multiAttempt = results.filter((r) => r.attempts > 1).length;

  useEffect(() => {
    if (pct >= 80) {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.5 } });
    }
  }, [pct]);

  return (
    <div className="flex flex-col items-center gap-8 w-full max-w-xl mx-auto text-center">
      <div className="flex flex-col items-center gap-3">
        <div className={cn(
          "w-20 h-20 rounded-full flex items-center justify-center text-4xl",
          pct >= 80 ? "bg-green-100 dark:bg-green-900/30" : "bg-amber-100 dark:bg-amber-900/30"
        )}>
          {pct >= 80 ? "🎉" : "💪"}
        </div>
        <h2 className="text-3xl font-display font-800 tracking-tight text-foreground">
          {pct >= 80 ? "Session Complete!" : "Keep Practicing!"}
        </h2>
        <p className="text-muted-foreground">
          {pct >= 80
            ? "Great work — your cards have been scheduled for optimal review."
            : "You're making progress. The algorithm will focus on your weak spots."}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
        <div className="medola-card bg-card border border-border rounded-xl p-6">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">{correct}</div>
          <div className="text-sm text-muted-foreground mt-1">Mastered</div>
        </div>
        <div className="medola-card bg-card border border-border rounded-xl p-6">
          <div className="text-3xl font-display font-800 tracking-tight text-foreground">{pct}%</div>
          <div className="text-sm text-muted-foreground mt-1">Score</div>
        </div>
        <div className="medola-card bg-card border border-border rounded-xl p-6">
          <div className="text-2xl font-bold text-amber-500">{multiAttempt}</div>
          <div className="text-sm text-muted-foreground mt-1">Retried</div>
        </div>
      </div>

      {/* SM-2 info */}
      <div className="bg-primary/5 border border-primary/20 rounded-xl medola-card p-6 w-full text-left">
        <div className="flex items-center gap-2 mb-2">
          <Zap className="w-4 h-4 text-primary" />
          <span className="text-base font-semibold text-foreground">Adaptive Scheduling Active</span>
        </div>
        <p className="text-sm text-muted-foreground">
          Cards you knew well are scheduled further out. Cards you struggled with will appear sooner.
          This is the SM-2 spaced repetition algorithm working for you.
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3 w-full">
        <Button variant="outline" className="flex-1" onClick={onExit}>
          <ChevronLeft className="w-4 h-4 mr-2" />
          Back to Topic
        </Button>
        <Button className="flex-1" onClick={onRestart}>
          <RotateCcw className="w-4 h-4 mr-2" />
          Study Again
        </Button>
      </div>
    </div>
  );
}

// ─── Main StudyModePage ───────────────────────────────────────────────────────
export default function StudyModePage() {
  usePageTitle("Study Mode");
  const params = useParams<{ topicId: string; examSlug: string; subjectSlug: string }>();
  const topicId = parseInt(params.topicId ?? "0");
  const [, navigate] = useLocation();

  const [phase, setPhase] = useState<SessionPhase>("loading");
  const [introCards, setIntroCards] = useState<StudyCard[]>([]);
  const [quizCards, setQuizCards] = useState<StudyCard[]>([]);
  const [sessionResults, setSessionResults] = useState<CardResult[]>([]);
  const [sessionKey, setSessionKey] = useState(0); // increment to restart

  const { data: cards, isLoading, refetch } = trpc.studyMode.getCards.useQuery(
    { topicId },
    { enabled: !!topicId }
  );

  // Topic name derived from URL params or fallback
  const topicName = `Topic ${topicId}`;

  const answerCard = trpc.studyMode.answerCard.useMutation();
  const utils = trpc.useUtils();

  // When cards load, split into NEW (need intro) and REVIEW/LEARNING (go straight to quiz)
  useEffect(() => {
    if (!cards || cards.length === 0) return;

    const needIntro = cards.filter(
      (c) => !c.srsRecord || c.srsRecord.cardStatus === "NEW"
    ) as StudyCard[];
    const skipIntro = cards.filter(
      (c) => c.srsRecord && c.srsRecord.cardStatus !== "NEW"
    ) as StudyCard[];

    if (needIntro.length > 0) {
      setIntroCards(needIntro);
      setQuizCards(cards as StudyCard[]);
      setPhase("intro");
    } else {
      setQuizCards(cards as StudyCard[]);
      setPhase("quiz");
    }
  }, [cards, sessionKey]);

  async function handleQuizComplete(results: CardResult[]) {
    setSessionResults(results);
    setPhase("complete");
    playDeckComplete();

    // Apply SM-2 updates for all cards
    await Promise.all(
      Array.from(results).map((r) =>
        answerCard.mutateAsync({ flashcardId: r.cardId, correct: r.correct })
      )
    );

    // Invalidate gamification stats
    utils.gamification.stats.invalidate();
    utils.srs.dueCount.invalidate();
  }

  function handleRestart() {
    setSessionKey((k) => k + 1);
    setPhase("loading");
    refetch();
  }

  function handleExit() {
    navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${topicId}`);
  }

  const backPath = `/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${topicId}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur border-b border-border px-4 py-3 flex items-center justify-between">
        <button
          onClick={handleExit}
          className="flex items-center gap-2 text-base text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          {topicName}
        </button>
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500" />
          <span className="text-base font-semibold text-foreground">Study Mode</span>
        </div>
        <div className="w-20" />
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 py-8">
        {(isLoading || phase === "loading") && (
          <div className="flex flex-col items-center gap-4 py-20">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground">Loading your study session…</p>
          </div>
        )}

        {phase === "intro" && introCards.length > 0 && (
          <IntroPhase
            cards={introCards}
            onDone={() => setPhase("quiz")}
            storageKey={`study-session-${topicId}`}
          />
        )}

        {phase === "quiz" && quizCards.length > 0 && (
          <QuizPhase
            key={sessionKey}
            cards={quizCards}
            onComplete={handleQuizComplete}
            storageKey={`study-session-${topicId}`}
          />
        )}

        {phase === "complete" && (
          <CompletePhase
            results={sessionResults}
            totalCards={quizCards.length}
            onRestart={handleRestart}
            onExit={handleExit}
          />
        )}

        {!isLoading && phase !== "loading" && cards?.length === 0 && (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <Trophy className="w-12 h-12 text-amber-500" />
            <h2 className="text-2xl font-display font-700 tracking-tight text-foreground">All Caught Up!</h2>
            <p className="text-muted-foreground max-w-sm">
              No cards are due for review right now. Come back later or use Flashcard mode to browse all cards.
            </p>
            <Button onClick={handleExit}>
              <ChevronLeft className="w-4 h-4 mr-2" />
              Back to Topic
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

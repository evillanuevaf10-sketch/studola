import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trophy,
  Zap,
  ChevronLeft,
  BookOpen,
  Brain,
  Flame,
  Star,
  ArrowRight,
  Eye,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Card = {
  id: number;
  front: string;
  back: string;
  frontImageUrl: string | null;
  backImageUrl: string | null;
  isNew: boolean;
  srsStatus: string;
};

type SessionPhase = "loading" | "intro" | "quiz" | "complete";
type QuizMode = "show_answer" | "multiple_choice" | "typed";

interface SessionCard extends Card {
  sessionStatus: "unseen" | "learning" | "mastered";
  missCount: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateMultipleChoiceOptions(correct: string, allCards: Card[]): string[] {
  const distractors = shuffleArray(allCards.filter((c) => c.back !== correct))
    .slice(0, 3)
    .map((c) => c.back);
  return shuffleArray([correct, ...distractors]);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function IntroScreen({
  cards,
  deckName,
  onStart,
  onBack,
}: {
  cards: SessionCard[];
  deckName: string;
  onStart: () => void;
  onBack: () => void;
}) {
  const newCards = cards.filter((c) => c.isNew);
  const reviewCards = cards.filter((c) => !c.isNew);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border/40">
        <button onClick={onBack} className="text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-sm text-muted-foreground truncate">{deckName}</span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-lg mx-auto w-full">
        {/* Icon */}
        <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-8">
          <Brain className="w-10 h-10 text-primary" />
        </div>

        <h1 className="text-3xl font-black text-foreground mb-2 text-center">Learn Mode</h1>
        <p className="text-muted-foreground text-center mb-10 leading-relaxed">
          Cards are introduced one by one. Answer correctly to master them — miss one and it comes back until you get it right.
        </p>

        {/* Session breakdown */}
        <div className="w-full grid grid-cols-2 gap-3 mb-10">
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-3xl font-black text-primary mb-1">{newCards.length}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">New Cards</div>
          </div>
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-3xl font-black text-amber-400 mb-1">{reviewCards.length}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Review Cards</div>
          </div>
        </div>

        {/* How it works */}
        <div className="w-full space-y-3 mb-10">
          {[
            { icon: Eye, label: "See the front", desc: "Read the question or term" },
            { icon: Brain, label: "Recall the answer", desc: "Think before you flip" },
            { icon: CheckCircle2, label: "Mark correct or incorrect", desc: "Honest self-assessment builds retention" },
          ].map(({ icon: Icon, label, desc }) => (
            <div key={label} className="flex items-center gap-4 glass-card rounded-xl px-4 py-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">{label}</div>
                <div className="text-xs text-muted-foreground">{desc}</div>
              </div>
            </div>
          ))}
        </div>

        <Button
          onClick={onStart}
          className="w-full h-14 text-base font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25"
        >
          Start Session
          <ArrowRight className="w-5 h-5 ml-2" />
        </Button>
      </div>
    </div>
  );
}

function QuizCard({
  card,
  allCards,
  onAnswer,
  sessionProgress,
  penaltyCount,
}: {
  card: SessionCard;
  allCards: Card[];
  onAnswer: (correct: boolean) => void;
  sessionProgress: { mastered: number; total: number };
  penaltyCount: number;
}) {
  const [flipped, setFlipped] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [showResult, setShowResult] = useState<"correct" | "incorrect" | null>(null);
  const [quizMode] = useState<QuizMode>(() => {
    // Decide quiz mode based on card status and back length
    if (card.isNew) return "show_answer"; // New cards: always show answer first
    if (card.back.length > 120) return "show_answer"; // Long answers: show answer
    if (allCards.length >= 4) return Math.random() > 0.4 ? "multiple_choice" : "typed";
    return "show_answer";
  });

  const mcOptions = useMemo(
    () => (quizMode === "multiple_choice" ? generateMultipleChoiceOptions(card.back, allCards) : []),
    [card.id, quizMode]
  );

  // Reset state when card changes
  useEffect(() => {
    setFlipped(false);
    setSelectedOption(null);
    setTypedAnswer("");
    setShowResult(null);
  }, [card.id]);

  const handleFlip = () => setFlipped(true);

  const handleShowAnswerResult = (correct: boolean) => {
    setShowResult(correct ? "correct" : "incorrect");
    setTimeout(() => onAnswer(correct), 600);
  };

  const handleMCSelect = (option: string) => {
    if (showResult) return;
    const correct = option === card.back;
    setSelectedOption(option);
    setShowResult(correct ? "correct" : "incorrect");
    setTimeout(() => onAnswer(correct), 800);
  };

  const handleTypedSubmit = () => {
    if (!typedAnswer.trim()) return;
    const normalize = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9\s]/g, "");
    const correct = normalize(typedAnswer) === normalize(card.back);
    setShowResult(correct ? "correct" : "incorrect");
    setTimeout(() => onAnswer(correct), 800);
  };

  const progressPct = (sessionProgress.mastered / sessionProgress.total) * 100;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Progress bar */}
      <div className="w-full h-1 bg-border/40">
        <div
          className="h-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border/40">
        <div className="flex items-center gap-2">
          <div className="text-sm font-semibold text-foreground">
            {sessionProgress.mastered}/{sessionProgress.total}
          </div>
          <div className="text-xs text-muted-foreground">mastered</div>
        </div>
        {penaltyCount > 0 && (
          <div className="flex items-center gap-1.5 text-amber-400">
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="text-xs font-medium">{penaltyCount} to retry</span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          {card.isNew && (
            <Badge className="bg-primary/15 text-primary border-primary/20 text-xs">New</Badge>
          )}
          {card.srsStatus === "LEARNING" && (
            <Badge className="bg-amber-400/15 text-amber-400 border-amber-400/20 text-xs">Learning</Badge>
          )}
        </div>
      </div>

      {/* Card area */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 max-w-2xl mx-auto w-full">
        {/* Front */}
        <div className="w-full glass-card rounded-2xl p-8 mb-6 min-h-[160px] flex flex-col items-center justify-center text-center">
          <div className="text-xs text-muted-foreground uppercase tracking-wider mb-4 font-medium">Term</div>
          {card.frontImageUrl && (
            <img src={card.frontImageUrl} alt="" className="max-h-40 rounded-lg mb-4 object-contain" />
          )}
          <p className="text-xl font-semibold text-foreground leading-relaxed">{card.front}</p>
        </div>

        {/* Answer area */}
        {quizMode === "show_answer" && !flipped && (
          <Button
            onClick={handleFlip}
            variant="outline"
            className="w-full h-12 text-base font-medium rounded-xl border-border/60 hover:border-primary/40 hover:bg-primary/5 transition-all"
          >
            <Eye className="w-4 h-4 mr-2" />
            Show Answer
          </Button>
        )}

        {quizMode === "show_answer" && flipped && (
          <div className="w-full space-y-4">
            <div className="w-full glass-card rounded-2xl p-6 text-center">
              <div className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-medium">Answer</div>
              {card.backImageUrl && (
                <img src={card.backImageUrl} alt="" className="max-h-40 rounded-lg mb-4 object-contain mx-auto" />
              )}
              <p className="text-lg font-medium text-foreground leading-relaxed">{card.back}</p>
            </div>
            {!showResult && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleShowAnswerResult(false)}
                  className="h-14 rounded-xl border-2 border-red-500/30 bg-red-500/5 hover:bg-red-500/10 hover:border-red-500/50 text-red-400 font-semibold text-sm transition-all flex items-center justify-center gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  Still Learning
                </button>
                <button
                  onClick={() => handleShowAnswerResult(true)}
                  className="h-14 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 hover:border-emerald-500/50 text-emerald-400 font-semibold text-sm transition-all flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Got It
                </button>
              </div>
            )}
            {showResult && (
              <div
                className={`w-full h-14 rounded-xl flex items-center justify-center gap-2 font-bold text-base transition-all ${
                  showResult === "correct"
                    ? "bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-400"
                    : "bg-red-500/15 border-2 border-red-500/40 text-red-400"
                }`}
              >
                {showResult === "correct" ? (
                  <>
                    <CheckCircle2 className="w-5 h-5" /> Correct!
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5" /> Keep studying
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {quizMode === "multiple_choice" && (
          <div className="w-full space-y-3">
            <div className="text-xs text-muted-foreground text-center mb-2 uppercase tracking-wider font-medium">
              Choose the correct answer
            </div>
            {mcOptions.map((option) => {
              const isSelected = selectedOption === option;
              const isCorrect = option === card.back;
              let btnClass =
                "w-full text-left px-5 py-4 rounded-xl border-2 font-medium text-sm transition-all ";
              if (!showResult) {
                btnClass += "border-border/40 bg-card/50 hover:border-primary/40 hover:bg-primary/5 text-foreground";
              } else if (isCorrect) {
                btnClass += "border-emerald-500/50 bg-emerald-500/10 text-emerald-400";
              } else if (isSelected && !isCorrect) {
                btnClass += "border-red-500/50 bg-red-500/10 text-red-400";
              } else {
                btnClass += "border-border/20 bg-card/20 text-muted-foreground";
              }
              return (
                <button key={option} onClick={() => handleMCSelect(option)} className={btnClass}>
                  <div className="flex items-center gap-3">
                    {showResult && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />}
                    {showResult && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                    <span>{option}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {quizMode === "typed" && (
          <div className="w-full space-y-3">
            <div className="text-xs text-muted-foreground text-center mb-2 uppercase tracking-wider font-medium">
              Type the answer
            </div>
            <input
              type="text"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleTypedSubmit()}
              placeholder="Type your answer..."
              disabled={!!showResult}
              className="w-full h-14 px-5 rounded-xl border-2 border-border/40 bg-card/50 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:bg-primary/5 transition-all text-base"
              autoFocus
            />
            {!showResult && (
              <Button
                onClick={handleTypedSubmit}
                disabled={!typedAnswer.trim()}
                className="w-full h-12 rounded-xl font-semibold"
              >
                Submit Answer
              </Button>
            )}
            {showResult && (
              <div className="space-y-2">
                <div
                  className={`w-full h-12 rounded-xl flex items-center justify-center gap-2 font-bold text-sm ${
                    showResult === "correct"
                      ? "bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-400"
                      : "bg-red-500/15 border-2 border-red-500/40 text-red-400"
                  }`}
                >
                  {showResult === "correct" ? (
                    <><CheckCircle2 className="w-4 h-4" /> Correct!</>
                  ) : (
                    <><XCircle className="w-4 h-4" /> Incorrect</>
                  )}
                </div>
                {showResult === "incorrect" && (
                  <div className="glass-card rounded-xl px-4 py-3 text-sm text-muted-foreground">
                    Correct answer: <span className="text-foreground font-medium">{card.back}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function CompleteScreen({
  masteredCount,
  totalCards,
  missedCount,
  bonusXp,
  deckName,
  onRestart,
  onBack,
}: {
  masteredCount: number;
  totalCards: number;
  missedCount: number;
  bonusXp: number;
  deckName: string;
  onRestart: () => void;
  onBack: () => void;
}) {
  const pct = Math.round((masteredCount / totalCards) * 100);
  const isAllMastered = masteredCount === totalCards;

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 py-12">
      <div className="max-w-md w-full text-center">
        {/* Trophy */}
        <div
          className={`w-24 h-24 rounded-2xl flex items-center justify-center mx-auto mb-8 ${
            isAllMastered
              ? "bg-amber-400/15 border border-amber-400/30"
              : "bg-primary/10 border border-primary/20"
          }`}
        >
          {isAllMastered ? (
            <Trophy className="w-12 h-12 text-amber-400" />
          ) : (
            <Star className="w-12 h-12 text-primary" />
          )}
        </div>

        <h1 className="text-3xl font-black text-foreground mb-2">
          {isAllMastered ? "Session Complete!" : "Round Complete!"}
        </h1>
        <p className="text-muted-foreground mb-10">
          {isAllMastered
            ? "You mastered every card in this session. Great work!"
            : `You mastered ${masteredCount} of ${totalCards} cards. Keep going!`}
        </p>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-2xl font-black text-emerald-400 mb-1">{masteredCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Mastered</div>
          </div>
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-2xl font-black text-red-400 mb-1">{missedCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Missed</div>
          </div>
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-2xl font-black text-amber-400 mb-1">{pct}%</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Score</div>
          </div>
        </div>

        {/* XP reward */}
        {bonusXp > 0 && (
          <div className="flex items-center justify-center gap-2 glass-card rounded-xl px-5 py-3 mb-8">
            <Zap className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-semibold text-foreground">+{bonusXp} XP earned</span>
          </div>
        )}

        {/* Mastery progress bar */}
        <div className="glass-card rounded-xl p-4 mb-8">
          <div className="flex justify-between text-xs text-muted-foreground mb-2">
            <span>Session Mastery</span>
            <span>{pct}%</span>
          </div>
          <div className="h-2 bg-border/40 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-1000 ease-out"
              style={{
                width: `${pct}%`,
                background: pct === 100 ? "#f59e0b" : "oklch(0.7 0.2 195)",
              }}
            />
          </div>
        </div>

        <div className="space-y-3">
          {!isAllMastered && (
            <Button
              onClick={onRestart}
              className="w-full h-12 font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Study Missed Cards
            </Button>
          )}
          <Button
            onClick={onBack}
            variant="outline"
            className="w-full h-12 font-medium rounded-xl border-border/60"
          >
            Back to Deck
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function LearnModePage() {
  const { deckId } = useParams<{ deckId: string }>();
  const [, navigate] = useLocation();
  const numericDeckId = Number(deckId);

  const [phase, setPhase] = useState<SessionPhase>("loading");
  const [sessionCards, setSessionCards] = useState<SessionCard[]>([]);
  const [queue, setQueue] = useState<SessionCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [masteredIds, setMasteredIds] = useState<number[]>([]);
  const [missedCount, setMissedCount] = useState(0);
  const [bonusXp, setBonusXp] = useState(0);
  const [deckName, setDeckName] = useState("Deck");

  const startSession = trpc.learnMode.startSession.useMutation();
  const answerCard = trpc.learnMode.answerCard.useMutation();
  const completeSession = trpc.learnMode.completeSession.useMutation();

  // Load session on mount
  useEffect(() => {
    if (!numericDeckId) return;
    startSession.mutate(
      { deckId: numericDeckId, batchSize: 10 },
      {
        onSuccess: (data) => {
          const cards: SessionCard[] = data.cards.map((c) => ({
            ...c,
            sessionStatus: "unseen" as const,
            missCount: 0,
          }));
          setSessionCards(cards);
          setQueue([...cards]);
          setPhase("intro");
        },
        onError: () => setPhase("loading"),
      }
    );
  }, [numericDeckId]);

  // Fetch deck name
  const deckQuery = trpc.customDecks.list.useQuery(undefined, { enabled: !!numericDeckId });
  useEffect(() => {
    if (deckQuery.data) {
      const deck = deckQuery.data.find((d: { id: number; title: string }) => d.id === numericDeckId);
      if (deck) setDeckName(deck.title);
    }
  }, [deckQuery.data, numericDeckId]);

  const currentCard = queue[currentIndex];

  const handleAnswer = useCallback(
    (correct: boolean) => {
      if (!currentCard) return;

      // Fire SM-2 update
      answerCard.mutate({ customDeckCardId: currentCard.id, correct });

      if (correct) {
        // Mark as mastered in session
        setMasteredIds((prev) => [...prev, currentCard.id]);
        setSessionCards((prev) =>
          prev.map((c) => (c.id === currentCard.id ? { ...c, sessionStatus: "mastered" } : c))
        );
        // Remove from queue, advance
        setQueue((prev) => {
          const next = prev.filter((_, i) => i !== currentIndex);
          return next;
        });
        // Don't advance index (next card shifts into current position)
      } else {
        setMissedCount((prev) => prev + 1);
        // Mark as learning, move to end of queue (penalty)
        setSessionCards((prev) =>
          prev.map((c) => (c.id === currentCard.id ? { ...c, sessionStatus: "learning", missCount: c.missCount + 1 } : c))
        );
        setQueue((prev) => {
          const card = prev[currentIndex];
          const without = prev.filter((_, i) => i !== currentIndex);
          // Insert at a random position in the back half to avoid immediate repeat
          const insertAt = Math.max(currentIndex, Math.floor(without.length * 0.6));
          const next = [...without.slice(0, insertAt), card, ...without.slice(insertAt)];
          return next;
        });
        // Don't advance — next card shifts in
      }
    },
    [currentCard, currentIndex, answerCard]
  );

  // Check if session is complete
  useEffect(() => {
    if (phase !== "quiz") return;
    if (queue.length === 0) {
      // All cards mastered
      completeSession.mutate(
        { deckId: numericDeckId, masteredCardIds: masteredIds, totalCards: sessionCards.length },
        { onSuccess: (data) => setBonusXp(data.bonusXp) }
      );
      setPhase("complete");
    }
  }, [queue, phase]);

  const handleRestart = () => {
    // Restart with only missed cards
    const missed = sessionCards.filter((c) => c.sessionStatus !== "mastered");
    if (missed.length === 0) return;
    setQueue([...missed]);
    setCurrentIndex(0);
    setMasteredIds([]);
    setMissedCount(0);
    setPhase("quiz");
  };

  if (phase === "loading" || startSession.isPending) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto animate-pulse">
            <Brain className="w-8 h-8 text-primary" />
          </div>
          <p className="text-muted-foreground text-sm">Preparing your session...</p>
        </div>
      </div>
    );
  }

  if (sessionCards.length === 0 && (phase === "intro" || phase === "quiz" || phase === "complete")) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-2xl font-black text-foreground mb-2">All Caught Up!</h2>
          <p className="text-muted-foreground mb-8">
            No cards are due for review right now. Come back later or add more cards to your deck.
          </p>
          <Button onClick={() => navigate(`/my-decks`)} className="w-full h-12 rounded-xl font-semibold">
            Back to Decks
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <IntroScreen
        cards={sessionCards}
        deckName={deckName}
        onStart={() => setPhase("quiz")}
        onBack={() => navigate(`/my-decks`)}
      />
    );
  }

  if (phase === "complete") {
    return (
      <CompleteScreen
        masteredCount={masteredIds.length}
        totalCards={sessionCards.length}
        missedCount={missedCount}
        bonusXp={bonusXp}
        deckName={deckName}
        onRestart={handleRestart}
        onBack={() => navigate(`/my-decks`)}
      />
    );
  }

  if (!currentCard) return null;

  return (
    <QuizCard
      card={currentCard}
      allCards={sessionCards}
      onAnswer={handleAnswer}
      sessionProgress={{ mastered: masteredIds.length, total: sessionCards.length }}
      penaltyCount={queue.length - 1}
    />
  );
}

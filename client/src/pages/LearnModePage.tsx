import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";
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
  Timer,
  Bolt,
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
  onStart: (timedSeconds: number | null) => void;
  onBack: () => void;
}) {
  const newCards = cards.filter((c) => c.isNew);
  const reviewCards = cards.filter((c) => !c.isNew);
  const [timedMode, setTimedMode] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(20);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border/40">
        <button onClick={onBack} className="text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-base text-muted-foreground truncate">{deckName}</span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-lg mx-auto w-full">
        {/* Icon */}
        <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-8">
          <Brain className="w-10 h-10 text-primary" />
        </div>

        <h1 className="text-3xl font-display font-black tracking-tight text-foreground mb-2 text-center">Learn Mode</h1>
        <p className="text-muted-foreground text-center mb-10 leading-relaxed">
          Cards are introduced one by one. Answer correctly to master them — miss one and it comes back until you get it right.
        </p>

        {/* Session breakdown */}
        <div className="w-full grid grid-cols-2 gap-3 mb-6">
          <div className="glass-card rounded-xl p-6 text-center">
            <div className="text-3xl font-black text-primary mb-1">{newCards.length}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">New Cards</div>
          </div>
          <div className="glass-card rounded-xl p-6 text-center">
            <div className="text-3xl font-black text-amber-400 mb-1">{reviewCards.length}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Review Cards</div>
          </div>
        </div>

        {/* Timed Mode Toggle */}
        <div className="w-full glass-card rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center">
                <Timer className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <div className="text-base font-semibold text-foreground">Timed Mode</div>
                <div className="text-sm text-muted-foreground">Earn bonus XP for fast answers</div>
              </div>
            </div>
            <button
              onClick={() => setTimedMode(!timedMode)}
              className={`w-11 h-6 rounded-full transition-colors relative ${
                timedMode ? 'bg-amber-500' : 'bg-white/10'
              }`}
            >
              <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-card shadow transition-transform ${
                timedMode ? 'translate-x-5' : 'translate-x-0.5'
              }`} />
            </button>
          </div>
          {timedMode && (
            <div className="mt-4 pt-4 border-t border-white/8">
              <p className="text-sm text-muted-foreground mb-3">Seconds per card</p>
              <div className="flex gap-2">
                {[10, 15, 20, 30].map((s) => (
                  <button
                    key={s}
                    onClick={() => setTimerSeconds(s)}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors ${
                      timerSeconds === s
                        ? 'bg-amber-500 text-white'
                        : 'bg-white/5 text-muted-foreground hover:bg-white/10'
                    }`}
                  >
                    {s}s
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-amber-400/70 mt-2 text-center">
                +2 XP bonus for each card answered under pressure
              </p>
            </div>
          )}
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
                <div className="text-base font-semibold text-foreground">{label}</div>
                <div className="text-sm text-muted-foreground">{desc}</div>
              </div>
            </div>
          ))}
        </div>

        <Button
          onClick={() => onStart(timedMode ? timerSeconds : null)}
          className="w-full h-14 text-base font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25"
        >
          {timedMode ? <><Timer className="w-5 h-5 mr-2" /> Start Timed Session</> : <>Start Session <ArrowRight className="w-5 h-5 ml-2" /></>}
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
  timerSeconds,
  onPressureBonus,
}: {
  card: SessionCard;
  allCards: Card[];
  onAnswer: (correct: boolean) => void;
  sessionProgress: { mastered: number; total: number; queueLength: number };
  penaltyCount: number;
  timerSeconds: number | null;
  onPressureBonus: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [showResult, setShowResult] = useState<"correct" | "incorrect" | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(timerSeconds);
  const [answeredUnderPressure, setAnsweredUnderPressure] = useState(false);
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
    setTimeLeft(timerSeconds);
    setAnsweredUnderPressure(false);
  }, [card.id]);

  // Countdown timer
  useEffect(() => {
    if (timerSeconds === null || timeLeft === null || showResult !== null) return;
    if (timeLeft <= 0) {
      // Time's up — auto-mark incorrect
      setShowResult("incorrect");
      setTimeout(() => onAnswer(false), 800);
      return;
    }
    const t = setTimeout(() => setTimeLeft((prev) => (prev !== null ? prev - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, timerSeconds, showResult]);

  const handleFlip = () => setFlipped(true);

  const handleShowAnswerResult = (correct: boolean) => {
    if (timerSeconds !== null && timeLeft !== null && timeLeft > 0 && correct) {
      setAnsweredUnderPressure(true);
      onPressureBonus();
    }
    setShowResult(correct ? "correct" : "incorrect");
    setTimeout(() => onAnswer(correct), 600);
  };

  const handleMCSelect = (option: string) => {
    if (showResult) return;
    const correct = option === card.back;
    if (timerSeconds !== null && timeLeft !== null && timeLeft > 0 && correct) {
      setAnsweredUnderPressure(true);
      onPressureBonus();
    }
    setSelectedOption(option);
    setShowResult(correct ? "correct" : "incorrect");
    setTimeout(() => onAnswer(correct), 800);
  };

  const handleTypedSubmit = () => {
    if (!typedAnswer.trim()) return;
    // Fuzzy matching: normalize both strings, then check exact OR Levenshtein distance ≤ 2
    const normalize = (s: string) =>
      s.toLowerCase().trim()
        .replace(/[^a-z0-9\s]/g, "")  // strip punctuation
        .replace(/\s+/g, " ");          // collapse whitespace
    const a = normalize(typedAnswer);
    const b = normalize(card.back);
    // Levenshtein distance for short answers (≤ 60 chars)
    function levenshtein(s1: string, s2: string): number {
      const m = s1.length, n = s2.length;
      const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
        Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
      );
      for (let i = 1; i <= m; i++)
        for (let j = 1; j <= n; j++)
          dp[i][j] = s1[i-1] === s2[j-1]
            ? dp[i-1][j-1]
            : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
      return dp[m][n];
    }
    const maxLen = Math.max(a.length, b.length);
    // Allow 1 typo for answers ≤ 10 chars, 2 typos for longer answers
    const tolerance = maxLen <= 10 ? 1 : 2;
    const correct = a === b || (maxLen <= 60 && levenshtein(a, b) <= tolerance);
    if (timerSeconds !== null && timeLeft !== null && timeLeft > 0 && correct) {
      setAnsweredUnderPressure(true);
      onPressureBonus();
    }
    setShowResult(correct ? "correct" : "incorrect");
    setTimeout(() => onAnswer(correct), 800);
  };

  const progressPct = (sessionProgress.mastered / sessionProgress.total) * 100;
  const timerPct = timerSeconds !== null && timeLeft !== null ? (timeLeft / timerSeconds) * 100 : null;
  const timerUrgent = timeLeft !== null && timeLeft <= 5;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Progress bar */}
      <div className="w-full h-1 bg-border/40">
        <div
          className="h-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Progress bar */}
      <div className="w-full h-1 bg-border/30">
        <div
          className="h-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${Math.round((sessionProgress.mastered / sessionProgress.total) * 100)}%` }}
        />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border/40">
        <div className="flex items-center gap-2">
          <div className="text-sm font-semibold text-foreground">
            Card {sessionProgress.total - sessionProgress.queueLength + 1} of {sessionProgress.total}
          </div>
          <div className="text-xs text-muted-foreground hidden sm:block">· {sessionProgress.mastered} mastered</div>
        </div>
        {/* Timer */}
        {timerPct !== null && timeLeft !== null && (
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-colors ${
            timerUrgent
              ? 'bg-red-500/15 border-red-500/30 text-red-400'
              : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
          }`}>
            <Timer className="w-3.5 h-3.5" />
            <span className={`text-sm font-black tabular-nums ${
              timerUrgent ? 'animate-pulse' : ''
            }`}>{timeLeft}s</span>
            <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ${
                  timerUrgent ? 'bg-red-400' : 'bg-amber-400'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </div>
        )}
        {penaltyCount > 0 && (
          <div className="flex items-center gap-1.5 text-amber-400">
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="text-xs font-medium">{penaltyCount} to retry</span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          {answeredUnderPressure && (
            <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/20 text-xs animate-bounce">
              +2 XP
            </Badge>
          )}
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
                "w-full text-left px-5 py-4 rounded-xl medola-card border-2 font-medium text-sm transition-all ";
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
              className="medola-card w-full h-14 px-5 rounded-xl border-2 border-border/40 bg-card/50 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:bg-primary/5 transition-all text-base"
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
                  <div className="glass-card rounded-xl px-4 py-3 text-base text-muted-foreground">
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

function ConfettiBurst() {
  // 24 confetti particles with random positions, colors, and animation delays
  const particles = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    left: `${Math.random() * 100}%`,
    color: ["#a78bfa", "#f59e0b", "#a78bfa", "#34d399", "#fb923c", "#60a5fa"][i % 6],
    delay: `${Math.random() * 0.6}s`,
    size: Math.random() > 0.5 ? 8 : 6,
    duration: `${0.8 + Math.random() * 0.6}s`,
  }));
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute top-0 rounded-sm"
          style={{
            left: p.left,
            width: p.size,
            height: p.size * 1.5,
            backgroundColor: p.color,
            animationName: "confettiFall",
            animationDuration: p.duration,
            animationDelay: p.delay,
            animationFillMode: "forwards",
            animationTimingFunction: "ease-in",
          }}
        />
      ))}
      <style>{`
        @keyframes confettiFall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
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
  const [showConfetti, setShowConfetti] = useState(false);
  const [xpVisible, setXpVisible] = useState(false);

  // Trigger confetti + XP animation on mount
  useEffect(() => {
    if (isAllMastered) {
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3500);
    }
    setTimeout(() => setXpVisible(true), 400);
  }, [isAllMastered]);

  // XP breakdown
  const perCardXp = masteredCount * 2;
  const totalXp = bonusXp + perCardXp;

  return (
    <div className="relative min-h-screen bg-background flex flex-col items-center justify-center px-6 py-12 overflow-hidden">
      {showConfetti && <ConfettiBurst />}

      <div className="max-w-md w-full text-center">
        {/* Hero icon */}
        <div
          className={`relative w-28 h-28 rounded-3xl flex items-center justify-center mx-auto mb-6 ${
            isAllMastered
              ? "bg-amber-400/15 border-2 border-amber-400/40"
              : "bg-primary/10 border-2 border-primary/30"
          }`}
          style={isAllMastered ? { boxShadow: "0 0 40px rgba(212,168,83,0.35)" } : {}}
        >
          {isAllMastered ? (
            <Trophy className="w-14 h-14 text-amber-400" />
          ) : (
            <Star className="w-14 h-14 text-primary" />
          )}
          {/* Streak flame badge */}
          {isAllMastered && (
            <div className="absolute -top-3 -right-3 w-9 h-9 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center">
              <Flame className="w-5 h-5 text-orange-400" />
            </div>
          )}
        </div>

        <h1
          className="text-4xl font-display font-black tracking-tight mb-2"
          style={{
            background: isAllMastered
              ? "linear-gradient(135deg, #f59e0b 0%, #fb923c 100%)"
              : "linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {isAllMastered ? "Session Complete!" : "Round Complete!"}
        </h1>
        <p className="text-muted-foreground text-base mb-8">
          {isAllMastered
            ? `You mastered all ${totalCards} cards in ${deckName}. Keep the streak alive!`
            : `You mastered ${masteredCount} of ${totalCards} cards. Finish the rest!`}
        </p>

        {/* Stats row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <div className="glass-card rounded-2xl p-6 text-center">
            <div className="text-3xl font-black text-emerald-400 mb-1">{masteredCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Mastered</div>
          </div>
          <div className="glass-card rounded-2xl p-6 text-center">
            <div className="text-3xl font-black text-red-400 mb-1">{missedCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Missed</div>
          </div>
          <div className="glass-card rounded-2xl p-6 text-center">
            <div
              className={cn("text-3xl font-black mb-1", pct === 100 ? "text-amber-500" : pct >= 70 ? "text-emerald-400" : "text-orange-400")}
            >
              {pct}%
            </div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Score</div>
          </div>
        </div>

        {/* XP breakdown card */}
        <div
          className="glass-card rounded-2xl p-5 mb-6 text-left transition-all duration-700"
          style={{
            opacity: xpVisible ? 1 : 0,
            transform: xpVisible ? "translateY(0)" : "translateY(12px)",
          }}
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-amber-400/15 border border-amber-400/30 flex items-center justify-center">
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <span className="text-base font-bold text-foreground">XP Earned This Session</span>
          </div>
          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-base text-muted-foreground">{masteredCount} cards mastered</span>
              <span className="text-base font-semibold text-foreground">+{perCardXp} XP</span>
            </div>
            {bonusXp > 0 && (
              <div className="flex justify-between items-center">
                <span className="text-base text-muted-foreground">Session bonus</span>
                <span className="text-sm font-semibold text-amber-400">+{bonusXp} XP</span>
              </div>
            )}
            <div className="border-t border-border/40 pt-2.5 flex justify-between items-center">
              <span className="text-base font-bold text-foreground">Total</span>
              <span
                className="text-lg font-black text-primary"

              >
                +{totalXp} XP
              </span>
            </div>
          </div>
        </div>

        {/* Mastery progress bar */}
        <div className="glass-card rounded-2xl p-6 mb-8">
          <div className="flex justify-between text-sm text-muted-foreground mb-2">
            <span>Session Mastery</span>
            <span className={cn("font-semibold", pct === 100 && "text-amber-500")}>{pct}%</span>
          </div>
          <div className="h-2.5 bg-border/40 rounded-full overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-1000 ease-out", pct === 100 ? "bg-gradient-to-r from-amber-500 to-orange-400 shadow-[0_0_8px_rgba(212,168,83,0.6)]" : "bg-primary")}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-3">
          {!isAllMastered && (
            <Button
              onClick={onRestart}
              className="w-full h-12 font-bold rounded-xl bg-primary text-primary-foreground"

            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Study {missedCount} Missed Card{missedCount !== 1 ? "s" : ""}
            </Button>
          )}
          {isAllMastered && (
            <Button
              onClick={onRestart}
              variant="outline"
              className="w-full h-12 font-medium rounded-xl border-border/60"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Study Again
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
  usePageTitle("Learn Mode");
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
  const [timerSeconds, setTimerSeconds] = useState<number | null>(null);
  const [pressureXp, setPressureXp] = useState(0);

  const startSession = trpc.learnMode.startSession.useMutation();
  const answerCard = trpc.learnMode.answerCard.useMutation();
  const completeSession = trpc.learnMode.completeSession.useMutation();

  const sessionStorageKey = `learn-session-${numericDeckId}`;

  // Load session on mount
  useEffect(() => {
    if (!numericDeckId) return;
    startSession.mutate(
      { deckId: numericDeckId },
      {
        onSuccess: (data) => {
          const cards: SessionCard[] = data.cards.map((c) => ({
            ...c,
            sessionStatus: "unseen" as const,
            missCount: 0,
          }));
          setSessionCards(cards);

          // Restore saved progress if available
          try {
            const saved = sessionStorage.getItem(sessionStorageKey);
            if (saved) {
              const { masteredIds: savedIds } = JSON.parse(saved) as { masteredIds: number[] };
              if (savedIds && savedIds.length > 0) {
                const remaining = cards.filter((c) => !savedIds.includes(c.id));
                if (remaining.length > 0) {
                  setMasteredIds(savedIds);
                  setQueue(remaining);
                  setPhase("quiz");
                  return;
                }
              }
            }
          } catch {}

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

  // Persist mastered card IDs so a page refresh resumes the session
  useEffect(() => {
    if (phase !== "quiz" || masteredIds.length === 0) return;
    try {
      sessionStorage.setItem(sessionStorageKey, JSON.stringify({ masteredIds }));
    } catch {}
  }, [masteredIds, phase, sessionStorageKey]);

  // Check if session is complete
  useEffect(() => {
    if (phase !== "quiz") return;
    if (queue.length === 0) {
      // Clear saved progress when session finishes
      try { sessionStorage.removeItem(sessionStorageKey); } catch {}
      // All cards mastered
      completeSession.mutate(
        { deckId: numericDeckId, masteredCardIds: masteredIds, totalCards: sessionCards.length },
        { onSuccess: (data) => setBonusXp(data.bonusXp) }
      );
      setPhase("complete");
    }
  }, [queue, phase]);

  const handleRestart = () => {
    // Clear saved progress so restart starts fresh
    try { sessionStorage.removeItem(sessionStorageKey); } catch {}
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
          <p className="text-muted-foreground text-base">Preparing your session...</p>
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
          <h2 className="text-2xl font-display font-black tracking-tight text-foreground mb-2">All Caught Up!</h2>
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
        onStart={(seconds) => { setTimerSeconds(seconds); setPhase("quiz"); }}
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
        bonusXp={bonusXp + pressureXp}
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
      sessionProgress={{ mastered: masteredIds.length, total: sessionCards.length, queueLength: queue.length }}
      penaltyCount={queue.length - 1}
      timerSeconds={timerSeconds}
      onPressureBonus={() => setPressureXp((p) => p + 2)}
    />
  );
}

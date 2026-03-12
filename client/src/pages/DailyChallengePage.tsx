import AppLayout from "@/components/AppLayout";
import { playQuizCorrect, playQuizWrong } from "@/lib/sounds";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState } from "react";
import {
  CalendarDays, X, CheckCircle, Flame, BookOpen, ChevronRight, Zap, Trophy, ThumbsUp, Dumbbell, Award, Eye, RotateCcw, Layers
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useAuth } from "@/_core/hooks/useAuth";

// ─── Class-track Flashcard Recall Mode ────────────────────────────────────────
function DeckRecallChallenge({ onComplete }: { onComplete: (score: number, xp: number) => void }) {
  const { data: cards, isLoading } = trpc.dailyChallenge.deckCards.useQuery();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
        <p className="text-base text-muted-foreground">Loading your cards…</p>
      </div>
    );
  }

  if (!cards || cards.length === 0) {
    return (
      <div className="text-center py-12">
        <Layers className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
        <h3 className="font-semibold text-foreground mb-2">No cards yet</h3>
        <p className="text-base text-muted-foreground mb-4">
          Add flashcards to your decks in the Review Builder to unlock Daily Challenge.
        </p>
        <Button variant="outline" onClick={() => window.location.href = "/ai-study-hub"}>
          Open Review Builder
        </Button>
      </div>
    );
  }

  const card = cards[currentIdx];
  const total = cards.length;

  const handleKnew = () => {
    playQuizCorrect();
    advance(true);
  };

  const handleDidntKnow = () => {
    playQuizWrong();
    advance(false);
  };

  const advance = (knew: boolean) => {
    const newResults = [...results, knew];
    if (currentIdx + 1 >= total) {
      const correct = newResults.filter(Boolean).length;
      const score = Math.round((correct / total) * 100);
      const xp = Math.round(50 + score * 1.5);
      onComplete(score, xp);
    } else {
      setResults(newResults);
      setCurrentIdx((i) => i + 1);
      setFlipped(false);
    }
  };

  return (
    <div>
      {/* Progress */}
      <div className="flex items-center justify-between mb-5">
        <span className="text-base font-semibold text-muted-foreground">
          Card {currentIdx + 1} / {total}
        </span>
        <div className="flex gap-1">
          {Array.from({ length: total }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "w-2 h-2 rounded-full transition-colors",
                i < currentIdx ? "bg-violet-500" : i === currentIdx ? "bg-violet-300" : "bg-slate-200"
              )}
            />
          ))}
        </div>
      </div>

      {/* Flashcard */}
      <div
        className={cn(
          "rounded-2xl border-2 p-6 min-h-[160px] flex flex-col items-center justify-center text-center cursor-pointer transition-all select-none mb-5",
          flipped
            ? "border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20"
            : "border-border bg-card hover:border-violet-200 dark:border-violet-700"
        )}
        onClick={() => !flipped && setFlipped(true)}
      >
        {!flipped ? (
          <>
            <p className="text-base font-semibold text-foreground leading-relaxed mb-3">{card.front}</p>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Eye className="w-3.5 h-3.5" />
              Tap to reveal answer
            </div>
          </>
        ) : (
          <>
            <p className="text-xs font-medium text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-2">Answer</p>
            <p className="text-base text-foreground leading-relaxed">{card.back}</p>
          </>
        )}
      </div>

      {/* Action buttons */}
      {flipped ? (
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            onClick={handleDidntKnow}
            className="border-red-200 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20"
          >
            <X className="w-4 h-4 mr-1.5" /> Didn't know
          </Button>
          <Button
            onClick={handleKnew}
            className="bg-violet-500 hover:bg-violet-600 text-white"
          >
            <CheckCircle className="w-4 h-4 mr-1.5" /> Got it!
          </Button>
        </div>
      ) : (
        <Button
          onClick={() => setFlipped(true)}
          className="w-full bg-violet-500 hover:bg-violet-600 text-white"
        >
          <Eye className="w-4 h-4 mr-1.5" /> Reveal Answer
        </Button>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DailyChallengePage() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const isClassTrack = ["premed_classes", "med_student_classes"].includes(user?.studyGoal ?? "");
  const examSlug = (user?.studyGoal === "step2_prep" || user?.studyGoal === "med_student_classes")
    ? "usmle-step-2-ck"
    : "mcat";

  const { data: challenge } = trpc.dailyChallenge.today.useQuery();
  const { data: questions } = trpc.dailyChallenge.questions.useQuery({ enabled: !isClassTrack } as any);
  const submitChallenge = trpc.dailyChallenge.submit.useMutation();

  const [step, setStep] = useState<"intro" | "quiz" | "result">("intro");
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [answers, setAnswers] = useState<{ questionId: number; selected: string; correct: boolean }[]>([]);
  const [result, setResult] = useState<{
    score: number; xpEarned: number; combo: number;
    dailyChallengeStreak?: number; badgeEarned?: string | null
  } | null>(null);

  const question = questions?.[currentQ];
  const totalQ = questions?.length || 10;

  const handleSelect = (opt: string) => {
    if (selected) return;
    setSelected(opt);
    if (question) {
      if (opt === question.correctOption) playQuizCorrect();
      else playQuizWrong();
    }
  };

  const handleNext = async () => {
    if (!question || !selected) return;
    const correct = selected === question.correctOption;
    const newAnswers = [...answers, { questionId: question.id, selected, correct }];
    setAnswers(newAnswers);

    if (currentQ + 1 >= totalQ) {
      try {
        const res = await submitChallenge.mutateAsync({ answers: newAnswers });
        setResult({
          score: res.score, xpEarned: res.xpEarned || 0,
          combo: res.combo || 0, dailyChallengeStreak: res.dailyChallengeStreak,
          badgeEarned: res.badgeEarned
        });
        setStep("result");
        utils.gamification.stats.invalidate();
        utils.dailyChallenge.today.invalidate();
      } catch {
        toast.error("Failed to submit challenge");
      }
    } else {
      setCurrentQ((q) => q + 1);
      setSelected(null);
    }
  };

  const handleDeckComplete = (score: number, xp: number) => {
    setResult({ score, xpEarned: xp, combo: 0 });
    setStep("result");
    utils.gamification.stats.invalidate();
  };

  const optionLabels = ["A", "B", "C", "D"] as const;
  const optionKeys = ["optionA", "optionB", "optionC", "optionD"] as const;

  usePageTitle("Daily Challenge");
  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate("/dashboard")}
            className="w-9 h-9 rounded-xl border border-border flex items-center justify-center hover:bg-slate-100 dark:bg-slate-800/50 transition-colors"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-violet-400 flex items-center justify-center">
              <CalendarDays className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold tracking-tight text-lg text-foreground leading-tight">Daily Challenge</h1>
              <p className="text-sm text-muted-foreground">
                {isClassTrack
                  ? "Flashcard recall · 1.5× XP Bonus"
                  : `${challenge?.topic?.name || "Today's Quiz"} · 1.5× XP Bonus`}
              </p>
            </div>
          </div>
        </div>

        {/* Card */}
        <div className="glass-card overflow-hidden">
          {/* Progress bar (quiz step) */}
          {step === "quiz" && (
            <div className="h-1.5 bg-slate-100 dark:bg-slate-800/50">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-violet-400 transition-all duration-300"
                style={{ width: `${((currentQ) / totalQ) * 100}%` }}
              />
            </div>
          )}

          <div className="p-6 sm:p-8">
            {/* Intro step */}
            {step === "intro" && (
              <div className="text-center py-4">
                {challenge?.alreadyCompleted ? (
                  <>
                    <div className="w-16 h-16 rounded-full bg-violet-50 dark:bg-violet-900/20 border-2 border-violet-200 dark:border-violet-700 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle className="w-8 h-8 text-violet-500" />
                    </div>
                    <h2 className="text-3xl font-display font-800 tracking-tight text-foreground mb-2">Already Completed!</h2>
                    <p className="text-muted-foreground mb-1">
                      You scored <strong>{challenge.score}%</strong> and earned{" "}
                      <strong>{challenge.xpEarned} XP</strong> today.
                    </p>
                    <p className="text-base text-muted-foreground mb-6">Come back tomorrow for a new challenge.</p>
                    <Button onClick={() => navigate("/dashboard")} className="w-full max-w-xs mx-auto">
                      Back to Dashboard
                    </Button>
                  </>
                ) : (
                  <>
                    <Zap className="w-16 h-16 text-violet-500 mx-auto mb-4" />
                    <h2 className="text-3xl font-display font-800 tracking-tight text-foreground mb-2">Ready for today's challenge?</h2>
                    {isClassTrack ? (
                      <p className="text-muted-foreground mb-1">
                        10 random cards from your decks · Recall mode
                      </p>
                    ) : (
                      <p className="text-muted-foreground mb-1">
                        10 questions · Topic: <strong>{challenge?.topic?.name}</strong>
                      </p>
                    )}
                    <p className="text-base text-violet-600 dark:text-violet-400 font-semibold mb-6">1.5× XP Bonus on all correct answers!</p>
                    <div className="flex flex-col gap-3 max-w-xs mx-auto">
                      <Button
                        onClick={() => setStep("quiz")}
                        className="w-full bg-violet-500 hover:bg-violet-600"
                      >
                        Start Challenge <ChevronRight className="w-4 h-4 ml-1" />
                      </Button>
                      <Button variant="outline" onClick={() => navigate("/dashboard")} className="w-full">
                        Back to Dashboard
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Quiz step */}
            {step === "quiz" && (
              isClassTrack ? (
                <DeckRecallChallenge onComplete={handleDeckComplete} />
              ) : question ? (
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-base font-semibold text-muted-foreground">
                      Question {currentQ + 1} / {totalQ}
                    </span>
                    <div className="flex gap-1">
                      {Array.from({ length: totalQ }).map((_, i) => (
                        <div
                          key={i}
                          className={cn(
                            "w-2 h-2 rounded-full transition-colors",
                            i < currentQ ? "bg-violet-500" : i === currentQ ? "bg-violet-300" : "bg-slate-200"
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-base font-semibold text-foreground mb-5 leading-relaxed">
                    {question.question}
                  </p>
                  <div className="space-y-2.5 mb-6">
                    {optionLabels.map((label, i) => {
                      const text = question[optionKeys[i]];
                      const isSelected = selected === label;
                      const isCorrect = selected && label === question.correctOption;
                      const isWrong = selected && isSelected && label !== question.correctOption;
                      return (
                        <button
                          key={label}
                          onClick={() => handleSelect(label)}
                          disabled={!!selected}
                          className={cn(
                            "w-full text-left rounded-xl studola-card border-2 p-5.5 text-sm transition-all",
                            !selected ? "border-border hover:border-violet-300 dark:border-violet-700 hover:bg-violet-50 dark:bg-violet-900/20" : "",
                            isCorrect ? "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-800 dark:text-violet-300" : "",
                            isWrong ? "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300" : "",
                            isSelected && !isWrong ? "border-violet-400 bg-violet-50 dark:bg-violet-900/20" : ""
                          )}
                        >
                          <span className="font-bold mr-2">{label}.</span>{text}
                        </button>
                      );
                    })}
                  </div>
                  {selected && (
                    <div className="space-y-3">
                      <div className={cn(
                        "rounded-xl studola-card border-2 p-4 flex items-start gap-3 animate-fade-in-up",
                        selected === question.correctOption
                          ? "bg-violet-50 dark:bg-violet-900/20 border-violet-300 dark:border-violet-700"
                          : "bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700"
                      )}>
                        <div className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                          selected === question.correctOption ? "bg-violet-500" : "bg-red-500"
                        )}>
                          {selected === question.correctOption
                            ? <CheckCircle className="w-4 h-4 text-white" />
                            : <X className="w-4 h-4 text-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            "text-base font-bold mb-1",
                            selected === question.correctOption ? "text-violet-800 dark:text-violet-300" : "text-red-800 dark:text-red-300"
                          )}>
                            {selected === question.correctOption ? "Correct!" : `Incorrect — Correct answer: ${question.correctOption}`}
                          </p>
                          {question.explanation && (
                            <p className={cn(
                              "text-sm leading-relaxed",
                              selected === question.correctOption ? "text-violet-700 dark:text-violet-300" : "text-red-700 dark:text-red-400"
                            )}>
                              {question.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                      <Button
                        onClick={handleNext}
                        className="w-full bg-violet-500 hover:bg-violet-600"
                        disabled={submitChallenge.isPending}
                      >
                        {currentQ + 1 >= totalQ ? "Submit Challenge" : "Next Question"}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
                </div>
              )
            )}

            {/* Result step */}
            {step === "result" && result && (
              <div className="text-center py-4">
                <div className="mb-3 flex justify-center">
                  {result.score >= 80 ? <Trophy className="w-16 h-16 text-amber-500" /> : result.score >= 60 ? <ThumbsUp className="w-16 h-16 text-violet-500" /> : <Dumbbell className="w-16 h-16 text-blue-500" />}
                </div>
                <h2 className="text-3xl font-display font-bold tracking-tight text-foreground mb-1">{result.score}%</h2>
                <p className="text-muted-foreground mb-5">
                  {result.score >= 80 ? "Excellent work!" : result.score >= 60 ? "Good effort!" : "Keep practicing!"}
                </p>

                <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card p-6 mb-4">
                  <p className="text-violet-700 dark:text-violet-300 font-bold text-xl">+{result.xpEarned} XP earned!</p>
                  {(result.combo ?? 0) >= 3 && (
                    <p className="text-orange-500 text-base font-semibold mt-1 flex items-center gap-1 justify-center"><Flame className="w-3.5 h-3.5" /> {result.combo}x Combo!</p>
                  )}
                </div>

                {(result.dailyChallengeStreak ?? 0) > 0 && (
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card p-3 mb-4 flex items-center justify-center gap-2">
                    <Flame className="w-4 h-4 text-amber-500" />
                    <p className="text-amber-700 dark:text-amber-400 font-semibold text-base">
                      {result.dailyChallengeStreak}-day Daily Challenge streak!
                    </p>
                  </div>
                )}

                {result.badgeEarned === "daily-devotion" && (
                  <div className="bg-violet-100 dark:bg-violet-900/30 border-2 border-violet-400 rounded-xl studola-card p-6 mb-4 text-center">
                    <Award className="w-7 h-7 text-violet-600 dark:text-violet-400 mx-auto mb-1" />
                    <p className="text-violet-800 dark:text-violet-300 font-bold text-base">Badge Unlocked: Daily Devotion!</p>
                    <p className="text-violet-600 dark:text-violet-400 text-sm mt-0.5">7-day Daily Challenge streak achieved</p>
                  </div>
                )}

                <div className="flex flex-col gap-3 max-w-xs mx-auto">
                  <Button onClick={() => navigate("/dashboard")} className="w-full">
                    Back to Dashboard
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => navigate(isClassTrack ? "/my-decks" : `/exam/${examSlug}`)}
                    className="w-full"
                  >
                    <BookOpen className="w-4 h-4 mr-2" />
                    {isClassTrack ? "Review My Decks" : "Keep Studying"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

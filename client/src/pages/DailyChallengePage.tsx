import AppLayout from "@/components/AppLayout";
import { playQuizCorrect, playQuizWrong } from "@/lib/sounds";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState } from "react";
import {
  CalendarDays, X, CheckCircle, Flame, BookOpen, ChevronRight, Zap, Trophy, ThumbsUp, Dumbbell, Award
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function DailyChallengePage() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: challenge } = trpc.dailyChallenge.today.useQuery();
  const { data: questions } = trpc.dailyChallenge.questions.useQuery();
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
    // Sound feedback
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
            className="w-9 h-9 rounded-xl border border-border flex items-center justify-center hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
              <CalendarDays className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-lg text-foreground leading-tight">Daily Challenge</h1>
              <p className="text-xs text-muted-foreground">
                {challenge?.topic?.name || "Today's Quiz"} · 1.5× XP Bonus
              </p>
            </div>
          </div>
        </div>

        {/* Card */}
        <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
          {/* Progress bar (quiz step) */}
          {step === "quiz" && (
            <div className="h-1.5 bg-slate-100">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-cyan-500 transition-all duration-300"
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
                    <div className="w-16 h-16 rounded-full bg-teal-50 border-2 border-teal-200 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle className="w-8 h-8 text-teal-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-foreground mb-2">Already Completed!</h2>
                    <p className="text-muted-foreground mb-1">
                      You scored <strong>{challenge.score}%</strong> and earned{" "}
                      <strong>{challenge.xpEarned} XP</strong> today.
                    </p>
                    <p className="text-sm text-muted-foreground mb-6">Come back tomorrow for a new challenge.</p>
                    <Button onClick={() => navigate("/dashboard")} className="w-full max-w-xs mx-auto">
                      Back to Dashboard
                    </Button>
                  </>
                ) : (
                  <>
                    <Zap className="w-16 h-16 text-teal-500 mx-auto mb-4" />
                    <h2 className="text-2xl font-bold text-foreground mb-2">Ready for today's challenge?</h2>
                    <p className="text-muted-foreground mb-1">
                      10 questions · Topic: <strong>{challenge?.topic?.name}</strong>
                    </p>
                    <p className="text-sm text-teal-600 font-semibold mb-6">1.5× XP Bonus on all correct answers!</p>
                    <div className="flex flex-col gap-3 max-w-xs mx-auto">
                      <Button
                        onClick={() => setStep("quiz")}
                        className="w-full bg-teal-500 hover:bg-teal-600"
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
            {step === "quiz" && question && (
              <div>
                <div className="flex items-center justify-between mb-5">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Question {currentQ + 1} / {totalQ}
                  </span>
                  <div className="flex gap-1">
                    {Array.from({ length: totalQ }).map((_, i) => (
                      <div
                        key={i}
                        className={cn(
                          "w-2 h-2 rounded-full transition-colors",
                          i < currentQ ? "bg-teal-500" : i === currentQ ? "bg-teal-300" : "bg-slate-200"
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
                          "w-full text-left rounded-xl border-2 p-3.5 text-sm transition-all",
                          !selected ? "border-border hover:border-teal-300 hover:bg-teal-50" : "",
                          isCorrect ? "border-teal-400 bg-teal-50 text-teal-800" : "",
                          isWrong ? "border-red-400 bg-red-50 text-red-800" : "",
                          isSelected && !isWrong ? "border-teal-400 bg-teal-50" : ""
                        )}
                      >
                        <span className="font-bold mr-2">{label}.</span>{text}
                      </button>
                    );
                  })}
                </div>
                {selected && (
                  <div className="space-y-3">
                    {/* Instant feedback panel */}
                    <div className={cn(
                      "rounded-xl border-2 p-4 flex items-start gap-3 animate-fade-in-up",
                      selected === question.correctOption
                        ? "bg-teal-50 border-teal-300"
                        : "bg-red-50 border-red-300"
                    )}>
                      <div className={cn(
                        "w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                        selected === question.correctOption ? "bg-teal-500" : "bg-red-500"
                      )}>
                        {selected === question.correctOption
                          ? <CheckCircle className="w-4 h-4 text-white" />
                          : <X className="w-4 h-4 text-white" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "text-sm font-bold mb-1",
                          selected === question.correctOption ? "text-teal-800" : "text-red-800"
                        )}>
                          {selected === question.correctOption ? "Correct!" : `Incorrect — Correct answer: ${question.correctOption}`}
                        </p>
                        {question.explanation && (
                          <p className={cn(
                            "text-xs leading-relaxed",
                            selected === question.correctOption ? "text-teal-700" : "text-red-700"
                          )}>
                            {question.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                    <Button
                      onClick={handleNext}
                      className="w-full bg-teal-500 hover:bg-teal-600"
                      disabled={submitChallenge.isPending}
                    >
                      {currentQ + 1 >= totalQ ? "Submit Challenge" : "Next Question"}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Result step */}
            {step === "result" && result && (
              <div className="text-center py-4">
                <div className="mb-3 flex justify-center">
                  {result.score >= 80 ? <Trophy className="w-16 h-16 text-amber-500" /> : result.score >= 60 ? <ThumbsUp className="w-16 h-16 text-teal-500" /> : <Dumbbell className="w-16 h-16 text-blue-500" />}
                </div>
                <h2 className="text-3xl font-bold text-foreground mb-1">{result.score}%</h2>
                <p className="text-muted-foreground mb-5">
                  {result.score >= 80 ? "Excellent work!" : result.score >= 60 ? "Good effort!" : "Keep practicing!"}
                </p>

                <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 mb-4">
                  <p className="text-teal-700 font-bold text-xl">+{result.xpEarned} XP earned!</p>
                  {result.combo >= 3 && (
                    <p className="text-orange-500 text-sm font-semibold mt-1 flex items-center gap-1 justify-center"><Flame className="w-3.5 h-3.5" /> {result.combo}x Combo!</p>
                  )}
                </div>

                {(result.dailyChallengeStreak ?? 0) > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 flex items-center justify-center gap-2">
                    <Flame className="w-4 h-4 text-amber-500" />
                    <p className="text-amber-700 font-semibold text-sm">
                      {result.dailyChallengeStreak}-day Daily Challenge streak!
                    </p>
                  </div>
                )}

                {result.badgeEarned === "daily-devotion" && (
                  <div className="bg-teal-100 border-2 border-teal-400 rounded-xl p-4 mb-4 text-center">
                    <Award className="w-7 h-7 text-teal-600 mx-auto mb-1" />
                    <p className="text-teal-800 font-bold text-sm">Badge Unlocked: Daily Devotion!</p>
                    <p className="text-teal-600 text-xs mt-0.5">7-day Daily Challenge streak achieved</p>
                  </div>
                )}

                <div className="flex flex-col gap-3 max-w-xs mx-auto">
                  <Button onClick={() => navigate("/dashboard")} className="w-full">
                    Back to Dashboard
                  </Button>
                  <Button variant="outline" onClick={() => navigate("/exam/mcat")} className="w-full">
                    <BookOpen className="w-4 h-4 mr-2" /> Keep Studying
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

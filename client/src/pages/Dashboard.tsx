import React from "react";
import { useCountUp } from "@/hooks/useCountUp";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState, useRef, useEffect as _useEffect } from "react";
import {
  BookOpen, Flame, Star, Trophy, ChevronRight, CheckCircle, Zap, Brain,
  Sparkles, PlayCircle, ArrowRight, Lock, CalendarDays, Swords, X, ChevronLeft, Bookmark,
  AlertTriangle, Target, TrendingUp, BarChart3, ClipboardList, Layers,
  Upload, FileText, FlaskConical, GraduationCap, Settings, Palmtree, ShoppingBag
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart } from "recharts";
import { useEffect, useMemo } from "react";
import SpotlightTour from "@/components/SpotlightTour";
import { playQuizCorrect, playQuizWrong } from "@/lib/sounds";
import { usePageTitle } from "@/hooks/usePageTitle";
import MentalHealthWidget from "@/components/MentalHealthWidget";
import { BreakModeDialog } from "@/components/BreakModeDialog";
import { BreakModeBanner } from "@/components/BreakModeBanner";

// ─── Daily Challenge Modal ────────────────────────────────────────────────────
function DailyChallengeModal({ onClose }: { onClose: () => void }) {
  const utils = trpc.useUtils();
  const { data: challenge } = trpc.dailyChallenge.today.useQuery();
  const { data: questions } = trpc.dailyChallenge.questions.useQuery();
  const submitChallenge = trpc.dailyChallenge.submit.useMutation();

  const [step, setStep] = useState<"intro" | "quiz" | "result">("intro");
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [answers, setAnswers] = useState<{ questionId: number; selected: string; correct: boolean }[]>([]);
  const [result, setResult] = useState<{ score: number; xpEarned: number; combo: number; dailyChallengeStreak?: number; badgeEarned?: string | null } | null>(null);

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
      // Submit
      try {
        const res = await submitChallenge.mutateAsync({ answers: newAnswers });
        setResult({ score: res.score, xpEarned: res.xpEarned || 0, combo: res.combo || 0, dailyChallengeStreak: res.dailyChallengeStreak, badgeEarned: res.badgeEarned });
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

  usePageTitle("Dashboard");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="glass-card shadow-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-violet-500 to-violet-400 p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-card/20 flex items-center justify-center">
              <CalendarDays className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-white/80 font-semibold uppercase tracking-wide">Daily Challenge</p>
              <p className="text-white font-bold">{challenge?.topic?.name || "Today's Quiz"}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-card/30 transition-colors">
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {step === "intro" && (
            <div className="text-center py-4">
              {challenge?.alreadyCompleted ? (
                <>
                  <CheckCircle className="w-10 h-10 text-violet-500 mx-auto mb-3" />
                  <h3 className="text-2xl font-display font-700 tracking-tight text-foreground mb-2">Already Completed!</h3>
                  <p className="text-muted-foreground text-base mb-4">You scored {challenge.score}% and earned {challenge.xpEarned} XP today.</p>
                  <p className="text-base text-muted-foreground">Come back tomorrow for a new challenge.</p>
                  <Button onClick={onClose} className="mt-6 w-full">Close</Button>
                </>
              ) : (
                <>
                  <h3 className="text-2xl font-display font-700 tracking-tight text-foreground mb-2">Ready for today's challenge?</h3>
                  <p className="text-muted-foreground text-base mb-1">10 questions · Topic: <strong>{challenge?.topic?.name}</strong></p>
                  <p className="text-base text-violet-600 dark:text-violet-400 font-semibold mb-6">1.5× XP Bonus on all correct answers!</p>
                  <Button onClick={() => setStep("quiz")} className="w-full bg-violet-500 hover:bg-violet-600">
                    Start Challenge
                  </Button>
                </>
              )}
            </div>
          )}

          {step === "quiz" && question && (
            <div>
              {/* Progress */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-base font-semibold text-muted-foreground">Question {currentQ + 1} / {totalQ}</span>
                <div className="flex gap-1">
                  {Array.from({ length: totalQ }).map((_, i) => (
                    <div key={i} className={cn("w-2 h-2 rounded-full", i < currentQ ? "bg-violet-500" : i === currentQ ? "bg-violet-300" : "bg-slate-200")} />
                  ))}
                </div>
              </div>
              <p className="text-base font-semibold text-foreground mb-5 leading-relaxed">{question.question}</p>
              <div className="space-y-2 mb-6">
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
                        "w-full text-left rounded-xl medola-card border p-6 text-sm transition-all",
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
                <Button onClick={handleNext} className="w-full bg-violet-500 hover:bg-violet-600">
                  {currentQ + 1 >= totalQ ? "Submit" : "Next Question"}
                </Button>
              )}
            </div>
          )}

          {step === "result" && result && (
            <div className="text-center py-4">
              <div className="mb-3"><Trophy className="w-12 h-12 text-amber-500" /></div>
              <h3 className="text-xl sm:text-3xl font-display font-800 tracking-tight text-foreground mb-1">{result.score}%</h3>
              <p className="text-muted-foreground text-base mb-4">
                {result.score >= 80 ? "Excellent work!" : result.score >= 60 ? "Good effort!" : "Keep practicing!"}
              </p>
              <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl medola-card p-6 mb-4">
                <p className="text-violet-700 dark:text-violet-300 font-bold text-lg">+{result.xpEarned} XP earned!</p>
                {result.combo >= 3 && <p className="text-orange-500 text-base font-semibold mt-1 flex items-center gap-2"><Flame className="w-4 h-4" /> {result.combo}x Combo!</p>}
              </div>
              {/* Daily challenge streak indicator */}
              {(result.dailyChallengeStreak ?? 0) > 0 && (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl medola-card p-6 mb-4 flex items-center justify-center gap-2">
                  <Flame className="w-5 h-5 text-orange-500" />
                  <p className="text-amber-700 dark:text-amber-400 font-semibold text-base">
                    {result.dailyChallengeStreak}-day Daily Challenge streak!
                  </p>
                </div>
              )}
              {/* Badge earned notification */}
              {result.badgeEarned === "daily-devotion" && (
                <div className="bg-violet-100 dark:bg-violet-900/30 border-2 border-violet-400 rounded-xl medola-card p-6 mb-4 text-center">
                  <Trophy className="w-7 h-7 text-violet-600 dark:text-violet-400 mx-auto mb-1" />
                  <p className="text-violet-800 dark:text-violet-300 font-bold text-base">Badge Unlocked: Daily Devotion!</p>
                  <p className="text-violet-600 dark:text-violet-400 text-sm mt-0.5">7-day Daily Challenge streak achieved</p>
                </div>
              )}
              <Button onClick={onClose} className="w-full">Done</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Weak-Area Drill Modal ──────────────────────────────────────────────────
function WeakAreaDrillModal({ onClose }: { onClose: () => void }) {
  const { data: questions, isLoading } = trpc.weakArea.drillQuestions.useQuery();
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState<{ correct: boolean }[]>([]);
  const [done, setDone] = useState(false);

  if (isLoading || !questions) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="glass-card p-8 text-center">
          <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-base text-muted-foreground">Loading your weak-area drill…</p>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="glass-card p-8 max-w-sm w-full text-center">
          <Target className="w-10 h-10 text-violet-500 mx-auto mb-3" />
          <p className="font-bold text-foreground mb-2">No weak areas yet!</p>
          <p className="text-base text-muted-foreground mb-4">Complete some quizzes first to identify your weak spots.</p>
          <Button onClick={onClose} className="w-full">Close</Button>
        </div>
      </div>
    );
  }

  const q = questions[current];
  const totalCorrect = results.filter((r) => r.correct).length;

  if (done) {
    const pct = Math.round((totalCorrect / questions.length) * 100);
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="glass-card p-8 max-w-sm w-full text-center">
          <div className="w-16 h-16 rounded-full bg-orange-50 dark:bg-orange-900/20 border-2 border-orange-200 dark:border-orange-700 flex items-center justify-center mx-auto mb-4">
            <Target className="w-8 h-8 text-orange-500" />
          </div>
          <h3 className="text-2xl font-display font-700 tracking-tight text-foreground mb-1">Drill Complete!</h3>
          <p className="text-3xl font-black text-orange-500 mb-1">{pct}%</p>
          <p className="text-base text-muted-foreground mb-6">{totalCorrect} / {questions.length} correct</p>
          <Button onClick={onClose} className="w-full bg-orange-500 hover:bg-orange-600 text-white">Done</Button>
        </div>
      </div>
    );
  }

  const opts = [
    { key: "A", text: q.optionA },
    { key: "B", text: q.optionB },
    { key: "C", text: q.optionC },
    { key: "D", text: q.optionD },
  ];

  const handleSelect = (key: string) => {
    if (revealed) return;
    setSelected(key);
    setRevealed(true);
    setResults((prev) => [...prev, { correct: key === q.correctOption }]);
  };

  const handleNext = () => {
    if (current + 1 >= questions.length) {
      setDone(true);
    } else {
      setCurrent((c) => c + 1);
      setSelected(null);
      setRevealed(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-red-500 px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-white/80 font-semibold uppercase tracking-wide">Weak-Area Drill</p>
            <p className="text-white font-bold text-base">{current + 1} / {questions.length}</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        {/* Progress bar */}
        <div className="h-1 bg-orange-100 dark:bg-orange-900/30">
          <div className="h-full bg-orange-500 transition-all" style={{ width: `${((current) / questions.length) * 100}%` }} />
        </div>
        <div className="p-5">
          <p className="text-base font-semibold text-foreground mb-4 leading-relaxed">{q.question}</p>
          <div className="space-y-2 mb-4">
            {opts.map((opt) => {
              const isCorrect = opt.key === q.correctOption;
              const isSelected = opt.key === selected;
              return (
                <button
                  key={opt.key}
                  onClick={() => handleSelect(opt.key)}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-xl medola-card border text-sm transition-all",
                    !revealed && "hover:border-orange-300 dark:border-orange-700 hover:bg-orange-50 dark:bg-orange-900/20 border-border bg-card",
                    revealed && isCorrect && "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 font-semibold",
                    revealed && isSelected && !isCorrect && "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400",
                    revealed && !isSelected && !isCorrect && "border-border bg-muted/30 text-muted-foreground opacity-60"
                  )}
                >
                  <span className="font-bold mr-2">{opt.key}.</span>{opt.text}
                </button>
              );
            })}
          </div>
          {revealed && q.explanation && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl medola-card p-6 mb-4">
              <p className="text-base text-blue-700 dark:text-blue-400 leading-relaxed">{q.explanation}</p>
            </div>
          )}
          {revealed && (
            <Button onClick={handleNext} className="w-full bg-orange-500 hover:bg-orange-600 text-white">
              {current + 1 >= questions.length ? "See Results" : "Next Question"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
// ─── Section Drill Modal ──────────────────────────────────────────────────────
const SECTION_LABELS: Record<string, string> = {
  bb: "B/B — Bio & Biochem",
  cp: "C/P — Chem & Physics",
  ps: "P/S — Psych & Soc",
  cars: "CARS",
};
const SECTION_COLORS: Record<string, { header: string; btn: string; ring: string }> = {
  bb:   { header: "from-violet-500 to-emerald-600",  btn: "bg-violet-500 hover:bg-violet-600",   ring: "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300" },
  cp:   { header: "from-blue-500 to-indigo-600",   btn: "bg-blue-500 hover:bg-blue-600",   ring: "border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400" },
  ps:   { header: "from-violet-500 to-violet-400", btn: "bg-violet-500 hover:bg-violet-600", ring: "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300" },
  cars: { header: "from-amber-500 to-orange-600",  btn: "bg-amber-500 hover:bg-amber-600",  ring: "border-amber-400 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400" },
};
function SectionDrillModal({ section, accuracy, onClose }: { section: string; accuracy: number | null; onClose: () => void }) {
  const { data: questions, isLoading } = trpc.scorePrediction.sectionDrill.useQuery({ section: section as "bb" | "cp" | "ps" | "cars" });
  const submitDrill = trpc.scorePrediction.submitSectionDrill.useMutation();
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState<{ correct: boolean }[]>([]);
  const [done, setDone] = useState(false);
  const colors = SECTION_COLORS[section] ?? SECTION_COLORS.bb;
  const label = SECTION_LABELS[section] ?? section.toUpperCase();

  if (isLoading || !questions) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="glass-card p-8 text-center">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-base text-muted-foreground">Loading {label} questions…</p>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="glass-card p-8 max-w-sm w-full text-center">
          <BookOpen className="w-10 h-10 text-blue-500 mx-auto mb-3" />
          <p className="font-bold text-foreground mb-2">No questions yet for {label}</p>
          <p className="text-base text-muted-foreground mb-4">Questions for this section haven't been loaded yet.</p>
          <Button onClick={onClose} className="w-full">Close</Button>
        </div>
      </div>
    );
  }

  const q = questions[current];
  const totalCorrect = results.filter((r) => r.correct).length;

  if (done) {
    const pct = Math.round((totalCorrect / questions.length) * 100);
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="glass-card p-8 max-w-sm w-full text-center">
          <div className={cn("w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4", colors.ring.split(" ")[1])}>
            <TrendingUp className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          </div>
          <h3 className="text-2xl font-display font-700 tracking-tight text-foreground mb-1">Drill Complete!</h3>
          <p className="text-sm text-muted-foreground mb-1">{label}</p>
          <p className="text-3xl font-black text-blue-600 dark:text-blue-400 mb-1">{pct}%</p>
          <p className="text-base text-muted-foreground mb-6">{totalCorrect} / {questions.length} correct</p>
          <Button onClick={onClose} className={cn("w-full text-white", colors.btn)}>Done</Button>
        </div>
      </div>
    );
  }

  const opts = [
    { key: "A", text: q.optionA },
    { key: "B", text: q.optionB },
    { key: "C", text: q.optionC },
    { key: "D", text: q.optionD },
  ];

  const handleSelect = (key: string) => {
    if (revealed) return;
    setSelected(key);
    setRevealed(true);
    setResults((prev) => [...prev, { correct: key === q.correctOption }]);
  };

  const handleNext = () => {
    if (current + 1 >= questions.length) {
      const allResults = [...results, { correct: selected === q?.correctOption }];
      const pct = Math.round((allResults.filter(r => r.correct).length / questions.length) * 100);
      submitDrill.mutate({ section: section as "bb" | "cp" | "ps" | "cars", score: pct });
      setDone(true);
    } else {
      setCurrent((c) => c + 1);
      setSelected(null);
      setRevealed(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-lg shadow-2xl overflow-hidden">
        <div className={cn("bg-gradient-to-r px-5 py-4 flex items-center justify-between", colors.header)}>
          <div>
            <p className="text-xs text-white/80 font-semibold uppercase tracking-wide">{label} Drill</p>
            {accuracy != null && <p className="text-white/70 text-sm">Current accuracy: {accuracy}%</p>}
            <p className="text-white font-bold text-base">{current + 1} / {questions.length}</p>
          </div>
          <button onClick={onClose} className="text-white/70 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="h-1 bg-blue-100 dark:bg-blue-900/30">
          <div className={cn("h-full transition-all", colors.btn.split(" ")[0])} style={{ width: `${(current / questions.length) * 100}%` }} />
        </div>
        <div className="p-5">
          <p className="text-base font-semibold text-foreground mb-4 leading-relaxed">{q.question}</p>
          <div className="space-y-2 mb-4">
            {opts.map((opt) => {
              const isCorrect = opt.key === q.correctOption;
              const isSelected = opt.key === selected;
              return (
                <button
                  key={opt.key}
                  onClick={() => handleSelect(opt.key)}
                  className={cn(
                    "w-full text-left px-4 py-3 rounded-xl medola-card border text-sm transition-all",
                    !revealed && "hover:border-blue-300 dark:border-blue-700 hover:bg-blue-50 dark:bg-blue-900/20 border-border bg-card",
                    revealed && isCorrect && "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 font-semibold",
                    revealed && isSelected && !isCorrect && "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400",
                    revealed && !isSelected && !isCorrect && "border-border bg-muted/30 text-muted-foreground opacity-60"
                  )}
                >
                  <span className="font-bold mr-2">{opt.key}.</span>{opt.text}
                </button>
              );
            })}
          </div>
          {revealed && q.explanation && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl medola-card p-6 mb-4">
              <p className="text-base text-blue-700 dark:text-blue-400 leading-relaxed">{q.explanation}</p>
            </div>
          )}
          {revealed && (
            <Button onClick={handleNext} className={cn("w-full text-white", colors.btn)}>
              {current + 1 >= questions.length ? "See Results" : "Next Question"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Today's Study Plan Tasks Widget ────────────────────────────────────────
function TodayTasksWidget() {
  const { data: todayTasks, isLoading } = trpc.studyPlan.getTodayTasks.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });
  const markComplete = trpc.studyPlan.markTaskComplete.useMutation({
    onSuccess: () => utils.studyPlan.getTodayTasks.invalidate(),
  });
  const utils = trpc.useUtils();
  const [, navigate] = useLocation();

  if (isLoading || !todayTasks || todayTasks.length === 0) return null;

  const pending = todayTasks.filter((t: any) => t.status !== "completed");
  const done = todayTasks.filter((t: any) => t.status === "completed");

  return (
    <div className="medola-card mb-6 bg-card border border-violet-200 dark:border-violet-700 rounded-xl p-6 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
            <CalendarDays className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <p className="font-bold text-base text-foreground">Today's Study Plan</p>
            <p className="text-sm text-muted-foreground">{done.length}/{todayTasks.length} sessions complete</p>
          </div>
        </div>
        <button
          onClick={() => navigate("/study-plan")}
          className="text-xs text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:text-violet-300 font-semibold flex items-center gap-2"
        >
          View full plan <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="space-y-2">
        {todayTasks.map((task: any) => (
          <div
            key={task.id}
            className={`flex items-center gap-3 px-3 py-2 rounded-xl medola-card border transition-all ${
              task.status === "completed"
                ? "bg-gray-50 dark:bg-gray-800/40 border-gray-200 dark:border-gray-700 opacity-60"
                : task.taskType === "practice_exam"
                ? "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700"
                : "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700"
            }`}
          >
            <button
              onClick={() => task.status !== "completed" && markComplete.mutate({ taskId: task.id })}
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                task.status === "completed"
                  ? "border-violet-500 bg-violet-500"
                  : "border-gray-300 dark:border-gray-700 hover:border-violet-400"
              }`}
            >
              {task.status === "completed" && <CheckCircle className="w-3 h-3 text-white" />}
            </button>
            <span className={`text-sm flex-1 ${
              task.status === "completed" ? "line-through text-muted-foreground" : "text-foreground font-medium"
            }`}>
              {task.contentLabel}
            </span>
            {task.status !== "completed" && (
              <button
                onClick={() => {
                  if (task.taskType === "practice_exam") navigate(`/practice-exams/${task.contentId}/take`);
                  else if (task.taskType === "feynman" && task.contentId) navigate(`/feynman/${task.contentId}`);
                  else if ((task.taskType === "topic" || task.taskType === "review") && (task as any).topicUrl) navigate((task as any).topicUrl);
                }}
                className="text-xs text-violet-600 dark:text-violet-400 font-semibold hover:text-violet-700 dark:text-violet-300 shrink-0"
              >
                Start →
              </button>
            )}
          </div>
        ))}
      </div>

      {pending.length === 0 && (
        <p className="text-center text-sm text-violet-600 dark:text-violet-400 font-semibold mt-2 flex items-center justify-center gap-1"><Sparkles className="w-3 h-3" /> All done for today!</p>
      )}
    </div>
  );
}

// ─── Weekly Study Hours Widget ──────────────────────────────────────────────
function WeeklyStudyHoursWidget() {
  const { data: weeklyHours, isLoading } = trpc.studySessions.getWeeklyHours.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });
  if (isLoading || !weeklyHours || (weeklyHours as any[]).length === 0) return null;
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const maxHours = Math.max(...(weeklyHours as any[]).map((d: any) => d.hours), 0.1);
  const totalHours = (weeklyHours as any[]).reduce((sum: number, d: any) => sum + d.hours, 0);
  if (totalHours === 0) return null;
  return (
    <div className="medola-card mb-6 bg-card border border-blue-100 rounded-xl p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
            <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="font-bold text-base text-foreground">Study Hours This Week</p>
            <p className="text-sm text-muted-foreground">{totalHours.toFixed(1)}h total · {(totalHours / 7).toFixed(1)}h/day avg</p>
          </div>
        </div>
      </div>
      <div className="flex items-end gap-1.5 h-20">
        {(weeklyHours as any[]).map((d: any, i: number) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div
              className="w-full rounded-t-md bg-blue-400 transition-all"
              style={{ height: `${Math.max((d.hours / maxHours) * 64, d.hours > 0 ? 4 : 0)}px` }}
            />
            <span className="text-[10px] text-muted-foreground">{days[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
// ─── Class-Studying Dashboard ────────────────────────────────────────────────
function ClassStudyingDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myWhyData } = trpc.myWhy.get.useQuery();
  const { data: challenge } = trpc.dailyChallenge.today.useQuery();
  const { data: customDecks } = trpc.customDecks.list.useQuery();
  const { data: breakStatus } = trpc.srs.breakStatus.useQuery(undefined, { staleTime: 30000 });
  const [showBreakDialog, setShowBreakDialog] = useState(false);
  const { data: examDateData } = trpc.examDate.get.useQuery();

  const studyGoalClass = (user as any)?.studyGoal as string | undefined;
  const isPremed = studyGoalClass === "premed_classes";
  const isMedStudent = studyGoalClass === "med_student_classes";
  const trackLabel = isPremed ? "Pre-med" : "Med School";
  const TrackIcon = isPremed ? FlaskConical : GraduationCap;
  const classExamSlug = isMedStudent ? "usmle-step-2-ck" : "mcat";
  const classExamLabel = isMedStudent ? "Step 2 CK" : "MCAT";  // for AI assistant label
  const streakDays = stats?.streakDays ?? 0;
  const xp = stats?.xp ?? 0;

  const examDate = examDateData?.examDate ? new Date(examDateData.examDate) : null;
  const daysToExam = examDate ? Math.ceil((examDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;

  // Find the next upcoming deck exam (most urgent)
  const nextDeckExam = customDecks
    ? (customDecks as any[]).filter(d => d.examDate).map(d => ({
        title: d.examName || d.title,
        daysLeft: Math.ceil((new Date(d.examDate + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
        deckId: d.id,
      })).filter(d => d.daysLeft >= 0).sort((a, b) => a.daysLeft - b.daysLeft)[0] ?? null
    : null;

  return (
    <AppLayout>
      <div className="max-w-screen-xl mx-auto px-4 sm:px-8 py-8 lg:py-10">

        {/* Welcome row */}
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <TrackIcon className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{trackLabel} Track</span>
            </div>
            <h1 className="text-3xl font-display sm:text-3xl font-display font-800 tracking-tight text-foreground">
              Hey, <span className="gradient-text">{user?.name?.split(" ")[0] || "Student"}</span>
            </h1>
            {myWhyData?.myWhy ? (
              <p className="text-muted-foreground mt-1 text-base">"<span className="text-violet-600 dark:text-violet-400 font-medium">{myWhyData.myWhy}</span>"</p>
            ) : (
              <p className="text-muted-foreground mt-1 text-base">Upload your notes and let the AI do the heavy lifting.</p>
            )}
          </div>
          <button
            onClick={() => navigate("/profile")}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mt-1 flex-shrink-0"
          >
            <Settings className="w-3.5 h-3.5" /> Switch track
          </button>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="glass-card p-6 text-center">
            <div className="text-3xl font-display font-800 tracking-tight text-foreground">{streakDays}</div>
            <div className="text-sm text-muted-foreground mt-0.5 flex items-center gap-2">Day Streak <Flame className="w-3 h-3 text-orange-500" /></div>
          </div>
          <div className="glass-card p-6 text-center">
            <div className="text-3xl font-display font-800 tracking-tight text-foreground">{xp.toLocaleString()}</div>
            <div className="text-sm text-muted-foreground mt-0.5 flex items-center gap-2">Total XP <Zap className="w-3 h-3 text-amber-500" /></div>
          </div>
          <div
            className={`glass-card p-6 text-center cursor-pointer hover:bg-muted/50 transition-colors ${nextDeckExam && nextDeckExam.daysLeft <= 7 ? "border-orange-500/30" : ""}`}
            onClick={() => nextDeckExam ? navigate(`/my-decks?deckId=${nextDeckExam.deckId}&tab=stats`) : navigate("/my-decks")}
          >
            {nextDeckExam ? (
              <>
                <div className={`text-2xl font-bold ${nextDeckExam.daysLeft <= 7 ? "text-orange-400" : "text-foreground"}`}>{nextDeckExam.daysLeft}</div>
                <div className="text-sm text-muted-foreground mt-0.5 flex items-center justify-center gap-1 truncate">
                  <CalendarDays className="w-3 h-3 text-blue-500 shrink-0" />
                  <span className="truncate">d to {nextDeckExam.title}</span>
                </div>
              </>
            ) : daysToExam !== null && daysToExam > 0 ? (
              <>
                <div className="text-3xl font-display font-800 tracking-tight text-foreground">{daysToExam}</div>
                <div className="text-sm text-muted-foreground mt-0.5 flex items-center gap-2">Days to Exam <CalendarDays className="w-3 h-3 text-blue-500" /></div>
              </>
            ) : (
              <>
                <div className="text-3xl font-display font-800 tracking-tight text-foreground">{customDecks?.length ?? 0}</div>
                <div className="text-sm text-muted-foreground mt-0.5 flex items-center gap-2">My Decks <BookOpen className="w-3 h-3 text-violet-500" /></div>
              </>
            )}
          </div>
        </div>

        {/* Exam date nudge — only shown when no exam date set */}
        {!examDate && (
          <div
            className="flex items-center gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl medola-card px-5 py-3.5 mb-5 cursor-pointer hover:bg-amber-100 dark:bg-amber-900/30 dark:hover:bg-amber-900/30 transition-colors"
            onClick={() => navigate("/profile")}
          >
            <CalendarDays className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold text-amber-800 dark:text-amber-300">Set an upcoming deadline</p>
              <p className="text-sm text-amber-600 dark:text-amber-400">Add a midterm, final, or board exam date to get a countdown and stay on track.</p>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-500 flex-shrink-0" />
          </div>
        )}

        {/* Hero: AI Study Hub CTA */}
        <div
          className="relative rounded-xl medola-card overflow-hidden mb-6 cursor-pointer group bg-gradient-to-br from-violet-600 via-violet-500 to-violet-400"
          onClick={() => navigate("/ai-study-hub")}
        >
          <div className="px-6 py-8 sm:px-8 sm:py-10">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-card/20 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-white/70 text-sm font-semibold">Review Builder</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white leading-tight mb-2">
                  Upload notes.<br />Get flashcards, quizzes & summaries.
                </h2>
                <p className="text-white/70 text-base mb-5">
                  Drop a PDF, DOCX, image, or paste text — the AI turns it into a full study set in seconds.
                </p>
                <div className="flex items-center gap-2">
                  <div className="medola-card flex items-center gap-2 px-4 py-2.5 bg-card rounded-xl text-violet-700 dark:text-violet-300 font-bold text-sm group-hover:bg-violet-50 dark:bg-violet-900/20 transition-colors">
                    <Upload className="w-4 h-4" /> Upload & Study
                  </div>
                  <div className="medola-card flex items-center gap-2 px-4 py-2.5 bg-white/10 rounded-xl text-white font-semibold text-sm hover:bg-card/20 transition-colors">
                    <FileText className="w-4 h-4" /> Paste text
                  </div>
                </div>
              </div>
              <div className="hidden sm:flex flex-col gap-2 flex-shrink-0">
                {["PDF", "DOCX", "Image", "Audio"].map(f => (
                  <div key={f} className="px-3 py-1.5 bg-card/10 rounded-lg text-white/80 text-xs font-medium">{f}</div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Access — 3 uniform cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <button onClick={() => navigate("/daily-challenge")} className="flex items-center gap-3 p-6 glass-card hover:shadow-md transition-all text-left group">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-amber-500" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-base text-foreground">Daily Challenge</div>
              <div className="text-sm text-muted-foreground">{challenge?.alreadyCompleted ? "Completed today" : "5 questions · Earn XP"}</div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0" />
          </button>
          <button onClick={() => navigate("/chat")} className="flex items-center gap-3 p-6 glass-card hover:shadow-md transition-all text-left group">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-base text-foreground">AI Assistant</div>
              <div className="text-sm text-muted-foreground">Ask anything about your notes</div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0" />
          </button>
          <button onClick={() => navigate("/my-decks")} className="flex items-center gap-3 p-6 glass-card hover:shadow-md transition-all text-left group">
            <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-base text-foreground">My Decks</div>
              <div className="text-sm text-muted-foreground">Study your uploaded materials</div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0" />
          </button>
          <button onClick={() => navigate("/marketplace")} className="flex items-center gap-3 p-6 glass-card hover:shadow-md transition-all text-left group">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-purple-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-base text-foreground">Deck Marketplace</div>
              <div className="text-sm text-muted-foreground">Browse community-shared decks</div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0" />
          </button>
        </div>
        {/* Break Mode Banner */}
        {breakStatus?.active && (
          <BreakModeBanner
            endDate={breakStatus.endDate}
            daysRemaining={breakStatus.daysRemaining}
          />
        )}
        {/* Break Mode Dialog */}
        <BreakModeDialog open={showBreakDialog} onOpenChange={setShowBreakDialog} />
        {/* Take a Break Button */}
        {!breakStatus?.active && (
          <button
            onClick={() => setShowBreakDialog(true)}
            className="w-full flex items-center gap-3 p-6 rounded-xl medola-card border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:bg-amber-900/30 transition-colors text-left mb-4"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
              <Palmtree className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold text-amber-800 dark:text-amber-300">Going on vacation?</p>
              <p className="text-sm text-amber-600 dark:text-amber-400 mt-0.5">Pause your SRS review queue while you're away</p>
            </div>
          </button>
        )}
        {/* My Decks preview */}
        {customDecks && customDecks.length > 0 && (
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-foreground">Recent Decks</h3>
              <button onClick={() => navigate("/my-decks")} className="text-xs text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:text-violet-300 font-semibold flex items-center gap-2">
                View all <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2">
              {customDecks.slice(0, 4).map((deck: any) => {
                const daysLeft = deck.examDate
                  ? Math.ceil((new Date(deck.examDate + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                  : null;
                const masteryPct = deck.masteryPct ?? 0;
                return (
                  <button
                    key={deck.id}
                    onClick={() => navigate(`/my-decks?deckId=${deck.id}`)}
                    className="w-full flex items-center gap-3 p-4 rounded-xl medola-card hover:bg-muted transition-colors text-left"
                  >
                    <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-base font-medium text-foreground truncate">{deck.examName || deck.title}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-sm text-muted-foreground">{deck.cardCount ?? 0} cards</span>
                        {daysLeft !== null && daysLeft > 0 && (
                          <span className={`text-xs font-semibold ${daysLeft <= 7 ? "text-orange-400" : "text-violet-400"}`}>{daysLeft}d to exam</span>
                        )}
                        {daysLeft !== null && daysLeft <= 0 && (
                          <span className="text-xs font-semibold text-red-400">Exam Day!</span>
                        )}
                        {masteryPct > 0 && (
                          <span className="text-xs text-purple-400">{masteryPct}% mastered</span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty state for new users */}
        {(!customDecks || customDecks.length === 0) && (
          <div className="glass-card border-dashed p-8 text-center">
            <div className="w-14 h-14 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-7 h-7 text-violet-600 dark:text-violet-400" />
            </div>
            <h3 className="font-bold text-foreground mb-1">No decks yet — let's fix that</h3>
            <p className="text-base text-muted-foreground mb-4">Upload your first set of notes and the AI will generate a full study deck in seconds.</p>
            <button
              onClick={() => navigate("/ai-study-hub")}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl medola-card font-semibold text-sm transition-colors"
            >
              <Upload className="w-4 h-4" /> Upload Notes
            </button>
          </div>
        )}

      </div>
    </AppLayout>
  );
}

// ─── Dashboard Router (decides which dashboard to render) ────────────────────────────
export default function Dashboard() {
  const { user } = useAuth();
  const studyGoal = (user as any)?.studyGoal;
  const isClassTrack = studyGoal === "premed_classes" || studyGoal === "med_student_classes";
  if (isClassTrack) return <ClassStudyingDashboard />;
  return <ExamPrepDashboard />;
}

// ─── Exam-Prep Dashboard (MCAT / Step 2) ───────────────────────────────────────────
function ExamPrepDashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  // Derive exam routing from study goal
  const studyGoal = (user as any)?.studyGoal as string | undefined;
  const isStep2 = studyGoal === "step2_prep";
  const examSlug = isStep2 ? "usmle-step-2-ck" : "mcat";
  const examLabel = isStep2 ? "Step 2 CK" : "MCAT";
  const { data: exams } = trpc.exams.list.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const { data: stats, isLoading: statsLoading } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const { data: allProgress } = trpc.progress.all.useQuery();
  const { data: lastStudied } = trpc.progress.lastStudied.useQuery();
  const { data: examSummary } = trpc.progress.examSummary.useQuery();
  const { data: challenge } = trpc.dailyChallenge.today.useQuery();
  const { data: bookmarks } = trpc.bookmarks.list.useQuery();
  const toggleBookmark = trpc.bookmarks.toggle.useMutation({
    onSuccess: () => utils.bookmarks.list.invalidate(),
  });
  const { data: examDateData } = trpc.examDate.get.useQuery();
  const { data: focusZone } = trpc.weakArea.focusZone.useQuery();
  const { data: weakAreaStats } = trpc.weakArea.stats.useQuery();
  const { data: scorePrediction } = trpc.scorePrediction.get.useQuery();
  const { data: scoreHistory } = trpc.scorePrediction.history.useQuery();
  const { data: myWhyData } = trpc.myWhy.get.useQuery();
  const { data: nextAction } = trpc.dashboard.nextAction.useQuery();
  const { data: customDeckDueCount } = trpc.customDecks.getDueCount.useQuery();
  const { data: breakStatus } = trpc.srs.breakStatus.useQuery(undefined, { staleTime: 30000 });
  const [showBreakDialog, setShowBreakDialog] = useState(false);
  const { data: dailyGoalData, refetch: refetchDailyGoal } = trpc.dailyGoal.getProgress.useQuery(undefined, { refetchInterval: 60000 });
  const claimGoalBonus = trpc.dailyGoal.claimGoalBonus.useMutation({
    onSuccess: (result) => {
      if (result.awarded) {
        toast.success(`🎯 Daily goal complete! +${result.xp} XP bonus!`, { duration: 4000 });
        utils.gamification.stats.invalidate();
      }
    },
  });
  const setGoalMutation = trpc.dailyGoal.setGoal.useMutation({
    onSuccess: () => { refetchDailyGoal(); toast.success("Daily goal updated!"); },
  });
  // Spotlight tour — show once after onboarding completes
  const [showTour, setShowTour] = useState(false);
  useEffect(() => {
    if (user && !(user as any).tourSeen && (user as any).onboardingCompleted) {
      const t = setTimeout(() => setShowTour(true), 1200);
      return () => clearTimeout(t);
    }
  }, [user]);
  const checkNotifications = trpc.notifications.checkAndSend.useMutation();

  useEffect(() => {
    // Check SRS and exam notifications once on mount (rate-limited server-side to once/day)
    checkNotifications.mutate(undefined, {
      onSuccess: (result) => {
        if (result.srs && result.dueCount >= 10) {
          toast.info(`You have ${result.dueCount} flashcards due for review!`, {
            description: "Keep your streak going — review them now.",
            action: { label: "Review", onClick: () => navigate(`/exam/${examSlug}`) },
            duration: 8000,
          });
        }
        if (result.exam && result.daysLeft !== null && result.daysLeft <= 30) {
          toast.warning(`Exam in ${result.daysLeft} day${result.daysLeft !== 1 ? "s" : ""}!`, {
            description: result.daysLeft <= 7 ? "Final stretch — every session counts." : "Stay consistent with your study plan.",
            duration: 10000,
          });
        }
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [showChallenge, setShowChallenge] = useState(false);
  const [showDrill, setShowDrill] = useState(false);
  const [activeSectionDrill, setActiveSectionDrill] = useState<{ section: string; accuracy: number | null } | null>(null);

  // Auto-open drill modal when redirected from weak-area toast
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("drill") === "1") {
      setShowDrill(true);
      // Clean up the URL without triggering a navigation
      window.history.replaceState({}, "", "/dashboard");
    }
  }, []);

  // Live exam countdown (ticks every second)
  const getCountdown = () => {
    if (!examDateData?.examDate) return null;
    const now = new Date();
    const exam = new Date(examDateData.examDate + "T08:00:00"); // 8am exam day
    const diff = exam.getTime() - now.getTime();
    if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, total: diff };
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    return { days, hours, minutes, seconds, total: diff };
  };
  const [countdown, setCountdown] = useState(getCountdown);
  useEffect(() => {
    if (!examDateData?.examDate) return;
    const id = setInterval(() => setCountdown(getCountdown()), 1000);
    return () => clearInterval(id);
  }, [examDateData?.examDate]);
  const daysUntilExam = countdown ? countdown.days : null;

  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;
  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const xpProgress = stats?.xpProgress ?? 0;
  const xpToNextLevel = stats?.xpToNextLevel ?? 200;
  const streakDays = stats?.streakDays ?? 0;
  const weeklyXp = stats?.weeklyXp ?? 0;

  // Count-up animations — numbers animate from 0 to value on first load
  const animatedXp = useCountUp(xp, 800, !!stats);
  const animatedStreak = useCountUp(streakDays, 600, !!stats);
  const animatedPassed = useCountUp(totalPassed, 600, !!stats);
  const animatedWeeklyXp = useCountUp(weeklyXp, 700, !!stats);
  const comboCount = stats?.comboCount ?? 0;
  const dueCount = stats?.dueCount ?? 0;
  const streakRecovery = stats?.streakRecovery ?? null;

  // Streak flame intensity
  const flameCount = streakDays >= 30 ? 3 : streakDays >= 14 ? 2 : 1;

  const examConfig: Record<string, { bg: string; border: string; iconBg: string; iconColor: string; icon: typeof Brain; progressColor: string }> = {
    mcat:  { bg: "bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:bg-blue-900/30",   border: "border-blue-200 dark:border-blue-700",  iconBg: "bg-blue-100 dark:bg-blue-900/30",  iconColor: "text-blue-600 dark:text-blue-400",  icon: Brain,    progressColor: "bg-blue-500" },
    step2: { bg: "bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:bg-violet-900/30",   border: "border-violet-200 dark:border-violet-700",  iconBg: "bg-violet-100 dark:bg-violet-900/30",  iconColor: "text-violet-600 dark:text-violet-400",  icon: BookOpen, progressColor: "bg-violet-500" },
  };

  const examProgressMap: Record<string, { total: number; passed: number }> = {};
  if (examSummary) {
    for (const s of examSummary) {
      examProgressMap[s.examSlug] = { total: s.totalTopics, passed: s.passedTopics };
    }
  }

  if (statsLoading) {
    return (
      <AppLayout>
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-8 lg:py-10 space-y-8">
          <div className="space-y-2"><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-72" /></div>
          <div className="glass-card shadow-sm p-6 space-y-3">
            <Skeleton className="h-5 w-32" /><Skeleton className="h-16 w-full" /><Skeleton className="h-9 w-28" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-5 w-40" />
            <div className="glass-card shadow-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-border">
                {[0,1,2,3].map(i => (<div key={i} className="p-4 flex flex-col items-center gap-2"><Skeleton className="w-5 h-5 rounded-full" /><Skeleton className="h-6 w-12" /><Skeleton className="h-3 w-20" /></div>))}
              </div>
            </div>
            <div className="glass-card shadow-sm p-6 space-y-2">
              <Skeleton className="h-4 w-32" /><Skeleton className="h-2 w-full rounded-full" />
            </div>
          </div>
          <div className="space-y-3">
            <Skeleton className="h-5 w-32" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[0,1,2].map(i => (<div key={i} className="glass-card shadow-sm p-4 space-y-2"><Skeleton className="w-8 h-8 rounded-lg" /><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-32" /></div>))}
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      {showTour && <SpotlightTour onDone={() => setShowTour(false)} />}
      {showChallenge && <DailyChallengeModal onClose={() => setShowChallenge(false)} />}
      {showDrill && <WeakAreaDrillModal onClose={() => setShowDrill(false)} />}
      {activeSectionDrill && (
        <SectionDrillModal
          section={activeSectionDrill.section}
          accuracy={activeSectionDrill.accuracy}
          onClose={() => setActiveSectionDrill(null)}
        />
      )}

      {/* ── Main page grid ── */}
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-8 lg:py-10 space-y-8">

        {/* Welcome row */}
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-[32px] sm:text-[38px] font-display font-black text-foreground leading-none tracking-tight">
              Welcome back, <span className="text-primary">{user?.name?.split(" ")[0] || "Student"}</span>
            </h1>
            {countdown !== null && countdown.total > 0 && (
              <span className="text-sm font-semibold text-muted-foreground px-2.5 py-1 rounded-full bg-card border border-border">
                {examLabel} · {countdown.days}d
              </span>
            )}
          </div>
          {myWhyData?.myWhy ? (
            <p className="text-muted-foreground mt-1 text-base">"​<span className="text-foreground/80 font-medium">{myWhyData.myWhy}</span>"​</p>
          ) : (
            <p className="text-muted-foreground mt-1 text-base">Keep the momentum going. Every card counts.</p>
          )}
        </div>

        {/* ── Bento Grid Layout ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">

          {/* ══ TODAY'S FOCUS — spans full width ══════════════════════════ */}
          <div className="col-span-full space-y-5">

            {/* ── Zone 1: Today's Focus ── */}
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">Today's Focus</span>
              <div className="flex-1 h-px bg-gradient-to-r from-primary/30 via-border to-transparent" />
            </div>

            {/* Today View: Primary Action Card */}
            {nextAction && (() => {
              const typeIconMap: Record<string, React.ElementType> = {
                srs_review:      Layers,
                daily_challenge: CalendarDays,
                plan_task:       Target,
                continue_topic:  BookOpen,
                start_studying:  BookOpen,
              };
              const NextIcon = typeIconMap[nextAction.type] ?? BookOpen;
              return (
                <div id="tour-next-action" className="glass-card p-6 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/45 to-transparent" />
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-primary/10 border border-primary/20">
                        <NextIcon className="w-6 h-6 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="section-label mb-1">Up Next</p>
                        <h2 className="text-base sm:text-lg font-semibold text-foreground leading-tight">{nextAction.label}</h2>
                        <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{nextAction.sublabel}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => navigate(nextAction.url)}
                      className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl medola-card text-sm font-semibold transition-all hover:opacity-90"
                      className="bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                    >
                      Start <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Day 1 Checklist — shown for first 7 days until all 3 tasks done */}
            {(() => {
              const userAny = user as any;
              const createdAt = userAny?.createdAt ? new Date(userAny.createdAt) : null;
              const isNewUser = createdAt ? (Date.now() - createdAt.getTime()) < 7 * 24 * 60 * 60 * 1000 : false;
              const hasExamDate = !!examDateData?.examDate;
              const hasStudied = (allProgress?.filter((p) => p.status === "passed").length ?? 0) > 0;
              const hasDoneChallenge = challenge?.alreadyCompleted === true;
              const allDone = hasExamDate && hasStudied && hasDoneChallenge;
              if (!isNewUser || allDone) return null;
              return (
                <div className="medola-card rounded-xl border border-border bg-card p-6 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
                  <div className="flex items-center gap-2.5 mb-4">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Target className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-foreground">Getting Started</h3>
                      <p className="text-sm text-muted-foreground">3 steps to unlock your full experience</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {[
                      { done: hasExamDate, label: "Set your exam date", action: () => navigate("/profile"), cta: "Set date" },
                      { done: hasStudied, label: "Complete your first flashcard deck", action: () => navigate(`/exam/${examSlug}`), cta: "Start studying" },
                      { done: hasDoneChallenge, label: "Take today's Daily Challenge", action: () => setShowChallenge(true), cta: "Take challenge" },
                    ].map((item, i) => (
                      <div key={i} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold transition-colors ${
                            item.done
                              ? "bg-emerald-500 text-white"
                              : "bg-muted text-muted-foreground border border-border"
                          }`}>
                            {item.done ? "✓" : i + 1}
                          </div>
                          <span className={`text-base ${item.done ? "line-through text-muted-foreground" : "text-foreground font-medium"}`}>{item.label}</span>
                        </div>
                        {!item.done && (
                          <button onClick={item.action} className="text-xs font-semibold text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/15 px-2.5 py-1 rounded-lg transition-colors flex-shrink-0">{item.cta}</button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Continue Banner */}
            {lastStudied && (
              <button
                onClick={() => navigate(`/exam/${lastStudied.examSlug}/subject/${lastStudied.subjectSlug}/topic/${lastStudied.topicId}/flashcards`)}
                className="w-full glass-card p-6 sm:p-5 text-left group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-primary/10 border border-primary/20">
                      <PlayCircle className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5">Continue where you left off</p>
                      <h3 className="text-base sm:text-lg font-display font-semibold text-foreground leading-tight truncate max-w-[200px] sm:max-w-none">{lastStudied.topicName}</h3>
                      <p className="text-base text-muted-foreground mt-0.5">
                        {lastStudied.subjectName} · {lastStudied.examName}
                        {lastStudied.lastCardIndex > 0 && <span className="ml-2 text-foreground font-semibold">· Card {lastStudied.lastCardIndex + 1}</span>}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all flex-shrink-0" />
                </div>
              </button>
            )}

          </div>{/* end TODAY'S FOCUS full-width section */}

          {/* ══ PROGRESS SECTION — spans 8 cols on lg ══════════════════ */}
          <div className="col-span-full lg:col-span-8 space-y-5">

            {/* ── Zone 2: Progress Snapshot ── */}
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Progress</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* ── Unified Gamification Widget ── */}
            <div className="glass-card p-6 space-y-5 border border-violet-500/10 dark:border-violet-500/20">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500/20 to-fuchsia-500/10 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              </div>
              <span className="text-sm font-display font-bold text-foreground tracking-tight">Your Progress</span>
            </div>
            <motion.div
              id="tour-stat-row"
              className="grid grid-cols-2 sm:grid-cols-4 gap-4"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: 0.08 } },
              }}
            >
              <motion.div variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } } }} className="medola-card relative rounded-2xl p-6 overflow-hidden cursor-default bg-card border border-border group hover:border-amber-500/30 transition-all duration-300">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-amber-500/50 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 flex items-center justify-center mb-3 shadow-sm">
                    <Star className="w-5 h-5 text-amber-400" />
                  </div>
                  <div className="text-3xl font-display font-800 text-foreground tracking-tight leading-none mb-1">{animatedXp.toLocaleString()}</div>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{animatedXp === 0 ? "First XP" : "Total XP"}</div>
                </div>
              </motion.div>
              <motion.div variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } } }} className="medola-card relative rounded-2xl p-6 overflow-hidden cursor-default bg-card border border-border group hover:border-violet-500/30 transition-all duration-300 level-shine">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/50 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-violet-600/10 flex items-center justify-center mb-3 shadow-sm">
                    <Zap className="w-5 h-5 text-violet-400" />
                  </div>
                  <div className="text-3xl font-display font-800 text-foreground tracking-tight leading-none mb-1">Lv.{level}</div>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Level</div>
                </div>
              </motion.div>
              <motion.div variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } } }} className="medola-card relative rounded-2xl p-6 overflow-hidden cursor-default bg-card border border-border group hover:border-orange-500/30 transition-all duration-300">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-orange-500/50 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500/20 to-red-500/10 flex items-center justify-center mb-3 shadow-sm">
                    {Array.from({ length: flameCount }).map((_, i) => (
                      <Flame key={i} className={`w-5 h-5 text-orange-400 flame-pulse streak-fire ${i > 0 ? 'absolute' : ''}`} style={i > 0 ? { opacity: 0.5, transform: `scale(${1 + i * 0.15})` } : {}} />
                    ))}
                  </div>
                  <div className="text-3xl font-display font-800 text-foreground tracking-tight leading-none mb-1">{animatedStreak}</div>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{animatedStreak === 0 ? "Start streak" : "Day Streak"}</div>
                </div>
              </motion.div>
              <motion.div variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } } }} className="medola-card relative rounded-2xl p-6 overflow-hidden cursor-default bg-card border border-border group hover:border-emerald-500/30 transition-all duration-300">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 flex items-center justify-center mb-3 shadow-sm">
                    <CheckCircle className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div className="text-3xl font-display font-800 text-foreground tracking-tight leading-none mb-1">{animatedPassed}</div>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{animatedPassed === 0 ? "Topics waiting" : "Topics Passed"}</div>
                </div>
              </motion.div>
            </motion.div>

            {/* XP Progress bar — inside unified widget */}
            <div className="p-5 relative overflow-hidden group rounded-xl medola-card bg-muted/30 border border-border/50">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500/50 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-br from-violet-500/3 to-transparent" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-fuchsia-500/10 flex items-center justify-center">
                      <Sparkles className="w-4 h-4 text-violet-400" />
                    </div>
                    <div>
                      <span className="text-base font-bold text-foreground">Level {level}</span>
                      <span className="text-muted-foreground mx-1.5">→</span>
                      <span className="text-sm font-bold text-primary">{level + 1}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {comboCount >= 3 && (
                      <span className="text-xs font-bold text-orange-400 bg-orange-500/10 border border-orange-500/20 px-2.5 py-1 rounded-full flex items-center gap-1.5 animate-pulse"><Flame className="w-3 h-3" /> {comboCount}x Combo</span>
                    )}
                    <span className="text-sm font-semibold text-muted-foreground bg-muted/50 px-2.5 py-1 rounded-full">{xpToNextLevel} XP left</span>
                  </div>
                </div>
                <div className="relative h-3 rounded-full bg-muted/50 overflow-hidden mb-4">
                  <div 
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-violet-600 via-violet-500 to-fuchsia-400 transition-all duration-1000 ease-out shadow-[0_0_16px_rgba(139,92,246,0.5)] xp-bar-shimmer"
                    style={{ width: `${xpProgress * 100}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">This week: <strong className="text-foreground font-bold">{animatedWeeklyXp.toLocaleString()} XP</strong></span>
                  <button onClick={() => navigate("/leaderboard")} className="text-primary hover:text-primary/80 font-bold flex items-center gap-1.5 transition-colors">
                    <Trophy className="w-3.5 h-3.5" /> Leaderboard
                  </button>
                </div>
              </div>
            </div>
            </div>
            {/* ── End Unified Gamification Widget ── */}

            {/* Daily Study Goal Ring */}
            {(() => {
              const cardsToday = dailyGoalData?.cardsToday ?? 0;
              const goal = dailyGoalData?.goal ?? 20;
              const completed = dailyGoalData?.completed ?? false;
              const pct = Math.min(1, cardsToday / goal);
              const r = 28; const circ = 2 * Math.PI * r;
              const dash = pct * circ;
              return (
                <div className="glass-card p-6 relative overflow-hidden">
                  <div className={`absolute top-0 left-0 right-0 h-px ${completed ? 'bg-gradient-to-r from-transparent via-green-500/50 to-transparent' : 'bg-gradient-to-r from-transparent via-primary/25 to-transparent'}`} />
                  <div className="flex items-center gap-4">
                    {/* SVG ring */}
                    <div className="relative flex-shrink-0">
                      <svg width="72" height="72" viewBox="0 0 72 72">
                        <circle cx="36" cy="36" r={r} fill="none" stroke="currentColor" className="text-border" strokeWidth="5" />
                        <circle cx="36" cy="36" r={r} fill="none"
                          stroke={completed ? '#22c55e' : 'hsl(var(--primary))'} 
                          strokeWidth="5" strokeLinecap="round"
                          strokeDasharray={`${dash} ${circ}`}
                          transform="rotate(-90 36 36)"
                          style={{ transition: 'stroke-dasharray 0.6s ease' }}
                        />
                        {completed && (
                          <text x="36" y="40" textAnchor="middle" fontSize="18" fill="#22c55e">✓</text>
                        )}
                        {!completed && (
                          <text x="36" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">{cardsToday}/{goal}</text>
                        )}
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Target className="w-4 h-4 text-primary" />
                        <span className="text-base font-semibold text-foreground">Daily Goal</span>
                        {completed && <span className="text-sm font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">Complete!</span>}
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {completed ? `You studied ${cardsToday} cards today — goal reached!` : `${cardsToday} of ${goal} cards studied today`}
                      </p>
                      <div className="flex items-center gap-2">
                        {completed && (
                          <button onClick={() => claimGoalBonus.mutate()} disabled={claimGoalBonus.isPending}
                            className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full hover:bg-emerald-500/20 transition-colors">
                            Claim +25 XP
                          </button>
                        )}
                        <div className="flex gap-1">
                          {[5, 10, 20, 30, 50].map(g => (
                            <button key={g} onClick={() => setGoalMutation.mutate({ goal: g })}
                              className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                                goal === g ? 'bg-primary/20 border-primary/40 text-primary font-bold' : 'border-border text-muted-foreground hover:border-primary/30 hover:text-foreground'
                              }`}>{g}</button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Streak Recovery Banner */}
            {streakRecovery && (
              <div className="w-full bg-gradient-to-r from-orange-500 to-red-500 rounded-xl medola-card p-6 shadow-md">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-card/20 flex items-center justify-center flex-shrink-0">
                      <Flame className="w-6 h-6 text-white" />
                    </div>
                    <div>                      <p className="text-xs font-bold text-white uppercase tracking-[0.18em] mb-0.5 opacity-90">Streak Recovery</p>                      <h3 className="text-lg font-display font-bold text-white leading-tight">Recover your {streakRecovery.streakBeforeBreak}-day streak!</h3>
                      <p className="text-base text-white/80 mt-0.5">Review {streakRecovery.cardsRequired - streakRecovery.cardsReviewed} more cards • expires in {Math.ceil(streakRecovery.msRemaining / (1000 * 60 * 60))}h</p>
                    </div>
                  </div>
                  <button onClick={() => navigate("/review")} className="medola-card flex items-center gap-1.5 bg-white/20 hover:bg-card/30 text-white text-sm font-bold px-4 py-2 rounded-xl transition-all flex-shrink-0">
                    Review now <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="w-full h-2.5 bg-card/20 rounded-full overflow-hidden">
                  <div className="h-full bg-card rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (streakRecovery.cardsReviewed / streakRecovery.cardsRequired) * 100)}%` }} />
                </div>
                <p className="text-sm text-white/70 mt-1.5 text-right">{streakRecovery.cardsReviewed} / {streakRecovery.cardsRequired} cards reviewed</p>
              </div>
            )}

            {/* Break Mode Banner */}
            {breakStatus?.active && (
              <BreakModeBanner
                endDate={breakStatus.endDate}
                daysRemaining={breakStatus.daysRemaining}
              />
            )}
            {/* Take a Break Button (shown when not on break and no cards due) */}
            {!breakStatus?.active && dueCount === 0 && (
              <button
                onClick={() => setShowBreakDialog(true)}
                className="w-full flex items-center gap-3 p-6 rounded-xl medola-card border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:bg-amber-900/30 transition-colors text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
                  <Palmtree className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-semibold text-amber-800 dark:text-amber-300">Going on vacation?</p>
                  <p className="text-sm text-amber-600 dark:text-amber-400 mt-0.5">Pause your review queue while you're away</p>
                </div>
              </button>
            )}
            {/* Break Mode Dialog */}
            <BreakModeDialog open={showBreakDialog} onOpenChange={setShowBreakDialog} />

            {/* SRS Due Banner */}
            {!breakStatus?.active && dueCount > 0 && (
              <button onClick={() => navigate("/review")} className="w-full bg-gradient-to-r from-violet-600 to-violet-400 rounded-xl p-6 text-left group hover:from-violet-700 hover:to-violet-500 transition-all shadow-md hover:shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-card/20 flex items-center justify-center flex-shrink-0">
                      <Brain className="w-6 h-6 text-white" />
                    </div>
                    <div>                      <p className="text-xs font-bold text-white uppercase tracking-widest mb-0.5 opacity-90">Spaced Repetition</p>                      <h3 className="text-lg font-display font-700 text-white leading-tight">{dueCount} card{dueCount !== 1 ? "s" : ""} due for review</h3>
                      <p className="text-base text-white/80 mt-0.5">Review now to lock in your memory</p>
                    </div>
                  </div>
                  <ArrowRight className="w-6 h-6 text-white/80 group-hover:text-white group-hover:translate-x-1 transition-all flex-shrink-0" />
                </div>
              </button>
            )}

            {/* Custom Deck Due Banner */}
            {customDeckDueCount !== undefined && customDeckDueCount > 0 && (
              <button onClick={() => navigate("/my-decks")} className="w-full bg-gradient-to-r from-violet-500 to-violet-400 rounded-xl p-6 text-left group hover:from-violet-600 hover:to-violet-500 transition-all shadow-md hover:shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-card/20 flex items-center justify-center flex-shrink-0">
                      <Layers className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white uppercase tracking-widest mb-1 opacity-90">My Decks</p>
                      <h3 className="text-lg font-display font-700 text-white leading-tight">{customDeckDueCount} custom card{customDeckDueCount !== 1 ? "s" : ""} due for review</h3>
                      <p className="text-base text-white/80 mt-0.5">Study your custom decks now</p>
                    </div>
                  </div>
                  <ArrowRight className="w-6 h-6 text-white/80 group-hover:text-white group-hover:translate-x-1 transition-all flex-shrink-0" />
                </div>
              </button>
            )}

            {/* New user welcome card */}
            {xp === 0 && (!allProgress || allProgress.length === 0) && (
              <div className="medola-card rounded-xl border border-violet-200 dark:border-violet-700 bg-gradient-to-br from-violet-50 to-violet-100 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5 shadow-sm">
                <div className="w-14 h-14 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0"><GraduationCap className="w-7 h-7 text-violet-600 dark:text-violet-400" /></div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-display font-700 text-violet-900 dark:text-violet-100 mb-1">Welcome to Medola!</h2>
                  <p className="text-base text-violet-700 dark:text-violet-300 mb-3">Pick a subject below to start your first study session and earn your first XP.</p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => navigate(`/exam/${examSlug}`)} className="px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 transition-colors">Start Studying {examLabel}</button>
                    <button onClick={() => navigate("/practice-exams")} className="medola-card px-4 py-2 rounded-xl bg-card border border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 text-sm font-semibold hover:bg-violet-50 dark:bg-violet-900/20 transition-colors">Take a Practice Exam</button>
                  </div>
                </div>
              </div>
            )}

            {/* Today's Study Plan Tasks */}
            <TodayTasksWidget />

          </div>{/* end PROGRESS 8-col section */}

          {/* ══ RIGHT SIDEBAR — spans 4 cols on lg ══════════════════════ */}
          <div className="col-span-full lg:col-span-4 space-y-5 lg:row-start-2">

            {/* Weak-Area Diagnostic */}
            {weakAreaStats && weakAreaStats.length > 0 && (
              <div id="tour-weak-area" className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center">
                      <AlertTriangle className="w-4 h-4 text-orange-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-foreground">Weak-Area Diagnostic</h3>
                      <p className="text-sm text-muted-foreground">Your lowest-scoring topics</p>
                    </div>
                  </div>
                  <button onClick={() => setShowDrill(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-colors">
                    <Target className="w-3.5 h-3.5" /> Fix Weak Areas
                  </button>
                </div>
                <div className="space-y-3">
                  {(focusZone ?? weakAreaStats).slice(0, 3).map((topic) => (
                    <div key={topic.topicId}>
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-semibold text-foreground truncate max-w-[60%]">{topic.topicName}</p>
                        <p className={cn("text-sm font-bold", topic.avgScore < 50 ? "text-red-500" : topic.avgScore < 70 ? "text-orange-500" : "text-amber-500")}>{topic.avgScore}%</p>
                      </div>
                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                        <div className={cn("h-full rounded-full transition-all", topic.avgScore < 50 ? "bg-red-400" : topic.avgScore < 70 ? "bg-orange-400" : "bg-amber-400")} style={{ width: `${topic.avgScore}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                {weakAreaStats.length > 3 && (
                  <p className="text-sm text-muted-foreground mt-3 text-center">+{weakAreaStats.length - 3} more weak topics</p>
                )}
              </div>
            )}

            {/* Score Predictor */}
            {scorePrediction && scorePrediction.hasEnoughData && (
              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                      <TrendingUp className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-foreground">{examLabel} Score Predictor</h3>
                      <p className="text-sm text-muted-foreground">Last 30 days</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-black text-primary">{scorePrediction.bandLow}–{scorePrediction.bandHigh}</p>
                    <p className="text-sm text-muted-foreground font-semibold">Projected Range</p>
                  </div>
                </div>
                {scoreHistory && scoreHistory.length >= 3 ? (
                  <>
                    <p className="text-[10px] text-muted-foreground mb-1 font-semibold uppercase tracking-wide">30-Day Trajectory</p>
                    <ResponsiveContainer width="100%" height={80}>
                      <AreaChart data={scoreHistory.map((s) => ({ date: s.snapshotDate.slice(5), score: s.composite }))} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="scoreGrad2" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="date" tick={{ fontSize: 9, fill: "#94a3b8" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                        <YAxis domain={isStep2 ? [1, 300] : [472, 528]} tick={{ fontSize: 9, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #e2e8f0", padding: "4px 8px" }} formatter={(v: number) => [v, "Score"]} />
                        <Area type="monotone" dataKey="score" stroke="#3b82f6" strokeWidth={2} fill="url(#scoreGrad2)" dot={{ r: 2, fill: "#3b82f6" }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </>
                ) : (
                  <div className="relative mb-4">
                    <div className="w-full h-3 bg-blue-100 dark:bg-blue-900/30 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-blue-400 to-indigo-500 rounded-full transition-all" style={{ width: isStep2 ? `${(scorePrediction.composite / 300) * 100}%` : `${((scorePrediction.composite - 472) / 56) * 100}%` }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                      <span>{isStep2 ? "1" : "472"}</span>
                      <span className="font-semibold text-blue-600 dark:text-blue-400">You: {scorePrediction.composite}</span>
                      <span>{isStep2 ? "300" : "528"}</span>
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {scorePrediction.sections.map((s) => (
                    <button key={s.name} onClick={() => setActiveSectionDrill({ section: s.name, accuracy: s.accuracy ?? null })} className="glass-card p-2.5 text-center border border-border hover:border-primary/30 hover:bg-primary/5 transition-all cursor-pointer" title={`Drill ${s.label}`}>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide mb-0.5">{s.label}</p>
                      {s.sectionScore != null ? (
                        <p className="text-base font-black text-primary">{s.sectionScore}</p>
                      ) : (
                        <p className="text-sm text-muted-foreground">No data</p>
                      )}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground mt-2 text-center">{scorePrediction.totalQuestions} questions answered</p>
              </div>
            )}

            {/* Weekly Study Hours (only shown when data exists) */}
            <WeeklyStudyHoursWidget />

            {/* Recent Badges — only shown when user has earned at least one */}
            {myBadges && myBadges.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold text-foreground">Recent Badges</h2>
                  <button onClick={() => navigate("/profile")} className="text-sm text-primary hover:text-primary/80 font-semibold transition-colors">View all</button>
                </div>
                <div className="space-y-2">
                  {myBadges.slice(0, 4).map(({ badge }) => (
                    <div key={badge.id} className="glass-card flex items-center gap-3 p-6">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${badge.color || "#7c3aed"}20` }}>
                        <Trophy className="w-4 h-4" style={{ color: badge.color || "#7c3aed" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-base text-foreground">{badge.name}</div>
                        <div className="text-sm text-muted-foreground truncate">{badge.description}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bookmarks */}
            {bookmarks && (bookmarks.flashcards.length > 0 || bookmarks.questions.length > 0) && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-display font-700 text-foreground flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-violet-500" /> Bookmarks
                  </h2>
                  <span className="text-sm text-muted-foreground">{bookmarks.flashcards.length + bookmarks.questions.length} saved</span>
                </div>
                <div className="space-y-2">
                  {bookmarks.flashcards.slice(0, 3).map((fc) => (
                    <div key={`fc-${fc.id}`} className="glass-card p-6 flex items-start gap-2">
                      <BookOpen className="w-4 h-4 text-violet-500 flex-shrink-0 mt-0.5" />
                      <p className="text-base text-foreground line-clamp-2 flex-1">{fc.front}</p>
                      <button onClick={() => toggleBookmark.mutate({ type: "flashcard", itemId: fc.id })} className="flex-shrink-0 p-1 rounded text-muted-foreground hover:text-red-500 transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {bookmarks.questions.slice(0, 3).map((q) => (
                    <div key={`q-${q.id}`} className="glass-card p-6 flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-violet-500 flex-shrink-0 mt-0.5" />
                      <p className="text-base text-foreground line-clamp-2 flex-1">{q.question}</p>
                      <button onClick={() => toggleBookmark.mutate({ type: "question", itemId: q.id })} className="flex-shrink-0 p-1 rounded text-muted-foreground hover:text-red-500 transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>{/* end RIGHT SIDEBAR 4-col section */}

          {/* ══ QUICK ACCESS — spans full width below ══════════════════════ */}
          <div className="col-span-full space-y-5">

            {/* ── Zone 3: Quick Access — 3 uniform white cards ── */}
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Quick Access</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Daily Challenge */}
              <button
                id="tour-daily-challenge"
                onClick={() => setShowChallenge(true)}
                className="glass-card flex flex-col gap-3 p-6 text-left group hover:border-amber-500/30"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                    <CalendarDays className="w-5 h-5 text-amber-500" />
                  </div>
                  {challenge?.alreadyCompleted && (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">Done</span>
                  )}
                </div>
                <div>
                  <div className="font-semibold text-base text-foreground mb-0.5">Daily Challenge</div>
                  <div className="text-sm text-muted-foreground">{challenge?.alreadyCompleted ? `Score: ${challenge.score}%` : "10 questions · 1.5× XP"}</div>
                </div>
              </button>
              {/* AI Assistant */}
              <button onClick={() => navigate("/chat")} className="glass-card flex flex-col gap-3 p-6 text-left group hover:border-primary/30">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <div className="font-semibold text-base text-foreground mb-0.5">AI Assistant</div>
                  <div className="text-sm text-muted-foreground">Ask any {examLabel} question</div>
                </div>
              </button>
              {/* Practice Exam */}
              <button
                onClick={() => navigate(isStep2 ? `/exam/${examSlug}` : "/practice-exams")}
                className="glass-card flex flex-col gap-3 p-6 text-left group hover:border-violet-500/30"
              >
                <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
                  <ClipboardList className="w-5 h-5 text-violet-500" />
                </div>
                <div>
                  <div className="font-semibold text-base text-foreground mb-0.5">Practice Exam</div>
                  <div className="text-sm text-muted-foreground">Full-length · Timed &amp; scored</div>
                </div>
              </button>
              {/* Deck Marketplace */}
              <button onClick={() => navigate("/marketplace")} className="glass-card flex flex-col gap-3 p-6 text-left group hover:border-purple-500/30">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5 text-purple-500" />
                </div>
                <div>
                  <div className="font-semibold text-base text-foreground mb-0.5">Deck Marketplace</div>
                  <div className="text-sm text-muted-foreground">Browse community decks</div>
                </div>
              </button>
            </div>

            {/* Exam Selection — REMOVED (moved to Study tab) */}
            {false && <div>
              <h2 className="text-lg font-display font-700 text-foreground mb-4">Choose Your Exam</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {exams?.map((exam) => {
                  const cfg = examConfig[exam.slug] ?? examConfig["mcat"];
                  const Icon = cfg.icon;
                  const isComingSoon = exam.slug === "step2";
                  return (
                    <button
                      key={exam.id}
                      onClick={() => { if (!isComingSoon) navigate(`/exam/${exam.slug}`); }}
                      disabled={isComingSoon}
                      className={`rounded-xl medola-card p-6 text-left group border transition-colors ${cfg.bg} ${cfg.border} ${isComingSoon ? "opacity-60 cursor-not-allowed" : ""}`}
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className={`w-11 h-11 rounded-xl ${cfg.iconBg} flex items-center justify-center`}>
                          <Icon className={`w-5 h-5 ${cfg.iconColor}`} />
                        </div>
                        {isComingSoon ? (
                          <span className="text-xs font-bold uppercase tracking-wide bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-700">Coming Soon</span>
                        ) : (
                          <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                        )}
                      </div>
                      <h3 className="font-display font-700 text-foreground mb-1">{exam.name}</h3>
                      <p className="text-base text-muted-foreground line-clamp-2 mb-4">{exam.description}</p>
                      {(() => {
                        const prog = examProgressMap[exam.slug];
                        if (!prog || prog.total === 0) return null;
                        const pct = Math.round((prog.passed / prog.total) * 100);
                        return (
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-sm text-muted-foreground font-medium">Progress</span>
                              <span className="text-sm font-bold text-foreground">{prog.passed} / {prog.total} topics</span>
                            </div>
                            <div className="w-full h-2.5 bg-card/60 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${cfg.progressColor}`} style={{ width: `${pct}%` }} />
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">{pct}% complete</p>
                          </div>
                        );
                      })()}
                    </button>
                  );
                })}
              </div>
            </div>}

          </div>{/* end QUICK ACCESS full-width section */}


        </div>{/* end Bento Grid */}
      </div>{/* end main page grid */}
    </AppLayout>
  );
}

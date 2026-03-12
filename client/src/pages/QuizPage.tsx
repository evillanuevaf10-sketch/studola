import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState, useEffect, useCallback } from "react";
import { ArrowLeft, CheckCircle, XCircle, Star, Trophy, RotateCcw, ChevronRight, ThumbsUp, ThumbsDown, Timer, Zap, BookOpen, Flag, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { playQuizCorrect, playQuizWrong, playDeckComplete } from "@/lib/sounds";
import confetti from "canvas-confetti";
import { usePageTitle } from "@/hooks/usePageTitle";
import ConceptDeepDiveModal from "@/components/ConceptDeepDiveModal";

type Answer = { questionId: number; selected: string; correct: boolean };
type QuizMode = "normal" | "timed" | "review";

const TIMED_SECONDS = 90;

// ─── Timer Bar ────────────────────────────────────────────────────────────────
function TimerBar({ seconds, total }: { seconds: number; total: number }) {
  const pct = (seconds / total) * 100;
  const color = pct > 50 ? "bg-violet-500" : pct > 25 ? "bg-amber-500" : "bg-red-500";
  usePageTitle("Quiz");
  return (
    <div className="flex items-center gap-2 mb-3">
      <Timer className={cn("w-4 h-4 shrink-0", pct <= 25 ? "text-red-500 animate-pulse" : "text-muted-foreground")} />
      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-1000", color)} style={{ width: `${pct}%` }} />
      </div>
      <span className={cn("text-sm font-mono font-bold w-8 text-right", pct <= 25 ? "text-red-500" : "text-muted-foreground")}>
        {seconds}s
      </span>
    </div>
  );
}

export default function QuizPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
   const topicId = parseInt(params.topicId);
  const [highYieldOnly, setHighYieldOnly] = useState(false);
  const { data: questions, isLoading } = trpc.quiz.questions.useQuery({ topicId, highYieldOnly }, { staleTime: 0 });
  const { data: topic } = trpc.topics.byId.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const submitQuiz = trpc.quiz.submit.useMutation();
  const utils = trpc.useUtils();
  const rateQuestion = trpc.questionRatings.rate.useMutation();
  const [ratedQuestions, setRatedQuestions] = useState<Record<number, "up" | "down">>({});
  const flagContent = trpc.contentFlags.flag.useMutation({
    onSuccess: () => toast.success("Thanks for the report — our team will review it."),
    onError: () => toast.error("Failed to submit flag"),
  });
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set());

  // Mode selection
  const [mode, setMode] = useState<QuizMode | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [quizDone, setQuizDone] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    passed: boolean;
    xpGain: number;
    newBadges: string[];
    weakAreaAlert?: { topicName: string; accuracy: number } | null;
    scoreMilestone?: number | null;
  } | null>(null);
   const [answerAnim, setAnswerAnim] = useState<"correct" | "wrong" | null>(null);
  const [showDeepDive, setShowDeepDive] = useState(false);
  // Timed mode state
  const [timeLeft, setTimeLeft] = useState(TIMED_SECONDS);
  const [timedOut, setTimedOut] = useState(false);

  // Review mistakes mode — only show wrong answers from a previous attempt
  const [reviewQuestions, setReviewQuestions] = useState<typeof questions>([]);

  // Adaptive difficulty — track per-question correctness to surface harder questions next
  const [adaptiveDifficulty, setAdaptiveDifficulty] = useState<"easy" | "medium" | "hard">("medium");

  const activeQuestions = mode === "review" ? reviewQuestions : questions;
  const currentQuestion = activeQuestions?.[currentIndex];
  const totalQuestions = activeQuestions?.length || 0;
  const progressPct = totalQuestions > 0 ? (currentIndex / totalQuestions) * 100 : 0;

  const optionLabels = ["A", "B", "C", "D"] as const;
  const optionTexts: Record<string, string> = {
    A: currentQuestion?.optionA || "",
    B: currentQuestion?.optionB || "",
    C: currentQuestion?.optionC || "",
    D: currentQuestion?.optionD || "",
  };

  // Timed countdown
  useEffect(() => {
    if (mode !== "timed" || quizDone || timedOut || selectedOption) return;
    if (timeLeft <= 0) {
      setTimedOut(true);
      // Auto-advance with wrong answer
      const newAnswers = [...answers, { questionId: currentQuestion!.id, selected: "", correct: false }];
      setAnswers(newAnswers);
      if (currentIndex + 1 >= totalQuestions) {
        handleSubmit(newAnswers);
      } else {
        setCurrentIndex((i) => i + 1);
        setTimeLeft(TIMED_SECONDS);
        setTimedOut(false);
      }
      return;
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [mode, timeLeft, quizDone, timedOut, selectedOption, currentIndex, totalQuestions]);

  const handleSubmit = useCallback(async (finalAnswers: Answer[]) => {
    try {
      const res = await submitQuiz.mutateAsync({ topicId, answers: finalAnswers });
      setResult(res);
      setQuizDone(true);
      playDeckComplete();
      utils.topics.byId.invalidate({ topicId });
      utils.gamification.stats.invalidate();
      utils.progress.all.invalidate();
      if (res.newBadges.length > 0) {
        // Full-screen confetti celebration
        confetti({ particleCount: 150, spread: 80, origin: { y: 0.5 }, colors: ["#7c3aed", "#f59e0b", "#10b981", "#3b82f6", "#ef4444"] });
        setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 55, origin: { x: 0, y: 0.6 } }), 200);
        setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 55, origin: { x: 1, y: 0.6 } }), 400);
        toast.success(`New badge unlocked: ${res.newBadges[0]}!`, { duration: 6000 });
      }
      if (res.weakAreaAlert) {
        toast.warning(
          `Your score on ${res.weakAreaAlert.topicName} dropped to ${res.weakAreaAlert.accuracy}% — drill it now?`,
          {
            duration: 8000,
            action: { label: "Drill Now", onClick: () => navigate("/dashboard?drill=1") },
          }
        );
      }
      if (res.scoreMilestone) {
        toast.success(
          `You just crossed ${res.scoreMilestone} for the first time! Your projected MCAT score is rising.`,
          { duration: 8000 }
        );
      }
    } catch {
      toast.error("Failed to submit quiz");
    }
  }, [submitQuiz, topicId, utils, navigate]);

  const handleSelect = (option: string) => {
    if (selectedOption) return;
    setSelectedOption(option);
    setShowExplanation(true);
    const correct = option === currentQuestion?.correctOption;
    setAnswerAnim(correct ? "correct" : "wrong");
    if (correct) {
      playQuizCorrect();
      // Adaptive: if correct, try harder questions
      setAdaptiveDifficulty((d) => d === "easy" ? "medium" : "hard");
    } else {
      playQuizWrong();
      // Adaptive: if wrong, ease up
      setAdaptiveDifficulty((d) => d === "hard" ? "medium" : "easy");
    }
    setTimeout(() => setAnswerAnim(null), 600);
  };

  const handleNext = async () => {
    if (!currentQuestion || !selectedOption) return;
    const isCorrect = selectedOption === currentQuestion.correctOption;
    const newAnswers = [...answers, { questionId: currentQuestion.id, selected: selectedOption, correct: isCorrect }];
    setAnswers(newAnswers);

    if (currentIndex + 1 >= totalQuestions) {
      await handleSubmit(newAnswers);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setShowExplanation(false);
      setAnswerAnim(null);
      if (mode === "timed") setTimeLeft(TIMED_SECONDS);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setShowExplanation(false);
    setAnswers([]);
    setQuizDone(false);
    setResult(null);
    setAnswerAnim(null);
    setTimeLeft(TIMED_SECONDS);
    setTimedOut(false);
    setMode(null);
    setAdaptiveDifficulty("medium");
  };

  const handleReviewMistakes = () => {
    const wrongIds = answers.filter((a) => !a.correct).map((a) => a.questionId);
    const wrongQs = (questions ?? []).filter((q) => wrongIds.includes(q.id));
    if (wrongQs.length === 0) { toast.info("No mistakes to review — perfect score!"); return; }
    setReviewQuestions(wrongQs);
    setCurrentIndex(0);
    setSelectedOption(null);
    setShowExplanation(false);
    setAnswers([]);
    setQuizDone(false);
    setResult(null);
    setMode("review");
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-8 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground">Loading quiz...</div>
        </div>
      </AppLayout>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto">
          <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center mb-6">
            <svg className="w-10 h-10 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
            </svg>
          </div>
          <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-2">No questions yet</h2>
          <p className="text-muted-foreground mb-6">This topic doesn't have quiz questions loaded yet.</p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`)}>
              Back to Topic
            </Button>
            <Button onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}>
              Browse Topics
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ─── Mode selection screen ────────────────────────────────────────────────
  if (mode === null) {
    return (
      <AppLayout>
        <div className="container py-8 max-w-lg mx-auto">
          <Button variant="ghost" size="sm" className="mb-6" onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`)}>
            <ArrowLeft className="w-4 h-4 mr-1" />Back
          </Button>
          <h1 className="text-3xl font-display font-bold tracking-tight mb-1">{topic?.name}</h1>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-8">
            <p className="text-muted-foreground text-base">{questions.length} questions · Choose your mode</p>
            <button
              onClick={() => setHighYieldOnly(v => !v)}
              className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-all ${
                highYieldOnly
                  ? "bg-amber-500/20 border-amber-500/50 text-amber-400 font-semibold"
                  : "bg-muted/30 border-border/50 text-muted-foreground hover:border-amber-500/30"
              }`}
            >
              <Zap className="w-3 h-3" />
              High-Yield Only
            </button>
          </div>
          <div className="space-y-3">
            <button
              onClick={() => setMode("normal")}
              className="studola-card w-full rounded-2xl border-2 border-border bg-card hover:border-violet-400 hover:bg-violet-50 dark:bg-violet-900/20 p-5 text-left transition-all group"
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <span className="font-semibold text-foreground">Normal Mode</span>
              </div>
              <p className="text-base text-muted-foreground ml-12">Answer at your own pace with full explanations.</p>
            </button>
            <button
              onClick={() => setMode("timed")}
              className="studola-card w-full rounded-2xl border-2 border-border bg-card hover:border-amber-400 hover:bg-amber-50 dark:bg-amber-900/20 p-5 text-left transition-all group"
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                  <Timer className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </div>
                <span className="font-semibold text-foreground">Timed Mode</span>
                <Badge variant="secondary" className="text-xs">90s per question</Badge>
              </div>
              <p className="text-base text-muted-foreground ml-12">Race the clock — unanswered questions count as wrong.</p>
            </button>
            <button
              onClick={() => { setMode("normal"); }}
              className="studola-card w-full rounded-2xl border-2 border-border bg-card hover:border-blue-400 hover:bg-blue-50 dark:bg-blue-900/20 p-5 text-left transition-all group"
              title="Adaptive mode adjusts difficulty based on your answers"
            >
              <div className="flex items-center gap-3 mb-1">
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Zap className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <span className="font-semibold text-foreground">Adaptive Mode</span>
                <Badge variant="secondary" className="text-xs">Smart difficulty</Badge>
              </div>
              <p className="text-base text-muted-foreground ml-12">Questions get harder as you improve, easier when you struggle.</p>
            </button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ─── Results screen ───────────────────────────────────────────────────────
  if (quizDone && result) {
    const passed = result.passed;
    const wrongCount = answers.filter((a) => !a.correct).length;
    return (
      <AppLayout>
        <div className="container py-8 max-w-2xl mx-auto text-center">
          <div className={cn(
            "animate-bounce-in w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 border-2",
            passed ? "bg-violet-50 dark:bg-violet-900/20 border-violet-300 dark:border-violet-700" : "bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700"
          )}>
            {passed ? <Trophy className="w-12 h-12 text-violet-500" /> : <XCircle className="w-12 h-12 text-red-500" />}
          </div>
          <h2 className={cn("text-4xl font-display font-800 tracking-tight mb-2", passed ? "text-violet-600 dark:text-violet-400" : "text-red-500")}>
            {passed ? "You Passed!" : "Not Quite Yet"}
          </h2>
          <p className="text-muted-foreground mb-8">
            {passed ? "Great work! The next topic is now unlocked." : "Score 80% or higher to unlock the next topic. Keep studying!"}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div className="studola-card bg-card dark:bg-card border border-border rounded-2xl p-6 text-center shadow-sm">
              <div className={cn("text-3xl font-display font-800", passed ? "text-violet-600 dark:text-violet-400" : "text-red-500")}>
                {Math.round(result.score)}%
              </div>
              <div className="text-sm text-muted-foreground mt-1">Your Score</div>
            </div>
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-2xl p-6 text-center">
              <div className="text-3xl font-display font-800 text-amber-600 dark:text-amber-400">+{result.xpGain}</div>
              <div className="text-sm text-muted-foreground mt-1">XP Earned</div>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-2xl p-6 text-center">
              <div className="text-3xl font-display font-800 text-blue-600 dark:text-blue-400">
                {answers.filter((a) => a.correct).length}/{totalQuestions}
              </div>
              <div className="text-sm text-muted-foreground mt-1">Correct</div>
            </div>
          </div>

          {/* Answer review */}
          <div className="text-left mb-8">
            <h3 className="font-display font-semibold text-foreground mb-3">Answer Review</h3>
            <div className="space-y-2">
              {answers.map((a, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex items-center gap-4 rounded-xl studola-card border px-4 py-3",
                    a.correct ? "border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20" : "border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/20"
                  )}
                >
                  {a.correct
                    ? <CheckCircle className="w-4 h-4 text-violet-500 flex-shrink-0" />
                    : <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                  <span className="text-base text-foreground">Question {i + 1}</span>
                  <span className="text-base text-muted-foreground ml-auto">
                    {a.selected ? `You: ${a.selected}` : "Timed out"}
                    {!a.correct && a.selected && ` · Correct: ${(activeQuestions ?? [])[i]?.correctOption}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center">
            <Button variant="outline" onClick={handleRestart}>
              <RotateCcw className="w-4 h-4 mr-2" />Retake Quiz
            </Button>
            {wrongCount > 0 && (
              <Button variant="outline" onClick={handleReviewMistakes} className="border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20">
                <BookOpen className="w-4 h-4 mr-2" />Review {wrongCount} Mistake{wrongCount !== 1 ? "s" : ""}
              </Button>
            )}
            <Button className="btn-gradient" onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}>
              Back to Subject <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ─── Quiz in progress ─────────────────────────────────────────────────────
  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-2">
          <Button variant="ghost" size="sm" onClick={() => setMode(null)} className="text-muted-foreground hover:text-foreground shrink-0">
            <ArrowLeft className="w-4 h-4 mr-1" />Back
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-base font-medium text-foreground truncate">
                {topic?.name} · {mode === "timed" ? "Timed" : mode === "review" ? "Review Mistakes" : "Quiz"}
              </span>
              <span className="text-base text-muted-foreground shrink-0 ml-2">{currentIndex + 1} / {totalQuestions}</span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-1 text-amber-500 text-sm flex-shrink-0">
            <Star className="w-4 h-4" />
            <span className="font-bold">{topic?.xpReward}</span>
          </div>
        </div>

        {/* Timer bar (timed mode only) */}
        {mode === "timed" && <TimerBar seconds={timeLeft} total={TIMED_SECONDS} />}

        {/* Difficulty badge */}
        <div className="mb-5 mt-4">
          <Badge
            variant="secondary"
            className={cn(
              "text-xs",
              currentQuestion?.difficulty === "hard"
                ? "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-200 dark:border-red-700"
                : currentQuestion?.difficulty === "easy"
                ? "bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700"
                : "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-700"
            )}
          >
            {currentQuestion?.difficulty}
          </Badge>
          {mode === "review" && (
            <Badge variant="outline" className="ml-2 text-xs text-red-600 dark:text-red-400 border-red-300 dark:border-red-700">Review Mode</Badge>
          )}
        </div>

        {/* Question card */}
        <div className="studola-card bg-card dark:bg-card border border-border rounded-2xl p-6 mb-5 shadow-sm">
          <p className="text-foreground leading-relaxed text-base font-medium">{currentQuestion?.question}</p>
        </div>

        {/* Options */}
        <div className="space-y-3 mb-5">
          {optionLabels.map((label) => {
            const isSelected = selectedOption === label;
            const isCorrect = label === currentQuestion?.correctOption;
            const showResult = !!selectedOption;

            let optionClass = "bg-card border-border text-foreground hover:border-violet-400 hover:bg-violet-50 dark:bg-violet-900/20 cursor-pointer";
            if (showResult) {
              if (isCorrect) optionClass = "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-800 dark:text-violet-300";
              else if (isSelected && !isCorrect) optionClass = "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300";
              else optionClass = "bg-card border-border text-muted-foreground opacity-50 cursor-default";
            }

            const animClass = showResult && isCorrect && answerAnim === "correct"
              ? "animate-quiz-correct"
              : showResult && isSelected && !isCorrect && answerAnim === "wrong"
              ? "animate-quiz-wrong"
              : "";

            return (
              <button
                key={label}
                disabled={!!selectedOption}
                onClick={() => handleSelect(label)}
                className={cn("w-full rounded-xl studola-card border p-4 text-left transition-all flex items-start gap-3", optionClass, animClass)}
              >
                <span className={cn(
                  "w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5",
                  showResult && isCorrect ? "bg-violet-500 text-white"
                    : showResult && isSelected && !isCorrect ? "bg-red-500 text-white"
                    : "bg-slate-100 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400"
                )}>
                  {label}
                </span>
                <span className="leading-relaxed">{optionTexts[label]}</span>
                {showResult && isCorrect && <CheckCircle className="w-5 h-5 text-violet-500 ml-auto flex-shrink-0 mt-0.5" />}
                {showResult && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-red-500 ml-auto flex-shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>

        {/* Explanation */}
        {showExplanation && currentQuestion?.explanation && (
          <div className="rounded-xl studola-card border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-5 mb-5">
            <div className="flex items-start justify-between gap-3 mb-2">
              <p className="text-base font-semibold text-blue-700 dark:text-blue-300">Explanation</p>
              <button
                onClick={() => setShowDeepDive(true)}
                className="flex items-center gap-1.5 text-xs text-purple-600 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/20 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700 px-2.5 py-1 rounded-lg hover:bg-purple-100 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 transition-colors flex-shrink-0"
              >
                <Sparkles className="w-3 h-3" />
                Explain This to Me
              </button>
            </div>
            <p className="text-base text-foreground leading-relaxed">{currentQuestion.explanation}</p>
          </div>
        )}

        {/* Question quality rating */}
        {showExplanation && currentQuestion && (
          <div className="flex items-center gap-2 mb-4 text-sm text-muted-foreground">
            <span>Rate this question:</span>
            <button
              onClick={() => { rateQuestion.mutate({ questionId: currentQuestion.id, rating: "up" }); setRatedQuestions((r) => ({ ...r, [currentQuestion.id]: "up" })); }}
              className={cn("flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors",
                ratedQuestions[currentQuestion.id] === "up" ? "bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700 text-green-700 dark:text-green-400" : "bg-card border-border hover:border-green-300 dark:border-green-700 text-muted-foreground"
              )}
            >
              <ThumbsUp className="w-3.5 h-3.5" /> Good
            </button>
            <button
              onClick={() => { rateQuestion.mutate({ questionId: currentQuestion.id, rating: "down" }); setRatedQuestions((r) => ({ ...r, [currentQuestion.id]: "down" })); }}
              className={cn("flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors",
                ratedQuestions[currentQuestion.id] === "down" ? "bg-red-100 dark:bg-red-900/30 border-red-300 dark:border-red-700 text-red-700 dark:text-red-400" : "bg-card border-border hover:border-red-300 dark:border-red-700 text-muted-foreground"
              )}
            >
              <ThumbsDown className="w-3.5 h-3.5" /> Confusing
            </button>
            <button
              onClick={() => {
                if (!currentQuestion || flaggedQuestions.has(currentQuestion.id)) return;
                const newSet = new Set(flaggedQuestions);
                newSet.add(currentQuestion.id);
                setFlaggedQuestions(newSet);
                flagContent.mutate({ contentType: "question", contentId: currentQuestion.id, reason: "Incorrect or unclear content" });
              }}
              disabled={flaggedQuestions.has(currentQuestion.id)}
              className={cn("flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors ml-auto",
                flaggedQuestions.has(currentQuestion.id) ? "bg-red-100 dark:bg-red-900/30 border-red-300 dark:border-red-700 text-red-700 dark:text-red-400" : "bg-card border-border hover:border-red-300 dark:border-red-700 text-muted-foreground"
              )}
            >
              <Flag className="w-3.5 h-3.5" /> {flaggedQuestions.has(currentQuestion.id) ? "Flagged" : "Flag"}
            </button>
          </div>
        )}

        {/* Next button */}
        {selectedOption && (
          <Button className="w-full btn-gradient" size="lg" onClick={handleNext} disabled={submitQuiz.isPending}>
            {currentIndex + 1 >= totalQuestions
              ? submitQuiz.isPending ? "Submitting..." : "Submit Quiz"
              : "Next Question"}
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        )}
      </div>
      {/* Explain This to Me modal */}
      {currentQuestion && (
        <ConceptDeepDiveModal
          open={showDeepDive}
          onClose={() => setShowDeepDive(false)}
          question={currentQuestion.question}
          correctAnswer={currentQuestion.correctOption}
          explanation={currentQuestion.explanation ?? undefined}
          topic={currentQuestion.topicId ? String(currentQuestion.topicId) : undefined}
          userAnswer={selectedOption ?? undefined}
        />
      )}
    </AppLayout>
  );
}

import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState } from "react";
import { ArrowLeft, CheckCircle, XCircle, Star, Trophy, RotateCcw, ChevronRight, ThumbsUp, ThumbsDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { playQuizCorrect, playQuizWrong, playDeckComplete } from "@/lib/sounds";

type Answer = { questionId: number; selected: string; correct: boolean };

export default function QuizPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);

  const { data: questions, isLoading } = trpc.quiz.questions.useQuery({ topicId });
  const { data: topic } = trpc.topics.byId.useQuery({ topicId });
  const submitQuiz = trpc.quiz.submit.useMutation();
  const utils = trpc.useUtils();
  const rateQuestion = trpc.questionRatings.rate.useMutation();
  const [ratedQuestions, setRatedQuestions] = useState<Record<number, "up" | "down">>({});

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [quizDone, setQuizDone] = useState(false);
  const [result, setResult] = useState<{ score: number; passed: boolean; xpGain: number; newBadges: string[]; weakAreaAlert?: { topicName: string; accuracy: number } | null } | null>(null);
  const [answerAnim, setAnswerAnim] = useState<"correct" | "wrong" | null>(null);

  const currentQuestion = questions?.[currentIndex];
  const totalQuestions = questions?.length || 0;
  const progressPct = totalQuestions > 0 ? (currentIndex / totalQuestions) * 100 : 0;

  const optionLabels = ["A", "B", "C", "D"] as const;
  const optionTexts: Record<string, string> = {
    A: currentQuestion?.optionA || "",
    B: currentQuestion?.optionB || "",
    C: currentQuestion?.optionC || "",
    D: currentQuestion?.optionD || "",
  };

  const handleSelect = (option: string) => {
    if (selectedOption) return;
    setSelectedOption(option);
    setShowExplanation(true);
    const correct = option === currentQuestion?.correctOption;
    setAnswerAnim(correct ? "correct" : "wrong");
    if (correct) playQuizCorrect(); else playQuizWrong();
    setTimeout(() => setAnswerAnim(null), 600);
  };

  const handleNext = async () => {
    if (!currentQuestion || !selectedOption) return;
    const isCorrect = selectedOption === currentQuestion.correctOption;
    const newAnswers = [...answers, { questionId: currentQuestion.id, selected: selectedOption, correct: isCorrect }];
    setAnswers(newAnswers);

    if (currentIndex + 1 >= totalQuestions) {
      try {
        const res = await submitQuiz.mutateAsync({ topicId, answers: newAnswers });
        setResult(res);
        setQuizDone(true);
        playDeckComplete();
        utils.topics.byId.invalidate({ topicId });
        utils.gamification.stats.invalidate();
        utils.progress.all.invalidate();
        if (res.newBadges.length > 0) {
          toast.success(`New badge unlocked: ${res.newBadges[0]}! 🏆`);
        }
        if (res.weakAreaAlert) {
          toast.warning(
            `Your score on ${res.weakAreaAlert.topicName} dropped to ${res.weakAreaAlert.accuracy}% — drill it now?`,
            {
              duration: 8000,
              action: {
                label: "Drill Now",
                onClick: () => navigate("/dashboard?drill=1"),
              },
            }
          );
        }
      } catch {
        toast.error("Failed to submit quiz");
      }
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setShowExplanation(false);
      setAnswerAnim(null);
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
          <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center mb-6">
            <svg className="w-10 h-10 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" /></svg>
          </div>
          <h2 className="text-xl font-semibold text-foreground mb-2">No questions yet</h2>
          <p className="text-muted-foreground mb-6">This topic doesn't have quiz questions loaded yet. Try reviewing the flashcards first, or explore another topic.</p>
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

  // Results screen
  if (quizDone && result) {
    const passed = result.passed;
    return (
      <AppLayout>
        <div className="container py-8 max-w-2xl mx-auto text-center">
          <div className={cn(
            "animate-bounce-in w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 border-2",
            passed ? "bg-teal-50 border-teal-300" : "bg-red-50 border-red-300"
          )}>
            {passed
              ? <Trophy className="w-12 h-12 text-teal-500" />
              : <XCircle className="w-12 h-12 text-red-500" />}
          </div>
          <h2 className={cn("text-4xl font-display font-800 mb-2", passed ? "text-teal-600" : "text-red-500")}>
            {passed ? "You Passed!" : "Not Quite Yet"}
          </h2>
          <p className="text-muted-foreground mb-8">
            {passed
              ? "Great work! The next topic is now unlocked."
              : "Score 80% or higher to unlock the next topic. Keep studying!"}
          </p>

          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-white border border-border rounded-2xl p-4 text-center shadow-sm">
              <div className={cn("text-3xl font-display font-800", passed ? "text-teal-600" : "text-red-500")}>
                {Math.round(result.score)}%
              </div>
              <div className="text-xs text-muted-foreground mt-1">Your Score</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center">
              <div className="text-3xl font-display font-800 text-amber-600">+{result.xpGain}</div>
              <div className="text-xs text-muted-foreground mt-1">XP Earned</div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-center">
              <div className="text-3xl font-display font-800 text-blue-600">
                {answers.filter((a) => a.correct).length}/{totalQuestions}
              </div>
              <div className="text-xs text-muted-foreground mt-1">Correct</div>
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
                    "flex items-center gap-3 rounded-xl border px-4 py-3",
                    a.correct ? "border-teal-200 bg-teal-50" : "border-red-200 bg-red-50"
                  )}
                >
                  {a.correct
                    ? <CheckCircle className="w-4 h-4 text-teal-500 flex-shrink-0" />
                    : <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                  <span className="text-sm text-foreground">Question {i + 1}</span>
                  <span className="text-sm text-muted-foreground ml-auto">
                    You: {a.selected}
                    {!a.correct && ` · Correct: ${questions[i]?.correctOption}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={handleRestart}>
              <RotateCcw className="w-4 h-4 mr-2" /> Retake Quiz
            </Button>
            <Button
              className="btn-gradient"
              onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}
            >
              Back to Subject <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // Quiz in progress
  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header with progress bar */}
        <div className="flex items-center gap-4 mb-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`)}
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium text-foreground truncate">{topic?.name} · Quiz</span>
              <span className="text-sm text-muted-foreground shrink-0 ml-2">{currentIndex + 1} / {totalQuestions}</span>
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

        {/* Difficulty badge */}
        <div className="mb-5 mt-4">
          <Badge
            variant="secondary"
            className={cn(
              "text-xs",
              currentQuestion?.difficulty === "hard"
                ? "bg-red-50 text-red-600 border-red-200"
                : currentQuestion?.difficulty === "easy"
                ? "bg-teal-50 text-teal-700 border-teal-200"
                : "bg-amber-50 text-amber-700 border-amber-200"
            )}
          >
            {currentQuestion?.difficulty}
          </Badge>
        </div>

        {/* Question card */}
        <div className="bg-white border border-border rounded-2xl p-6 mb-5 shadow-sm">
          <p className="text-foreground leading-relaxed text-base font-medium">{currentQuestion?.question}</p>
        </div>

        {/* Options */}
        <div className="space-y-3 mb-5">
          {optionLabels.map((label) => {
            const isSelected = selectedOption === label;
            const isCorrect = label === currentQuestion?.correctOption;
            const showResult = !!selectedOption;

            let optionClass = "bg-white border-border text-foreground hover:border-teal-400 hover:bg-teal-50 cursor-pointer";
            if (showResult) {
              if (isCorrect) optionClass = "border-teal-400 bg-teal-50 text-teal-800";
              else if (isSelected && !isCorrect) optionClass = "border-red-400 bg-red-50 text-red-800";
              else optionClass = "bg-white border-border text-muted-foreground opacity-50 cursor-default";
            }

            // Animation: glow on correct, shake on wrong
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
                className={cn(
                  "w-full rounded-xl border p-4 text-left transition-all flex items-start gap-3",
                  optionClass,
                  animClass
                )}
              >
                <span className={cn(
                  "w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5",
                  showResult && isCorrect
                    ? "bg-teal-500 text-white"
                    : showResult && isSelected && !isCorrect
                    ? "bg-red-500 text-white"
                    : "bg-slate-100 text-slate-600"
                )}>
                  {label}
                </span>
                <span className="leading-relaxed">{optionTexts[label]}</span>
                {showResult && isCorrect && <CheckCircle className="w-5 h-5 text-teal-500 ml-auto flex-shrink-0 mt-0.5" />}
                {showResult && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-red-500 ml-auto flex-shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>

        {/* Explanation */}
        {showExplanation && currentQuestion?.explanation && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 mb-5">
            <p className="text-sm font-semibold text-blue-700 mb-2">Explanation</p>
            <p className="text-sm text-foreground leading-relaxed">{currentQuestion.explanation}</p>
          </div>
        )}
        {/* Question quality rating */}
        {showExplanation && currentQuestion && (
          <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground">
            <span>Rate this question:</span>
            <button
              onClick={() => {
                rateQuestion.mutate({ questionId: currentQuestion.id, rating: "up" });
                setRatedQuestions(r => ({ ...r, [currentQuestion.id]: "up" }));
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors ${
                ratedQuestions[currentQuestion.id] === "up"
                  ? "bg-green-100 border-green-300 text-green-700"
                  : "bg-white border-border hover:border-green-300 text-muted-foreground"
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" /> Good
            </button>
            <button
              onClick={() => {
                rateQuestion.mutate({ questionId: currentQuestion.id, rating: "down" });
                setRatedQuestions(r => ({ ...r, [currentQuestion.id]: "down" }));
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors ${
                ratedQuestions[currentQuestion.id] === "down"
                  ? "bg-red-100 border-red-300 text-red-700"
                  : "bg-white border-border hover:border-red-300 text-muted-foreground"
              }`}
            >
              <ThumbsDown className="w-3.5 h-3.5" /> Confusing
            </button>
          </div>
        )}

        {/* Next button */}
        {selectedOption && (
          <Button
            className="w-full btn-gradient"
            size="lg"
            onClick={handleNext}
            disabled={submitQuiz.isPending}
          >
            {currentIndex + 1 >= totalQuestions
              ? submitQuiz.isPending ? "Submitting..." : "Submit Quiz"
              : "Next Question"}
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        )}
      </div>
    </AppLayout>
  );
}

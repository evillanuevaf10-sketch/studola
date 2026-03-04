import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState } from "react";
import { ArrowLeft, CheckCircle, XCircle, Star, Trophy, RotateCcw, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Answer = { questionId: number; selected: string; correct: boolean };

export default function QuizPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);

  const { data: questions, isLoading } = trpc.quiz.questions.useQuery({ topicId });
  const { data: topic } = trpc.topics.byId.useQuery({ topicId });
  const submitQuiz = trpc.quiz.submit.useMutation();
  const utils = trpc.useUtils();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [quizDone, setQuizDone] = useState(false);
  const [result, setResult] = useState<{ score: number; passed: boolean; xpGain: number; newBadges: string[] } | null>(null);

  const currentQuestion = questions?.[currentIndex];
  const totalQuestions = questions?.length || 0;
  const progress = totalQuestions > 0 ? ((currentIndex) / totalQuestions) * 100 : 0;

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
  };

  const handleNext = async () => {
    if (!currentQuestion || !selectedOption) return;
    const isCorrect = selectedOption === currentQuestion.correctOption;
    const newAnswers = [...answers, { questionId: currentQuestion.id, selected: selectedOption, correct: isCorrect }];
    setAnswers(newAnswers);

    if (currentIndex + 1 >= totalQuestions) {
      // Submit quiz
      try {
        const res = await submitQuiz.mutateAsync({ topicId, answers: newAnswers });
        setResult(res);
        setQuizDone(true);
        utils.topics.byId.invalidate({ topicId });
        utils.gamification.stats.invalidate();
        utils.progress.all.invalidate();
        if (res.newBadges.length > 0) {
          toast.success(`New badge unlocked: ${res.newBadges[0]}! 🏆`);
        }
      } catch {
        toast.error("Failed to submit quiz");
      }
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setShowExplanation(false);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setShowExplanation(false);
    setAnswers([]);
    setQuizDone(false);
    setResult(null);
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
        <div className="container py-8 text-center">
          <p className="text-muted-foreground">No questions available for this topic yet.</p>
          <Button className="mt-4" onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`)}>Go Back</Button>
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
          <div className={cn("w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 border", passed ? "bg-green-500/20 border-green-500/30" : "bg-red-500/20 border-red-500/30")}>
            {passed ? <Trophy className="w-12 h-12 text-green-400" /> : <XCircle className="w-12 h-12 text-red-400" />}
          </div>
          <h2 className={cn("text-4xl font-black mb-2", passed ? "gradient-text-green" : "text-red-400")}>
            {passed ? "You Passed! 🎉" : "Not Quite Yet"}
          </h2>
          <p className="text-muted-foreground mb-6">
            {passed ? "Great work! The next topic is now unlocked." : "Score 80% or higher to unlock the next topic. Keep studying!"}
          </p>

          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="glass-card p-4 text-center">
              <div className={cn("text-3xl font-black", passed ? "gradient-text-green" : "text-red-400")}>{Math.round(result.score)}%</div>
              <div className="text-xs text-muted-foreground mt-1">Your Score</div>
            </div>
            <div className="glass-card p-4 text-center stat-card-orange">
              <div className="text-3xl font-black text-yellow-400">+{result.xpGain}</div>
              <div className="text-xs text-muted-foreground mt-1">XP Earned</div>
            </div>
            <div className="glass-card p-4 text-center">
              <div className="text-3xl font-black gradient-text">{answers.filter((a) => a.correct).length}/{totalQuestions}</div>
              <div className="text-xs text-muted-foreground mt-1">Correct</div>
            </div>
          </div>

          {/* Answer review */}
          <div className="text-left mb-8">
            <h3 className="font-display font-semibold text-foreground mb-3">Answer Review</h3>
            <div className="space-y-2">
              {answers.map((a, i) => (
                <div key={i} className={cn("flex items-center gap-3 rounded-xl border px-4 py-3", a.correct ? "border-green-500/30 bg-green-500/8" : "border-red-500/30 bg-red-500/8")}>
                  {a.correct ? <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                  <span className="text-sm text-foreground">Question {i + 1}</span>
                  <span className="text-sm text-muted-foreground ml-auto">You: {a.selected} {!a.correct && `· Correct: ${questions[i]?.correctOption}`}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={handleRestart}>
              <RotateCcw className="w-4 h-4 mr-2" /> Retake Quiz
            </Button>
            <Button onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}>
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
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`)} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">{topic?.name} · Quiz</span>
              <span className="text-sm text-muted-foreground">{currentIndex + 1} / {totalQuestions}</span>
            </div>
            <Progress value={progress} className="h-1.5" />
          </div>
          <div className="flex items-center gap-1 text-yellow-400 text-sm flex-shrink-0">
            <Star className="w-4 h-4" />
            <span>{topic?.xpReward}</span>
          </div>
        </div>

        {/* Difficulty badge */}
        <div className="mb-4">
          <Badge variant="secondary" className={cn("text-xs", currentQuestion?.difficulty === "hard" ? "bg-red-500/20 text-red-400" : currentQuestion?.difficulty === "easy" ? "bg-emerald-500/20 text-emerald-400" : "bg-yellow-500/20 text-yellow-400")}>
            {currentQuestion?.difficulty}
          </Badge>
        </div>

        {/* Question */}
        <div className="glass-card p-6 mb-6 border border-purple-500/20">
          <p className="text-foreground leading-relaxed text-base font-medium">{currentQuestion?.question}</p>
        </div>

        {/* Options */}
        <div className="space-y-3 mb-6">
          {optionLabels.map((label) => {
            const isSelected = selectedOption === label;
            const isCorrect = label === currentQuestion?.correctOption;
            const showResult = !!selectedOption;

            let optionClass = "glass border-border text-foreground hover:border-purple-500/40 hover:bg-purple-500/5";
            if (showResult) {
              if (isCorrect) optionClass = "border-green-500/60 bg-green-500/10 text-green-300";
              else if (isSelected && !isCorrect) optionClass = "border-red-500/60 bg-red-500/10 text-red-300";
              else optionClass = "glass border-border text-muted-foreground opacity-50";
            }

            return (
              <button
                key={label}
                disabled={!!selectedOption}
                onClick={() => handleSelect(label)}
                className={cn("w-full rounded-xl border p-4 text-left transition-all flex items-start gap-3", optionClass, !selectedOption && "cursor-pointer")}
              >
                <span className={cn("w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5", showResult && isCorrect ? "bg-green-500 text-white" : showResult && isSelected && !isCorrect ? "bg-red-500 text-white" : "bg-secondary text-muted-foreground")}>
                  {label}
                </span>
                <span className="leading-relaxed">{optionTexts[label]}</span>
                {showResult && isCorrect && <CheckCircle className="w-5 h-5 text-emerald-400 ml-auto flex-shrink-0 mt-0.5" />}
                {showResult && isSelected && !isCorrect && <XCircle className="w-5 h-5 text-red-400 ml-auto flex-shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>

        {/* Explanation */}
        {showExplanation && currentQuestion?.explanation && (
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-5 mb-6">
            <p className="text-sm font-semibold text-blue-400 mb-2">Explanation</p>
            <p className="text-sm text-foreground leading-relaxed">{currentQuestion.explanation}</p>
          </div>
        )}

        {/* Next button */}
        {selectedOption && (
          <Button className="w-full" size="lg" onClick={handleNext} disabled={submitQuiz.isPending}>
            {currentIndex + 1 >= totalQuestions ? (submitQuiz.isPending ? "Submitting..." : "Submit Quiz") : "Next Question"}
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        )}
      </div>
    </AppLayout>
  );
}

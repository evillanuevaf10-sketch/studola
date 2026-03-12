import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle, XCircle, Star, Trophy, RotateCcw, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";
import { playQuizCorrect, playQuizWrong, playDeckComplete } from "@/lib/sounds";

const DIFFICULTY_CONFIG = {
  easy: { label: "Easy", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  medium: { label: "Medium", color: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
  hard: { label: "Hard", color: "bg-red-500/20 text-red-400 border-red-500/30" },
};

const OPTIONS = ["A", "B", "C", "D"] as const;

export default function PassageReaderPage() {
  const params = useParams<{
    examSlug: string;
    subjectSlug: string;
    topicId: string;
    passageIndex: string;
  }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);
  const passageIndex = parseInt(params.passageIndex);
  const basePath = `/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`;

  // Load passage list to get the actual passage ID from index
  const { data: passageList } = trpc.passages.list.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const passageId = passageList?.[passageIndex]?.id;

  const { data: passage, isLoading } = trpc.passages.get.useQuery(
    { passageId: passageId! },
    { enabled: passageId !== undefined }
  );

  const completeMutation = trpc.passages.complete.useMutation();
  const utils = trpc.useUtils();
  const ratePassage = trpc.passageRatings.rate.useMutation({
    onSuccess: () => toast.success("Thanks for rating!"),
  });
  const { data: communityRating } = trpc.passageRatings.counts.useQuery(
    { passageId: passageId! },
    { enabled: !!passageId }
  );
  const { data: myExistingRating } = trpc.passageRatings.myRating.useQuery(
    { passageId: passageId! },
    { enabled: !!passageId }
  );
  const [userRating, setUserRating] = useState<"easy" | "medium" | "hard" | null>(null);

  // Quiz state
  const [currentQ, setCurrentQ] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<{ selected: string; correct: boolean }[]>([]);
  const [phase, setPhase] = useState<"reading" | "questions" | "result">("reading");
  const [xpEarned, setXpEarned] = useState(0);

  const questions = passage?.questions ?? [];
  const currentQuestion = questions[currentQ];
  const totalQ = questions.length;
  const score = answers.filter((a) => a.correct).length;

  function handleSelectAnswer(opt: string) {
    if (submitted) return;
    setSelectedAnswer(opt);
  }

  function handleSubmitAnswer() {
    if (!selectedAnswer || !currentQuestion) return;
    const isCorrect = selectedAnswer === currentQuestion.correctOption;
    setSubmitted(true);
    setAnswers((prev) => [...prev, { selected: selectedAnswer, correct: isCorrect }]);
    if (isCorrect) playQuizCorrect(); else playQuizWrong();
  }

  function handleNext() {
    if (currentQ + 1 < totalQ) {
      setCurrentQ((q) => q + 1);
      setSelectedAnswer(null);
      setSubmitted(false);
    } else {
      // All questions done — submit
      const finalScore = answers.filter((a) => a.correct).length;
      completeMutation.mutate(
        { passageId: passageId!, score: finalScore, total: totalQ },
        {
          onSuccess: (data) => {
            setXpEarned(data.xpEarned);
            setPhase("result");
            playDeckComplete();
            utils.passages.list.invalidate({ topicId });
            toast.success(`+${data.xpEarned} XP earned!`, {
              description: data.perfect ? "Perfect score! Bonus XP awarded." : undefined,
            });
          },
        }
      );
    }
  }

  function handleRetry() {
    setCurrentQ(0);
    setSelectedAnswer(null);
    setSubmitted(false);
    setAnswers([]);
    setPhase("reading");
    setXpEarned(0);
  }

  const diffConfig =
    DIFFICULTY_CONFIG[(passage?.difficulty as keyof typeof DIFFICULTY_CONFIG) ?? "medium"];

  usePageTitle("Passage Practice");

  if (isLoading || !passage) {
    return (
      <AppLayout>
        <div className="container py-8 max-w-3xl mx-auto space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 w-full rounded-xl studola-card" />
          <Skeleton className="h-48 w-full rounded-xl studola-card" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-8 max-w-3xl mx-auto">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(`${basePath}/passages`)}
          className="mb-6 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Passages
        </Button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-xl font-display font-bold tracking-tight text-foreground">
                Passage {passageIndex + 1}
              </h1>
              <Badge variant="outline" className={cn("text-xs", diffConfig.color)}>
                {diffConfig.label}
              </Badge>
            </div>
            {phase === "questions" && (
              <p className="text-base text-muted-foreground">
                Question {currentQ + 1} of {totalQ}
              </p>
            )}
          </div>
        </div>

        {/* ── READING PHASE ── */}
        {phase === "reading" && (
          <div className="space-y-6">
            <div className="studola-card rounded-xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Passage</h2>
              <div className="prose prose-sm prose-invert max-w-none text-foreground leading-relaxed whitespace-pre-wrap">
                {passage.passageText}
              </div>
            </div>
            <Button className="w-full bg-amber-600 hover:bg-amber-700" onClick={() => setPhase("questions")}>
              Start Questions ({totalQ} questions)
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        )}

        {/* ── QUESTIONS PHASE ── */}
        {phase === "questions" && currentQuestion && (
          <div className="space-y-6">
            {/* Progress bar */}
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all"
                style={{ width: `${((currentQ) / totalQ) * 100}%` }}
              />
            </div>

            {/* Passage reference (collapsed) */}
            <details className="studola-card rounded-xl border border-border bg-card">
              <summary className="px-5 py-3 text-base text-muted-foreground cursor-pointer select-none hover:text-foreground">
                <FileText className="w-3.5 h-3.5 inline mr-1.5" /> View passage text
              </summary>
              <div className="px-5 pb-4 text-base text-foreground leading-relaxed whitespace-pre-wrap border-t border-border pt-4">
                {passage.passageText}
              </div>
            </details>

            {/* Question */}
            <div className="studola-card rounded-xl border border-border bg-card p-6">
              <p className="font-medium text-foreground mb-5 leading-relaxed">{currentQuestion.question}</p>
              <div className="space-y-3">
                {OPTIONS.map((opt) => {
                  const optText = currentQuestion[`option${opt}` as "optionA" | "optionB" | "optionC" | "optionD"];
                  const isSelected = selectedAnswer === opt;
                  const isCorrect = opt === currentQuestion.correctOption;
                  const showResult = submitted;

                  return (
                    <button
                      key={opt}
                      onClick={() => handleSelectAnswer(opt)}
                      disabled={submitted}
                      className={cn(
                        "w-full text-left rounded-xl studola-card border px-4 py-3 transition-all flex items-start gap-3",
                        !submitted && !isSelected && "border-border hover:border-amber-500/50 hover:bg-muted/50",
                        !submitted && isSelected && "border-amber-500 bg-amber-500/10",
                        showResult && isCorrect && "border-emerald-500 bg-emerald-500/10",
                        showResult && isSelected && !isCorrect && "border-red-500 bg-red-500/10",
                        showResult && !isSelected && !isCorrect && "border-border opacity-50"
                      )}
                    >
                      <span className={cn(
                        "w-7 h-7 rounded-full border flex items-center justify-center text-sm font-bold flex-shrink-0",
                        !submitted && isSelected ? "border-amber-500 text-amber-400 bg-amber-500/20" : "border-border text-muted-foreground",
                        showResult && isCorrect && "border-emerald-500 text-emerald-400 bg-emerald-500/20",
                        showResult && isSelected && !isCorrect && "border-red-500 text-red-400 bg-red-500/20"
                      )}>
                        {opt}
                      </span>
                      <span className={cn(
                        "text-base leading-relaxed pt-0.5",
                        showResult && isCorrect ? "text-emerald-400" : "text-foreground",
                        showResult && isSelected && !isCorrect && "text-red-400"
                      )}>
                        {optText}
                      </span>
                      {showResult && isCorrect && (
                        <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5 ml-auto" />
                      )}
                      {showResult && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5 ml-auto" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Explanation */}
              {submitted && currentQuestion.explanation && (
                <div className="mt-5 rounded-xl studola-card bg-muted/50 border border-border px-4 py-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Explanation</p>
                  <p className="text-base text-foreground leading-relaxed">{currentQuestion.explanation}</p>
                </div>
              )}
            </div>

            {/* Action buttons */}
            {!submitted ? (
              <Button
                className="w-full"
                onClick={handleSubmitAnswer}
                disabled={!selectedAnswer}
              >
                Submit Answer
              </Button>
            ) : (
              <Button
                className="w-full bg-amber-600 hover:bg-amber-700"
                onClick={handleNext}
                disabled={completeMutation.isPending}
              >
                {currentQ + 1 < totalQ ? (
                  <>Next Question <ArrowRight className="w-4 h-4 ml-2" /></>
                ) : (
                  completeMutation.isPending ? "Saving…" : "Finish Passage"
                )}
              </Button>
            )}
          </div>
        )}

        {/* ── RESULT PHASE ── */}
        {phase === "result" && (
          <div className="space-y-6">
            <div className="studola-card rounded-xl border border-border bg-card p-8 text-center">
              <div className="w-20 h-20 rounded-full bg-amber-500/20 flex items-center justify-center mx-auto mb-4">
                {score === totalQ
                  ? <Trophy className="w-10 h-10 text-amber-400" />
                  : score >= totalQ * 0.7
                    ? <CheckCircle className="w-10 h-10 text-emerald-400" />
                    : <RotateCcw className="w-10 h-10 text-muted-foreground" />
                }
              </div>
              <h2 className="text-2xl font-display font-bold tracking-tight text-foreground mb-1">
                {score === totalQ ? "Perfect Score!" : score >= totalQ * 0.7 ? "Well Done!" : "Keep Practicing"}
              </h2>
              <p className="text-muted-foreground mb-6">
                You got <strong className="text-foreground">{score} out of {totalQ}</strong> correct
                ({Math.round((score / totalQ) * 100)}%)
              </p>

              <div className="flex items-center justify-center gap-2 mb-8">
                <Star className="w-5 h-5 text-yellow-400" />
                <span className="text-lg font-bold text-yellow-400">+{xpEarned} XP</span>
                {score === totalQ && (
                  <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 ml-2">+5 Perfect Bonus!</Badge>
                )}
              </div>

              {/* Per-question summary */}
              <div className="space-y-2 text-left mb-6">
                {answers.map((a, i) => (
                  <div key={i} className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2",
                    a.correct ? "bg-emerald-500/10" : "bg-red-500/10"
                  )}>
                    {a.correct
                      ? <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    }
                    <span className="text-base text-foreground">Question {i + 1}</span>
                    <span className={cn("text-sm ml-auto", a.correct ? "text-emerald-400" : "text-red-400")}>
                      {a.correct ? "Correct" : `Wrong — correct: ${questions[i]?.correctOption}`}
                    </span>
                  </div>
                ))}
              </div>

              {/* Difficulty Rating */}
              <div className="mb-6 p-5 rounded-xl studola-card border border-border bg-slate-50 dark:bg-slate-800/30">
                <p className="text-base font-semibold text-foreground mb-3 text-center">How difficult was this passage?</p>
                <div className="flex gap-2 justify-center mb-2">
                  {(["easy", "medium", "hard"] as const).map((r) => (
                    <button key={r}
                      onClick={() => {
                        setUserRating(r);
                        ratePassage.mutate({ passageId: passageId!, rating: r });
                        utils.passageRatings.counts.invalidate({ passageId: passageId! });
                      }}
                      disabled={!!myExistingRating || !!userRating}
                      className={cn(
                        "px-4 py-2 rounded-full text-sm font-semibold border transition-all",
                        (userRating === r || myExistingRating === r)
                          ? r === "easy" ? "bg-emerald-500 text-white border-emerald-500" : r === "medium" ? "bg-amber-500 text-white border-amber-500" : "bg-red-500 text-white border-red-500"
                          : "bg-card text-foreground border-border hover:border-slate-400"
                      )}
                    >
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </button>
                  ))}
                </div>
                {communityRating && (communityRating.easy + communityRating.medium + communityRating.hard) > 0 && (
                  <p className="text-sm text-center text-muted-foreground">
                    Community: {communityRating.easy}E · {communityRating.medium}M · {communityRating.hard}H
                  </p>
                )}
              </div>

              <div className="flex gap-3 flex-wrap">
                <Button
                  variant="outline"
                  className="flex-1 min-w-[120px]"
                  onClick={() => navigate(`${basePath}/passages`)}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" /> All Passages
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 min-w-[120px] border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:bg-violet-900/20"
                  onClick={handleRetry}
                >
                  <RotateCcw className="w-4 h-4 mr-2" /> Retry
                </Button>
                {passageIndex + 1 < (passageList?.length ?? 0) && (
                  <Button
                    className="flex-1 min-w-[120px] bg-amber-600 hover:bg-amber-700"
                    onClick={() => navigate(`${basePath}/passages/${passageIndex + 1}`)}
                  >
                    Next Passage <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

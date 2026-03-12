import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, BookOpen, Brain, CheckCircle, Star, BarChart2, FileText, Lock, Trophy, Sparkles, ChevronRight, ChevronLeft, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function TopicPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);
  const { data: topicData, isLoading } = trpc.topics.byId.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const { data: flashcards } = trpc.flashcards.byTopic.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const { data: questions } = trpc.quiz.questions.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const { data: classAvg } = trpc.quiz.classAverage.useQuery({ topicId });
  const { data: history } = trpc.quiz.history.useQuery({ topicId });
  const { data: passageList } = trpc.passages.list.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const { data: segmentLb } = trpc.segments.leaderboard.useQuery({ topicId }, { enabled: !!topicId });

  const topic = topicData;
  const progress = topicData?.progress;
  const isPassed = progress?.status === "passed";
  const hasAttempted = (progress?.quizAttempts || 0) > 0;
  const passagesUnlocked = true; // Studola: always unlocked
  const passageCount = passageList?.length ?? 0;
  const completedPassages = passageList?.filter((p) => p.completion !== null).length ?? 0;

  const basePath = `/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`;

  // Swipe navigation: get sibling topics for prev/next
  const { data: allTopics } = trpc.topics.bySubject.useQuery({ subjectSlug: params.subjectSlug, examSlug: params.examSlug }, { staleTime: 10 * 60 * 1000 });
  const topicIndex = allTopics?.findIndex((t) => t.id === topicId) ?? -1;
  const prevTopic = topicIndex > 0 ? allTopics![topicIndex - 1] : null;
  const nextTopic = allTopics && topicIndex >= 0 && topicIndex < allTopics.length - 1 ? allTopics[topicIndex + 1] : null;

  usePageTitle(topicData?.name ?? "Topic");
  return (
    <AppLayout>
      <div className="container py-8">
        {/* Breadcrumb */}
        <nav className="mb-5 flex items-center gap-1.5 text-base text-muted-foreground flex-wrap">
          <button onClick={() => navigate("/dashboard")} className="hover:text-foreground transition-colors font-medium">Dashboard</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <button onClick={() => navigate(`/exam/${params.examSlug}`)} className="hover:text-foreground transition-colors font-medium">{params.examSlug.toUpperCase()}</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <button onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)} className="hover:text-foreground transition-colors font-medium">{params.subjectSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="text-foreground font-semibold">{topic?.name ?? "Topic"}</span>
        </nav>

        {/* Prev / Next topic navigation */}
        {allTopics && allTopics.length > 1 && (
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => prevTopic && navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${prevTopic.id}`)}
              disabled={!prevTopic}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl studola-card text-base font-semibold text-muted-foreground hover:text-foreground hover:bg-slate-100 dark:bg-slate-800/50 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" /> {prevTopic?.name ?? "Previous"}
            </button>
            <span className="text-sm text-muted-foreground">{topicIndex + 1} of {allTopics.length}</span>
            <button
              onClick={() => nextTopic && navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${nextTopic.id}`)}
              disabled={!nextTopic}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl studola-card text-base font-semibold text-muted-foreground hover:text-foreground hover:bg-slate-100 dark:bg-slate-800/50 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {nextTopic?.name ?? "Next"} <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-5 w-96" />
          </div>
        ) : (
          <>
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">{topic?.name}</h1>
                {isPassed && <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Passed ✓</Badge>}
              </div>
              <p className="text-muted-foreground mb-4">{topic?.description}</p>
              <div className="flex items-center gap-1.5 text-yellow-400 text-base">
                <Star className="w-4 h-4" />
                <span className="font-medium">{topic?.xpReward} XP reward</span>
              </div>
            </div>

            {/* Stats */}
            {hasAttempted && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="studola-card rounded-xl border border-border bg-card p-6 text-center">
                  <div className="text-2xl font-display font-bold text-foreground">{Math.round(progress?.bestScore || 0)}%</div>
                  <div className="text-sm text-muted-foreground mt-1">Best Score</div>
                </div>
                <div className="studola-card rounded-xl border border-border bg-card p-6 text-center">
                  <div className="text-2xl font-display font-bold text-foreground">{progress?.quizAttempts || 0}</div>
                  <div className="text-sm text-muted-foreground mt-1">Attempts</div>
                </div>
                <div className="studola-card rounded-xl border border-border bg-card p-6 text-center">
                  <div className="text-2xl font-display font-bold text-foreground">{Math.round(classAvg || 0)}%</div>
                  <div className="text-sm text-muted-foreground mt-1">Class Avg</div>
                </div>
              </div>
            )}

            {/* Study Path */}
            <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-4">Study Path</h2>

            {/* PRIMARY: Study Mode */}
            <div className="rounded-2xl border-2 border-primary/30 bg-primary/5 p-6 mb-4">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center">
                    <Zap className="w-7 h-7 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-bold text-foreground text-lg">Study Mode</h3>
                      <span className="text-sm font-semibold bg-primary text-primary-foreground rounded-full px-2.5 py-0.5">Recommended</span>
                    </div>
                    <p className="text-base text-muted-foreground">{flashcards?.length || 0} cards · Adaptive algorithm</p>
                  </div>
                </div>
              </div>
              <p className="text-base text-muted-foreground mb-4">
                The smartest way to study. Cards are introduced in batches, wrong answers go into a penalty box and repeat until mastered, and the SM-2 algorithm schedules future reviews automatically.
              </p>
              <Button
                size="lg"
                className="w-full text-base font-semibold"
                onClick={() => navigate(`${basePath}/study`)}
                disabled={!flashcards || flashcards.length === 0}
              >
                <Zap className="w-5 h-5 mr-2" />
                Start Study Mode
              </Button>
            </div>

            {/* SECONDARY: Flashcards + Quiz */}
            <div className="grid sm:grid-cols-2 gap-4 mb-8">
              {/* Flashcards */}
              <div className="studola-card rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-500/15 flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-violet-400" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground text-base">Flashcards</h3>
                    <p className="text-sm text-muted-foreground">{flashcards?.length || 0} cards</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="w-full" onClick={() => navigate(`${basePath}/flashcards`)}>
                  <BookOpen className="w-4 h-4 mr-2" />
                  Browse Cards
                </Button>
              </div>

              {/* Quiz */}
              <div className={cn("rounded-xl studola-card border bg-card p-5", isPassed ? "border-emerald-500/30" : "border-border")}>
                <div className="flex items-center gap-3 mb-3">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", isPassed ? "bg-emerald-500/15" : "bg-blue-500/15")}>
                    <Brain className={cn("w-5 h-5", isPassed ? "text-emerald-400" : "text-blue-400")} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground text-base">Quiz</h3>
                    <p className="text-sm text-muted-foreground">{questions?.length || 0} questions · 80% to pass</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className={cn("w-full", isPassed && "border-emerald-500/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:bg-emerald-900/20")}
                  onClick={() => navigate(`${basePath}/quiz`)}
                  disabled={!questions || questions.length === 0}
                >
                  <Brain className="w-4 h-4 mr-2" />
                  {isPassed ? "Retake Quiz" : hasAttempted ? "Try Again" : "Take Quiz"}
                </Button>
              </div>
            </div>

            {/* Step 3: Passages */}
            <div className={cn(
                "rounded-xl studola-card border bg-card p-6 transition-all",
                passagesUnlocked && passageCount > 0
                  ? "border-amber-500/30"
                  : "border-border opacity-70"
              )}>
                <div className="flex items-center gap-3 mb-4">
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    passagesUnlocked && passageCount > 0 ? "bg-amber-500/20" : "bg-muted"
                  )}>
                    {passagesUnlocked && passageCount > 0
                      ? <FileText className="w-6 h-6 text-amber-400" />
                      : <Lock className="w-6 h-6 text-muted-foreground" />
                    }
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-semibold text-foreground">Passages</h3>
                      <span className="text-sm text-muted-foreground bg-muted rounded-full px-2 py-0.5">Step 3</span>
                    </div>
                    <p className="text-base text-muted-foreground">
                      {passageCount > 0
                        ? `${passageCount} MCAT-style passages · Easy / Medium / Hard`
                        : "MCAT-style passages · Easy / Medium / Hard"}
                    </p>
                  </div>
                </div>
                {passagesUnlocked && passageCount > 0 && (
                  <div className="mb-3">
                    <div className="flex justify-between text-sm text-muted-foreground mb-1">
                      <span>{completedPassages} of {passageCount} passages completed</span>
                      <span>{passageCount > 0 ? Math.round((completedPassages / passageCount) * 100) : 0}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all duration-500"
                        style={{ width: `${passageCount > 0 ? (completedPassages / passageCount) * 100 : 0}%` }}
                      ></div>
                    </div>
                  </div>
                )}
                <p className="text-base text-muted-foreground mb-4">
                  {passagesUnlocked && passageCount > 0
                    ? completedPassages === passageCount && passageCount > 0
                      ? "All passages completed! Great work."
                      : "Apply your knowledge to full MCAT-style reading passages."
                    : passageCount === 0
                      ? "No passages available for this topic yet."
                      : "Pass the quiz with 80%+ to unlock passages."}
                </p>
                <Button
                  className={cn("w-full", passagesUnlocked && passageCount > 0 && "bg-amber-600 hover:bg-amber-700")}
                  onClick={() => navigate(`${basePath}/passages`)}
                  disabled={!passagesUnlocked || passageCount === 0}
                >
                  <FileText className="w-4 h-4 mr-2" />
                  {!passagesUnlocked
                    ? "Locked — Pass Quiz First"
                    : passageCount === 0
                      ? "No Passages Available"
                      : completedPassages > 0
                        ? `Continue Passages (${completedPassages}/${passageCount})`
                        : "Start Passages"}
                </Button>
              </div>

            {/* Feynman Mode CTA */}
            <div className="rounded-xl studola-card border border-purple-500/20 bg-purple-950/10 p-5 mb-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-base">Feynman Mode</p>
                  <p className="text-sm text-muted-foreground">Teach it back to an AI — earn up to +40 XP</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="border-purple-500/30 text-purple-400 hover:bg-purple-500/10 flex-shrink-0"
                onClick={() => navigate(`/feynman/${topicId}`)}
              >
                Try It
              </Button>
            </div>

            {/* Topic Segment Leaderboard */}
            {segmentLb && segmentLb.length > 0 && (
              <div className="mb-8">
                <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-4 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" /> Topic Leaderboard
                </h2>
                <div className="space-y-2">
                  {segmentLb.slice(0, 5).map((entry, idx) => (
                    <div key={entry.userId} className={cn(
                      "flex items-center gap-3 p-4 rounded-xl studola-card border",
                      idx === 0 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700" : idx === 1 ? "bg-slate-100 dark:bg-slate-800/50 border-slate-300 dark:border-slate-700" : idx === 2 ? "bg-orange-50 dark:bg-orange-900/20 border-orange-300 dark:border-orange-700" : "bg-card border-border"
                    )}>
                      <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-black",
                        idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-slate-400 text-white" : idx === 2 ? "bg-orange-500 text-white" : "bg-slate-100 dark:bg-slate-800/50 text-muted-foreground"
                      )}>{idx + 1}</div>
                      <p className="flex-1 text-base font-semibold text-foreground truncate">{entry.userName ?? "Unknown"}</p>
                      <p className="text-base font-bold text-violet-600 dark:text-violet-400">{Math.round(entry.accuracy)}%</p>
                      <p className="text-sm text-muted-foreground">{entry.totalQuestions} Qs</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quiz History */}
            {history && history.length > 0 && (
              <div>
                <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-4">Quiz History</h2>
                <div className="space-y-2">
                  {history.slice(0, 5).map((attempt) => (
                    <div key={attempt.id} className="studola-card flex items-center gap-5 rounded-xl border border-border bg-card px-5 py-3">
                      <div className={cn("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0", attempt.passed ? "bg-emerald-500/20" : "bg-red-500/20")}>
                        {attempt.passed ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <BarChart2 className="w-4 h-4 text-red-400" />}
                      </div>
                      <div className="flex-1">
                        <span className="font-medium text-foreground">{Math.round(attempt.score)}%</span>
                        <span className="text-muted-foreground text-base ml-2">{attempt.passed ? "Passed" : "Not passed"}</span>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {new Date(attempt.completedAt).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

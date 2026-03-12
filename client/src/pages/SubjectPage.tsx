import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Lock, CheckCircle, PlayCircle, Star, Swords, Trophy, Crown, TrendingUp, Flame, ChevronRight, Shuffle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function SubjectPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string }>();
  const [, navigate] = useLocation();
  const { data: subject } = trpc.subjects.bySlug.useQuery({ slug: params.subjectSlug, examSlug: params.examSlug }, { staleTime: 10 * 60 * 1000 });
  const { data: topics, isLoading } = trpc.topics.bySubject.useQuery({ subjectSlug: params.subjectSlug, examSlug: params.examSlug }, { staleTime: 10 * 60 * 1000 });

  const subjectId = subject?.id;
  const { data: passageCompletion } = trpc.passages.completionBySubject.useQuery(
    { subjectId: subjectId! },
    { enabled: !!subjectId }
  );
  const { data: bossBattleLb } = trpc.bossBattleLeaderboard.bySubject.useQuery(
    { subjectId: subjectId! },
    { enabled: !!subjectId }
  );
  const { data: masteryCrowns } = trpc.crowns.mine.useQuery(undefined, { enabled: !!subjectId });
  const [lbTab, setLbTab] = useState<"topScore" | "mostDedicated">("topScore");
  const { data: twoTierLb } = trpc.subjectLeaderboard.twoTier.useQuery(
    { subjectId: subjectId! },
    { enabled: !!subjectId }
  );
  const subjectCrowned = masteryCrowns?.find((c) => c.subjectId === subjectId && c.crowned);
  // Boss Battle unlocks when: 50% topics passed AND all passages completed for passed topics
  const topicsWithPassages = passageCompletion?.filter((p) => p.totalCount > 0) ?? [];
  const allPassagesCompleted = topicsWithPassages.length === 0 || topicsWithPassages.every((p) => p.completedCount >= p.totalCount);
  const passedCount = topics?.filter((t) => t.status === "passed").length || 0;
  const totalCount = topics?.length || 0;
  const progressPct = totalCount > 0 ? (passedCount / totalCount) * 100 : 0;

  usePageTitle("Subject");
  return (
    <AppLayout>
      <div className="container py-8 max-w-3xl mx-auto">
        {/* Breadcrumb */}
        <nav className="mb-5 flex items-center gap-1.5 text-base text-muted-foreground flex-wrap">
          <button onClick={() => navigate("/dashboard")} className="hover:text-foreground transition-colors font-medium">Dashboard</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <button onClick={() => navigate(`/exam/${params.examSlug}`)} className="hover:text-foreground transition-colors font-medium">{params.examSlug.toUpperCase()}</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="text-foreground font-semibold">{subject?.name ?? params.subjectSlug}</span>
        </nav>

        {/* Subject header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">{subject?.name}</h1>
            {subjectCrowned && (
              <span className="flex items-center gap-1 text-sm px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-700 font-semibold">
                <Crown className="w-4 h-4" /> Mastered
              </span>
            )}
          </div>
          <p className="text-muted-foreground mb-5 text-base">{subject?.description}</p>
          {totalCount > 0 && (
            <div className="studola-card bg-card border border-border rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-base font-semibold text-foreground">Subject Progress</span>
                <span className="text-sm font-semibold text-primary">{passedCount} / {totalCount} topics passed</span>
              </div>
              <div className="w-full h-1.5 bg-border rounded-full overflow-hidden">
                <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${progressPct}%` }} />
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {progressPct < 100
                  ? `${Math.round(progressPct)}% complete — keep going!`
                  : "Subject complete!"}
              </p>
            </div>
          )}
        </div>

          {/* Boss Battle Global Leaderboard */}
        {bossBattleLb && bossBattleLb.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-display font-700 text-foreground mb-3 flex items-center gap-2">
              <Swords className="w-5 h-5 text-red-500" /> Boss Battle Top Scores
            </h2>
            <div className="space-y-2">
              {bossBattleLb.slice(0, 5).map((entry, idx) => (
                <div key={entry.userId} className={cn(
                  "flex items-center gap-3 p-4 rounded-xl studola-card border",
                  idx === 0 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700" : idx === 1 ? "bg-slate-100 dark:bg-slate-800/50 border-slate-300 dark:border-slate-700" : idx === 2 ? "bg-orange-50 dark:bg-orange-900/20 border-orange-300 dark:border-orange-700" : "bg-card border-border"
                )}>
                  <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-black",
                    idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-slate-400 text-white" : idx === 2 ? "bg-orange-500 text-white" : "bg-slate-100 dark:bg-slate-800/50 text-muted-foreground"
                  )}>{idx + 1}</div>
                  <p className="flex-1 text-base font-semibold text-foreground truncate">{entry.name ?? "Unknown"}</p>
                  <p className="text-base font-bold text-red-600 dark:text-red-400">{entry.score} pts</p>
                  <p className="text-sm text-muted-foreground">Lv {entry.level}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Two-tier Subject Leaderboard */}
        {twoTierLb && (twoTierLb.topScore.length > 0 || twoTierLb.mostDedicated.length > 0) && (
          <div className="mb-8">
            <h2 className="text-lg font-display font-700 text-foreground mb-3 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-blue-500" /> Subject Leaderboard
            </h2>
            <div className="flex gap-2 mb-3">
              <button
                onClick={() => setLbTab("topScore")}
                className={cn("px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors",
                  lbTab === "topScore" ? "bg-blue-600 text-white border-blue-600" : "bg-card text-muted-foreground border-border hover:border-blue-300 dark:border-blue-700")}
              >
                <Trophy className="w-3 h-3 inline mr-1" />Top Score
              </button>
              <button
                onClick={() => setLbTab("mostDedicated")}
                className={cn("px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors",
                  lbTab === "mostDedicated" ? "bg-orange-500 text-white border-orange-500" : "bg-card text-muted-foreground border-border hover:border-orange-300 dark:border-orange-700")}
              >
                <Flame className="w-3 h-3 inline mr-1" />Most Dedicated
              </button>
            </div>
            <div className="space-y-2">
              {(lbTab === "topScore" ? twoTierLb.topScore : twoTierLb.mostDedicated).slice(0, 5).map((entry, idx) => (
                <div key={entry.userId} className={cn(
                  "flex items-center gap-3 p-4 rounded-xl studola-card border",
                  idx === 0 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700" : idx === 1 ? "bg-slate-100 dark:bg-slate-800/50 border-slate-300 dark:border-slate-700" : idx === 2 ? "bg-orange-50 dark:bg-orange-900/20 border-orange-300 dark:border-orange-700" : "bg-card border-border"
                )}>
                  <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-black",
                    idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-slate-400 text-white" : idx === 2 ? "bg-orange-500 text-white" : "bg-slate-100 dark:bg-slate-800/50 text-muted-foreground"
                  )}>{idx + 1}</div>
                  <p className="flex-1 text-base font-semibold text-foreground truncate">{(entry as { userName?: string | null }).userName ?? "Unknown"}</p>
                  {lbTab === "topScore" ? (
                    <p className="text-base font-bold text-blue-600 dark:text-blue-400">{Math.round((entry as { bestScore?: number }).bestScore ?? 0)}%</p>
                  ) : (
                    <p className="text-base font-bold text-orange-600 dark:text-orange-400">{(entry as { totalAnswered?: number }).totalAnswered ?? 0} Qs</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <h2 className="text-lg font-semibold text-foreground mb-4">Topics</h2>
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl studola-card" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {topics?.map((topic, index) => {
              const isLocked = topic.status === "locked";
              const isPassed = topic.status === "passed";
              const isUnlocked = topic.status === "unlocked" || topic.status === "in_progress";

              return (
                <button
                  key={topic.id}
                  disabled={isLocked}
                  onClick={() =>
                    !isLocked &&
                    navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${topic.id}`)
                  }
                  className={cn(
                    "w-full bg-card border rounded-xl studola-card p-5 text-left transition-all shadow-sm",
                    isLocked
                      ? "opacity-50 cursor-not-allowed border-border"
                      : isPassed
                      ? "bg-violet-50 dark:bg-violet-900/30 border-violet-200 dark:border-violet-700/80 hover:bg-violet-50 dark:bg-violet-900/20 hover:border-violet-200 dark:border-violet-700"
                      : "hover:bg-slate-50 dark:bg-slate-800/30 hover:border-slate-300 dark:border-slate-700"
                  )}
                >
                  <div className="flex items-center gap-4">
                    {/* Step indicator */}
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-sm",
                        isPassed
                          ? "bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-700"
                          : isUnlocked
                          ? "bg-gradient-to-br from-violet-500 to-violet-400 text-white"
                          : "bg-slate-100 dark:bg-slate-800/50 text-slate-400 border border-slate-200 dark:border-slate-700"
                      )}
                    >
                      {isPassed ? (
                        <CheckCircle className="w-5 h-5" />
                      ) : isLocked ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        index + 1
                      )}
                    </div>

                      <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <h3 className="font-semibold text-foreground">{topic.name}</h3>
                        {isPassed && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 font-semibold">
                            Passed ✓
                          </span>
                        )}
                        {isLocked && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800/50 text-slate-500 font-semibold">
                            Locked
                          </span>
                        )}

                      </div>
                      <p className="text-base text-muted-foreground line-clamp-1">{topic.description}</p>
                      {!isLocked && (
                        <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                          {topic.bestScore > 0 && (
                            <span className="text-violet-600 dark:text-violet-400 font-semibold">
                              Best: {Math.round(topic.bestScore)}%
                            </span>
                          )}
                          {topic.quizAttempts > 0 && (
                            <span>
                              {topic.quizAttempts} attempt{topic.quizAttempts !== 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="flex items-center gap-1 text-amber-500">
                        <Star className="w-3.5 h-3.5" />
                        <span className="text-sm font-bold">{topic.xpReward}</span>
                      </div>
                      {!isLocked && (
                        <PlayCircle className="w-5 h-5 text-violet-500" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Boss Battle + Interleaved Study — below topic list */}
        {subject && (
          <div className="mt-6 space-y-3">
            <h2 className="text-lg font-semibold text-foreground mb-2">Advanced Practice</h2>
            {/* Boss Battle */}
            <button
              onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/boss-battle`)}
              disabled={progressPct < 50 || !allPassagesCompleted}
              className={cn(
                "w-full bg-card border rounded-xl studola-card p-4 text-left transition-all shadow-sm flex items-center gap-4",
                progressPct >= 50 && allPassagesCompleted
                  ? "border-border hover:shadow-md hover:-translate-y-0.5"
                  : "border-border opacity-50 cursor-not-allowed"
              )}
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Swords className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-foreground text-base">Boss Battle</p>
                <p className="text-sm text-muted-foreground">
                  {progressPct < 50
                    ? `Complete 50% of topics to unlock (${Math.round(progressPct)}% done)`
                    : !allPassagesCompleted
                    ? "Complete all passages for each passed topic to unlock"
                    : "30-question mega-quiz · 400+ XP reward"}
                </p>
              </div>
              {progressPct >= 50 && allPassagesCompleted && (
                <div className="text-amber-500 font-semibold text-sm flex items-center gap-2">
                  <Trophy className="w-4 h-4" /> 400+ XP
                </div>
              )}
            </button>
            {/* Mixed Review (Interleaved Study) */}
            <button
              onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/interleaved`)}
              className="studola-card w-full bg-card border border-border rounded-xl p-4 text-left hover:shadow-md hover:-translate-y-0.5 transition-all shadow-sm flex items-center gap-4"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Shuffle className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-foreground text-base">Mixed Review</p>
                <p className="text-sm text-muted-foreground">Mix cards from all unlocked topics in one shuffled session</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

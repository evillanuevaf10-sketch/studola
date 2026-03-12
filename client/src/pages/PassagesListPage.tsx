import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, FileText, CheckCircle, Lock, ChevronRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const DIFFICULTY_CONFIG = {
  easy: { label: "Easy", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", bar: "bg-emerald-500" },
  medium: { label: "Medium", color: "bg-amber-500/20 text-amber-400 border-amber-500/30", bar: "bg-amber-500" },
  hard: { label: "Hard", color: "bg-red-500/20 text-red-400 border-red-500/30", bar: "bg-red-500" },
};

export default function PassagesListPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);

  const { data: topicData, isLoading: topicLoading } = trpc.topics.byId.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const { data: passages, isLoading: passagesLoading } = trpc.passages.list.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });

  // Collect all passage IDs to fetch community ratings
  const passageIds = passages?.map((p) => p.id) ?? [];
  const { data: allRatings } = trpc.passageRatings.batchCounts.useQuery(
    { passageIds },
    { enabled: passageIds.length > 0 }
  );

  const basePath = `/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`;
  const isLoading = topicLoading || passagesLoading;

  const completedCount = passages?.filter((p) => p.completion !== null).length ?? 0;
  const totalCount = passages?.length ?? 0;

  usePageTitle("CARS Passages");
  return (
    <AppLayout>
      <div className="container py-8 max-w-3xl mx-auto">
        {/* Breadcrumb */}
        <nav className="mb-5 flex items-center gap-1.5 text-base text-muted-foreground flex-wrap">
          <button onClick={() => navigate("/dashboard")} className="hover:text-foreground transition-colors font-medium">Dashboard</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <button onClick={() => navigate(`/exam/${params.examSlug}`)} className="hover:text-foreground transition-colors font-medium">{params.examSlug.toUpperCase()}</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <button onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)} className="hover:text-foreground transition-colors font-medium">{params.subjectSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <button onClick={() => navigate(basePath)} className="hover:text-foreground transition-colors font-medium">{topicData?.name ?? "Topic"}</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="text-foreground font-semibold">Passages</span>
        </nav>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-5 w-96" />
            <div className="space-y-3 mt-6">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl studola-card" />)}
            </div>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">Passages</h1>
                  <p className="text-base text-muted-foreground">{topicData?.name}</p>
                </div>
              </div>
              {totalCount > 0 && (
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all"
                      style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="text-base text-muted-foreground whitespace-nowrap">
                    {completedCount} / {totalCount} completed
                  </span>
                </div>
              )}
            </div>

            {!passages || passages.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-lg font-medium">No passages available for this topic yet.</p>
                <p className="text-base mt-2">Check back soon — we're adding more content regularly.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {passages.map((passage, index) => {
                  const config = DIFFICULTY_CONFIG[passage.difficulty as keyof typeof DIFFICULTY_CONFIG] ?? DIFFICULTY_CONFIG.medium;
                  const isCompleted = passage.completion !== null;
                  const ratingCounts = allRatings?.[passage.id];
                  const totalRatings = ratingCounts ? ratingCounts.easy + ratingCounts.medium + ratingCounts.hard : 0;
                  const communityLabel = totalRatings > 0
                    ? (ratingCounts!.hard > ratingCounts!.easy && ratingCounts!.hard > ratingCounts!.medium ? "Hard" :
                       ratingCounts!.easy > ratingCounts!.medium ? "Easy" : "Medium")
                    : null;
                  const pct = isCompleted
                    ? Math.round((passage.completion!.score / passage.completion!.total) * 100)
                    : null;

                  return (
                    <button
                      key={passage.id}
                      onClick={() => navigate(`${basePath}/passages/${index}`)}
                      className={cn(
                        "w-full text-left rounded-xl studola-card border bg-card p-6 transition-all hover:border-amber-500/40 hover:bg-card/80 group",
                        isCompleted ? "border-emerald-500/30" : "border-border"
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 flex-1 min-w-0">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5",
                            isCompleted ? "bg-emerald-500/20" : "bg-muted"
                          )}>
                            {isCompleted
                              ? <CheckCircle className="w-5 h-5 text-emerald-400" />
                              : <span className="text-base font-bold text-muted-foreground">{index + 1}</span>
                            }
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="font-display font-semibold text-foreground">
                                Passage {index + 1}
                              </span>
                              <Badge variant="outline" className={cn("text-xs", config.color)}>
                                {config.label}
                              </Badge>
                              {communityLabel && (
                                <Badge variant="outline" className="text-xs bg-slate-100 dark:bg-slate-800/50 text-slate-500 border-slate-200 dark:border-slate-700">
                                  <Users className="w-3 h-3 inline mr-0.5" /> {communityLabel}
                                </Badge>
                              )}
                              {isCompleted && (
                                <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                                  {pct}% · {passage.completion!.score}/{passage.completion!.total} correct
                                </Badge>
                              )}
                            </div>
                            <p className="text-base text-muted-foreground line-clamp-2">
                              {passage.passageText.slice(0, 150).trim()}…
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0 mt-1" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

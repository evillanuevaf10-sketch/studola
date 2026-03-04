import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Lock, CheckCircle, PlayCircle, Star, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function SubjectPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string }>();
  const [, navigate] = useLocation();
  const { data: subject } = trpc.subjects.bySlug.useQuery({ slug: params.subjectSlug, examSlug: params.examSlug });
  const { data: topics, isLoading } = trpc.topics.bySubject.useQuery({ subjectSlug: params.subjectSlug, examSlug: params.examSlug });

  const passedCount = topics?.filter((t) => t.status === "passed").length || 0;
  const totalCount = topics?.length || 0;
  const progressPct = totalCount > 0 ? (passedCount / totalCount) * 100 : 0;

  return (
    <AppLayout>
      <div className="container py-8">
        <button
          onClick={() => navigate(`/exam/${params.examSlug}`)}
          className="mb-6 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {params.examSlug.toUpperCase()}
        </button>

        <div className="mb-8">
          <h1 className="text-3xl font-black text-foreground mb-2 gradient-text">{subject?.name}</h1>
          <p className="text-muted-foreground mb-4 text-sm">{subject?.description}</p>
          {totalCount > 0 && (
            <div className="flex items-center gap-3">
              <div className="flex-1 xp-bar max-w-xs">
                <div className="xp-bar-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <span className="text-sm text-muted-foreground font-semibold">
                {passedCount}/{totalCount} passed
              </span>
            </div>
          )}
        </div>

        <h2 className="text-xl font-bold text-foreground mb-4">Topics</h2>
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl bg-secondary/60" />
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
                    "w-full glass-card p-5 text-left transition-all",
                    isLocked
                      ? "opacity-40 cursor-not-allowed"
                      : isPassed
                      ? "border-green-500/30 hover:border-green-400/50 cursor-pointer"
                      : "hover:border-purple-500/40 cursor-pointer"
                  )}
                >
                  <div className="flex items-center gap-4">
                    {/* Step indicator */}
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-black text-sm",
                        isPassed
                          ? "bg-green-500/20 text-green-400 border border-green-500/30"
                          : isUnlocked
                          ? "btn-gradient text-white"
                          : "bg-secondary text-muted-foreground"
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
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="font-bold text-foreground">{topic.name}</h3>
                        {isPassed && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 font-semibold">
                            Passed ✓
                          </span>
                        )}
                        {isLocked && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground font-semibold">
                            Locked
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">{topic.description}</p>
                      {!isLocked && (
                        <div className="flex items-center gap-4 mt-1.5 text-xs text-muted-foreground">
                          {topic.bestScore > 0 && (
                            <span className="text-green-400 font-semibold">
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
                      <div className="flex items-center gap-1 text-yellow-400">
                        <Star className="w-3.5 h-3.5" />
                        <span className="text-sm font-bold">{topic.xpReward}</span>
                      </div>
                      {!isLocked && (
                        <PlayCircle className="w-5 h-5 text-purple-400 group-hover:text-purple-300" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

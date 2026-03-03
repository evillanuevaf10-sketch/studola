import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Lock, CheckCircle, PlayCircle, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function SubjectPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string }>();
  const [, navigate] = useLocation();
  const { data: subject } = trpc.subjects.bySlug.useQuery({ slug: params.subjectSlug, examSlug: params.examSlug });
  const { data: topics, isLoading } = trpc.topics.bySubject.useQuery({ subjectSlug: params.subjectSlug, examSlug: params.examSlug });

  const passedCount = topics?.filter((t) => t.status === "passed").length || 0;
  const totalCount = topics?.length || 0;

  return (
    <AppLayout>
      <div className="container py-8">
        <Button variant="ghost" size="sm" onClick={() => navigate(`/exam/${params.examSlug}`)} className="mb-6 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to {params.examSlug.toUpperCase()}
        </Button>

        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold text-foreground mb-2">{subject?.name}</h1>
          <p className="text-muted-foreground mb-4">{subject?.description}</p>
          {totalCount > 0 && (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden max-w-xs">
                <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${(passedCount / totalCount) * 100}%` }} />
              </div>
              <span className="text-sm text-muted-foreground">{passedCount}/{totalCount} passed</span>
            </div>
          )}
        </div>

        <h2 className="text-xl font-display font-semibold text-foreground mb-4">Topics</h2>
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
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
                  onClick={() => !isLocked && navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${topic.id}`)}
                  className={cn(
                    "w-full rounded-xl border bg-card p-5 text-left transition-all",
                    isLocked ? "opacity-50 cursor-not-allowed border-border" : "card-hover border-border hover:border-primary/40",
                    isPassed && "border-emerald-500/30 bg-emerald-500/5"
                  )}
                >
                  <div className="flex items-center gap-4">
                    {/* Step indicator */}
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-display font-bold text-sm",
                      isPassed ? "bg-emerald-500/20 text-emerald-400" : isUnlocked ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                    )}>
                      {isPassed ? <CheckCircle className="w-5 h-5" /> : isLocked ? <Lock className="w-4 h-4" /> : index + 1}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-display font-semibold text-foreground">{topic.name}</h3>
                        {isPassed && <Badge variant="secondary" className="text-xs bg-emerald-500/20 text-emerald-400 border-emerald-500/30">Passed</Badge>}
                        {isLocked && <Badge variant="secondary" className="text-xs">Locked</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">{topic.description}</p>
                      {!isLocked && (
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          {topic.bestScore > 0 && <span>Best: {Math.round(topic.bestScore)}%</span>}
                          {topic.quizAttempts > 0 && <span>{topic.quizAttempts} attempt{topic.quizAttempts !== 1 ? "s" : ""}</span>}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="flex items-center gap-1 text-yellow-400 text-sm">
                        <Star className="w-3.5 h-3.5" />
                        <span className="font-medium">{topic.xpReward}</span>
                      </div>
                      {!isLocked && <PlayCircle className="w-5 h-5 text-muted-foreground" />}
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

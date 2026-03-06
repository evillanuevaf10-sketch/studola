import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";

function masteryColor(score: number, status: string): string {
  if (status === "locked") return "bg-gray-100 text-gray-400 border-gray-200";
  if (status === "unlocked" && score === 0) return "bg-slate-100 text-slate-500 border-slate-200";
  if (score >= 90) return "bg-emerald-500 text-white border-emerald-600";
  if (score >= 75) return "bg-green-400 text-white border-green-500";
  if (score >= 60) return "bg-lime-400 text-white border-lime-500";
  if (score >= 45) return "bg-yellow-400 text-gray-900 border-yellow-500";
  if (score >= 30) return "bg-orange-400 text-white border-orange-500";
  return "bg-red-400 text-white border-red-500";
}

function masteryLabel(score: number, status: string): string {
  if (status === "locked") return "Locked";
  if (status === "unlocked" && score === 0) return "Not started";
  if (score >= 90) return "Mastered";
  if (score >= 75) return "Strong";
  if (score >= 60) return "Good";
  if (score >= 45) return "Fair";
  if (score >= 30) return "Weak";
  return "Struggling";
}

interface TopicCell {
  id: number;
  name: string;
  slug: string;
  bestScore: number;
  status: string;
}

interface SubjectGroup {
  subjectSlug: string;
  subjectName: string;
  topics: TopicCell[];
}

export default function MasteryHeatmapPage() {
  const params = useParams<{ examSlug: string }>();
  const [, navigate] = useLocation();
  const [hoveredTopic, setHoveredTopic] = useState<TopicCell | null>(null);
  usePageTitle("Mastery Heatmap");

  const { data: subjects, isLoading: subjectsLoading } = trpc.subjects.byExam.useQuery(
    { examSlug: params.examSlug },
    { staleTime: 5 * 60 * 1000 }
  );

  // Fetch topics for each subject in parallel
  const subjectQueries = (subjects ?? []).map((s) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    trpc.topics.bySubject.useQuery(
      { subjectSlug: s.slug, examSlug: params.examSlug },
      { staleTime: 5 * 60 * 1000 }
    )
  );

  const isLoading = subjectsLoading || subjectQueries.some((q) => q.isLoading);

  const groups: SubjectGroup[] = (subjects ?? []).map((s, i) => ({
    subjectSlug: s.slug,
    subjectName: s.name,
    topics: (subjectQueries[i]?.data ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      bestScore: t.bestScore ?? 0,
      status: t.status ?? "locked",
    })),
  }));

  const totalTopics = groups.reduce((sum, g) => sum + g.topics.length, 0);
  const masteredTopics = groups.reduce((sum, g) => sum + g.topics.filter((t) => t.bestScore >= 80).length, 0);
  const avgScore = totalTopics > 0
    ? Math.round(groups.reduce((sum, g) => sum + g.topics.reduce((s2, t) => s2 + t.bestScore, 0), 0) / totalTopics)
    : 0;

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(`/exam/${params.examSlug}`)}
            className="p-2 rounded-xl hover:bg-muted transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">Mastery Heatmap</h1>
            <p className="text-sm text-muted-foreground">Every topic colored by your best quiz score</p>
          </div>
        </div>

        {/* Summary stats */}
        {!isLoading && (
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="bg-card border border-border rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold text-foreground">{masteredTopics}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Topics Mastered (≥80%)</p>
            </div>
            <div className="bg-card border border-border rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold text-foreground">{totalTopics}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Total Topics</p>
            </div>
            <div className="bg-card border border-border rounded-2xl p-4 text-center">
              <p className="text-2xl font-bold text-foreground">{avgScore}%</p>
              <p className="text-xs text-muted-foreground mt-0.5">Average Score</p>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2 mb-6 p-3 bg-muted/50 rounded-xl">
          <Info className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          {[
            { label: "Mastered (90%+)", cls: "bg-emerald-500" },
            { label: "Strong (75–89%)", cls: "bg-green-400" },
            { label: "Good (60–74%)", cls: "bg-lime-400" },
            { label: "Fair (45–59%)", cls: "bg-yellow-400" },
            { label: "Weak (30–44%)", cls: "bg-orange-400" },
            { label: "Struggling (<30%)", cls: "bg-red-400" },
            { label: "Not started", cls: "bg-slate-200" },
            { label: "Locked", cls: "bg-gray-100 border border-gray-300" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <div className={cn("w-3 h-3 rounded-sm", item.cls)} />
              <span className="text-xs text-muted-foreground">{item.label}</span>
            </div>
          ))}
        </div>

        {/* Heatmap grid */}
        {isLoading ? (
          <div className="space-y-6">
            {[1, 2, 3].map((i) => (
              <div key={i}>
                <Skeleton className="h-5 w-32 mb-3" />
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <Skeleton key={j} className="h-16 w-24 rounded-xl" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map((group) => (
              <div key={group.subjectSlug}>
                <h2 className="text-sm font-bold text-foreground mb-3 uppercase tracking-wide">{group.subjectName}</h2>
                <div className="flex flex-wrap gap-2">
                  {group.topics.map((topic) => (
                    <button
                      key={topic.id}
                      onClick={() => {
                        if (topic.status !== "locked") {
                          navigate(`/exam/${params.examSlug}/subject/${group.subjectSlug}/topic/${topic.slug}`);
                        }
                      }}
                      onMouseEnter={() => setHoveredTopic(topic)}
                      onMouseLeave={() => setHoveredTopic(null)}
                      disabled={topic.status === "locked"}
                      className={cn(
                        "relative w-24 h-16 rounded-xl border text-xs font-semibold transition-all flex flex-col items-center justify-center gap-0.5 shadow-sm",
                        masteryColor(topic.bestScore, topic.status),
                        topic.status !== "locked" && "hover:scale-105 hover:shadow-md cursor-pointer",
                        topic.status === "locked" && "cursor-not-allowed opacity-60"
                      )}
                      title={`${topic.name}: ${masteryLabel(topic.bestScore, topic.status)}${topic.bestScore > 0 ? ` (${topic.bestScore}%)` : ""}`}
                    >
                      <span className="text-center leading-tight px-1 line-clamp-2">{topic.name}</span>
                      {topic.bestScore > 0 && (
                        <span className="text-[10px] opacity-80">{topic.bestScore}%</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Hover tooltip */}
        {hoveredTopic && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-popover border border-border rounded-2xl shadow-xl px-4 py-3 z-50 pointer-events-none">
            <p className="text-sm font-bold text-popover-foreground">{hoveredTopic.name}</p>
            <p className="text-xs text-muted-foreground">
              {masteryLabel(hoveredTopic.bestScore, hoveredTopic.status)}
              {hoveredTopic.bestScore > 0 && ` — Best score: ${hoveredTopic.bestScore}%`}
            </p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

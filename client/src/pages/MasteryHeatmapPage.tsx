import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Info, Plus, BookOpen, X, CheckCircle2, CalendarDays, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { toast } from "sonner";

function masteryColor(score: number, status: string): string {
  if (status === "locked") return "bg-gray-100 dark:bg-gray-800/50 text-gray-400 border-gray-200 dark:border-gray-700";
  if (status === "unlocked" && score === 0) return "bg-slate-100 dark:bg-slate-800/50 text-slate-500 border-slate-200 dark:border-slate-700";
  if (score >= 90) return "bg-emerald-500 text-white border-emerald-600";
  if (score >= 75) return "bg-green-400 text-white border-green-500";
  if (score >= 60) return "bg-lime-400 text-white border-lime-500";
  if (score >= 45) return "bg-yellow-400 text-gray-900 dark:text-gray-100 border-yellow-500";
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

function isWeakTopic(score: number, status: string): boolean {
  if (status === "locked") return false;
  return score < 45 && score > 0; // Weak or Struggling (but not unstarted)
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

interface AddToPlanModalProps {
  topic: TopicCell;
  examSlug: string;
  onClose: () => void;
}

function AddToPlanModal({ topic, examSlug, onClose }: AddToPlanModalProps) {
  const [, navigate] = useLocation();
  const today = new Date().toISOString().split("T")[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const addTopicTask = trpc.studyPlan.addTopicTask.useMutation({
    onSuccess: (result) => {
      if (result.created) {
        toast.success(`Added to Study Plan — "${topic.name}" scheduled for ${selectedDate === today ? "today" : selectedDate}.`);
      } else {
        toast.info(`"${topic.name}" is already scheduled for that day.`);
      }
      onClose();
    },
    onError: (err) => {
      if (err.message.includes("No active study plan")) {
        toast.error("No active study plan found. Create one first.");
        navigate("/study-plan");
      } else {
        toast.error(err.message);
      }
      onClose();
    },
  });

  const scoreColor =
    topic.bestScore >= 30 ? "text-orange-500" : "text-red-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="studola-card relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-sm p-6 z-10">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-muted transition-colors"
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-5 h-5 text-orange-500" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Add to Study Plan</h2>
            <p className="text-sm text-muted-foreground">Schedule this topic for review</p>
          </div>
        </div>

        {/* Topic info */}
        <div className="bg-muted/50 rounded-xl studola-card p-5 mb-4">
          <p className="text-base font-semibold text-foreground">{topic.name}</p>
          <p className={cn("text-sm mt-0.5 font-medium", scoreColor)}>
            {masteryLabel(topic.bestScore, topic.status)}
            {topic.bestScore > 0 && ` — Best score: ${topic.bestScore}%`}
          </p>
        </div>

        {/* Date picker */}
        <div className="mb-5">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5" />
            Schedule for
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedDate(today)}
              className={cn(
                "flex-1 py-2 px-3 rounded-xl studola-card text-sm font-medium border transition-all",
                selectedDate === today
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/50 text-foreground border-border hover:border-primary/50"
              )}
            >
              Today
            </button>
            <button
              onClick={() => setSelectedDate(tomorrow)}
              className={cn(
                "flex-1 py-2 px-3 rounded-xl studola-card text-sm font-medium border transition-all",
                selectedDate === tomorrow
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/50 text-foreground border-border hover:border-primary/50"
              )}
            >
              Tomorrow
            </button>
          </div>
          <input
            type="date"
            value={selectedDate}
            min={today}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="mt-2 w-full px-3 py-2 rounded-xl studola-card border border-border bg-background text-base text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>

        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="flex-1 gap-1.5"
            onClick={() =>
              addTopicTask.mutate({
                topicId: topic.id,
                topicLabel: topic.name,
                scheduledDate: selectedDate,
              })
            }
            disabled={addTopicTask.isPending}
          >
            <Plus className="w-4 h-4" />
            {addTopicTask.isPending ? "Adding…" : "Add to Plan"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function MasteryHeatmapPage() {
  const params = useParams<{ examSlug: string }>();
  const [, navigate] = useLocation();
  const [hoveredTopic, setHoveredTopic] = useState<TopicCell | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<TopicCell | null>(null);
  const [showCalibration, setShowCalibration] = useState(false);
  usePageTitle("Mastery Heatmap");

  const { data: calibrationData } = trpc.scorePrediction.confidenceCalibration.useQuery(
    undefined,
    { enabled: showCalibration, staleTime: 60000 }
  );
  // Build a map of topicId → delta for quick lookup
  const calibrationMap = new Map<number, number>(
    (calibrationData ?? []).map((c: { topicId: number; delta: number }) => [c.topicId, c.delta])
  );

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
  const weakTopicsCount = groups.reduce(
    (sum, g) => sum + g.topics.filter((t) => isWeakTopic(t.bestScore, t.status)).length,
    0
  );

  const handleTopicClick = (topic: TopicCell) => {
    if (topic.status === "locked") return;
    if (isWeakTopic(topic.bestScore, topic.status)) {
      // Show the "Add to Study Plan" modal for weak topics
      setSelectedTopic(topic);
    } else {
      // Navigate directly for strong/unstarted topics
      navigate(`/exam/${params.examSlug}/subject/${
        groups.find((g) => g.topics.some((t) => t.id === topic.id))?.subjectSlug ?? ""
      }/topic/${topic.slug}`);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(`/exam/${params.examSlug}`)}
            className="p-2 rounded-xl studola-card hover:bg-muted transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">Mastery Heatmap</h1>
            <p className="text-base text-muted-foreground">Every topic colored by your best quiz score</p>
          </div>
          <button
            onClick={() => setShowCalibration((v) => !v)}
            className={cn(
              "ml-auto flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all",
              showCalibration
                ? "bg-yellow-100 dark:bg-yellow-900/30 border-yellow-300 text-yellow-700"
                : "bg-muted border-border text-muted-foreground hover:text-foreground"
            )}
            title="Toggle confidence calibration overlay"
          >
            <Star className="w-3.5 h-3.5" />
            Calibration
          </button>
        </div>

        {/* Summary stats */}
        {!isLoading && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="studola-card bg-card border border-border rounded-xl p-6 text-center">
              <p className="text-3xl font-display font-800 tracking-tight text-foreground">{masteredTopics}</p>
              <p className="text-sm text-muted-foreground mt-0.5">Mastered (≥80%)</p>
            </div>
            <div className="studola-card bg-card border border-border rounded-xl p-6 text-center">
              <p className="text-3xl font-display font-800 tracking-tight text-foreground">{totalTopics}</p>
              <p className="text-sm text-muted-foreground mt-0.5">Total Topics</p>
            </div>
            <div className="studola-card bg-card border border-border rounded-xl p-6 text-center">
              <p className="text-3xl font-display font-800 tracking-tight text-foreground">{avgScore}%</p>
              <p className="text-sm text-muted-foreground mt-0.5">Average Score</p>
            </div>
            <div className="studola-card bg-card border border-border rounded-xl p-6 text-center">
              <p className="text-2xl font-bold text-red-500">{weakTopicsCount}</p>
              <p className="text-sm text-muted-foreground mt-0.5">Weak / Struggling</p>
            </div>
          </div>
        )}

        {/* Weak topics callout */}
        {!isLoading && weakTopicsCount > 0 && (
          <div className="flex items-start gap-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl studola-card p-4 mb-6">
            <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-900/30 dark:bg-orange-900/40 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Info className="w-4 h-4 text-orange-500" />
            </div>
            <div>
              <p className="text-base font-semibold text-orange-700 dark:text-orange-400">
                {weakTopicsCount} topic{weakTopicsCount !== 1 ? "s" : ""} need{weakTopicsCount === 1 ? "s" : ""} attention
              </p>
              <p className="text-sm text-orange-600 dark:text-orange-400 dark:text-orange-500 mt-0.5">
                Click any <span className="font-semibold">orange or red</span> topic to add it to your study plan for targeted review.
              </p>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-2 mb-6 p-3 bg-muted/50 rounded-xl studola-card">
          <Info className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          {[
            { label: "Mastered (90%+)", cls: "bg-emerald-500" },
            { label: "Strong (75–89%)", cls: "bg-green-400" },
            { label: "Good (60–74%)", cls: "bg-lime-400" },
            { label: "Fair (45–59%)", cls: "bg-yellow-400" },
            { label: "Weak (30–44%)", cls: "bg-orange-400" },
            { label: "Struggling (<30%)", cls: "bg-red-400" },
            { label: "Not started", cls: "bg-slate-200" },
            { label: "Locked", cls: "bg-gray-100 dark:bg-gray-800/50 border border-gray-300 dark:border-gray-700" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <div className={cn("w-3 h-3 rounded-sm", item.cls)} />
              <span className="text-sm text-muted-foreground">{item.label}</span>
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
                  {group.topics.map((topic) => {
                    const weak = isWeakTopic(topic.bestScore, topic.status);
                    return (
                      <button
                        key={topic.id}
                        onClick={() => handleTopicClick(topic)}
                        onMouseEnter={() => setHoveredTopic(topic)}
                        onMouseLeave={() => setHoveredTopic(null)}
                        disabled={topic.status === "locked"}
                        className={cn(
                          "relative w-24 h-16 rounded-xl border text-xs font-semibold transition-all flex flex-col items-center justify-center gap-0.5 shadow-sm",
                          masteryColor(topic.bestScore, topic.status),
                          topic.status !== "locked" && "hover:scale-105 hover:shadow-md cursor-pointer",
                          topic.status === "locked" && "cursor-not-allowed opacity-60",
                          // Pulse ring for weak topics to draw attention
                          weak && "ring-2 ring-orange-400/60 ring-offset-1"
                        )}
                        title={
                          weak
                            ? `${topic.name}: ${masteryLabel(topic.bestScore, topic.status)} (${topic.bestScore}%) — Click to add to study plan`
                            : `${topic.name}: ${masteryLabel(topic.bestScore, topic.status)}${topic.bestScore > 0 ? ` (${topic.bestScore}%)` : ""}`
                        }
                      >
                        <span className="text-center leading-tight px-1 line-clamp-2">{topic.name}</span>
                        {topic.bestScore > 0 && (
                          <span className="text-[10px] opacity-80">{topic.bestScore}%</span>
                        )}
                        {/* "+" overlay for weak topics */}
                        {weak && (
                          <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-card dark:bg-gray-900 border-2 border-orange-400 flex items-center justify-center shadow-sm">
                            <Plus className="w-3 h-3 text-orange-500" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Hover tooltip */}
        {hoveredTopic && (
          <div className="studola-card fixed bottom-6 left-1/2 -translate-x-1/2 bg-popover border border-border rounded-xl shadow-xl px-4 py-3 z-40 pointer-events-none">
            <p className="text-base font-bold text-popover-foreground">{hoveredTopic.name}</p>
            <p className="text-sm text-muted-foreground">
              {masteryLabel(hoveredTopic.bestScore, hoveredTopic.status)}
              {hoveredTopic.bestScore > 0 && ` — Best score: ${hoveredTopic.bestScore}%`}
            </p>
            {isWeakTopic(hoveredTopic.bestScore, hoveredTopic.status) && (
              <p className="text-sm text-orange-500 font-medium mt-0.5 flex items-center gap-2">
                <Plus className="w-3 h-3" /> Click to add to study plan
              </p>
            )}
          </div>
        )}

        {/* Add to Study Plan modal */}
        {selectedTopic && (
          <AddToPlanModal
            topic={selectedTopic}
            examSlug={params.examSlug}
            onClose={() => setSelectedTopic(null)}
          />
        )}
      </div>
    </AppLayout>
  );
}

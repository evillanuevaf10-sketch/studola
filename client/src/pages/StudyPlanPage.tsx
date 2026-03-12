import React, { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  BookOpen,
  ClipboardList,
  RotateCcw,
  AlertTriangle,
  TrendingUp,
  Calendar,
  CalendarDays,
  Sparkles,
  RefreshCw,
  X,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useLocation } from "wouter";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useDroppable, useDraggable } from "@dnd-kit/core";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getWeekDates(offset: number): string[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - today.getDay() + 1 + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().split("T")[0];
  });
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function isToday(dateStr: string): boolean {
  return dateStr === new Date().toISOString().split("T")[0];
}

function isPast(dateStr: string): boolean {
  return dateStr < new Date().toISOString().split("T")[0];
}

type TaskType = "topic" | "practice_exam" | "review" | "feynman";

const TASK_ICONS: Record<TaskType, React.ReactNode> = {
  topic: <BookOpen className="w-3.5 h-3.5" />,
  practice_exam: <ClipboardList className="w-3.5 h-3.5" />,
  review: <RotateCcw className="w-3.5 h-3.5" />,
  feynman: <Sparkles className="w-3.5 h-3.5" />,
};

const TASK_COLORS: Record<TaskType, string> = {
  topic: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-700",
  practice_exam: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200",
  review: "bg-orange-100 dark:bg-orange-900/30 text-orange-700 border-orange-200 dark:border-orange-700",
  feynman: "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700",
};

// ─── Draggable Task Card ──────────────────────────────────────────────────────
function DraggableTask({
  task,
  onMarkComplete,
  onTaskClick,
  isDragging = false,
}: {
  task: any;
  onMarkComplete: (id: number) => void;
  onTaskClick: (task: any) => void;
  isDragging?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: task.id,
    disabled: task.status === "completed",
    data: { task },
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 50 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`group relative rounded-lg border px-2 py-1.5 transition-all select-none ${
        isDragging ? "opacity-40" : ""
      } ${
        task.status === "completed"
          ? "bg-gray-100 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 opacity-60 cursor-default"
          : `${TASK_COLORS[task.taskType as TaskType]} cursor-grab active:cursor-grabbing`
      }`}
      onClick={() => task.status !== "completed" && onTaskClick(task)}
    >
      <div className="flex items-start gap-1">
        <span className="mt-0.5 shrink-0">
          {task.status === "completed"
            ? <CheckCircle2 className="w-3.5 h-3.5 text-gray-400" />
            : TASK_ICONS[task.taskType as TaskType]}
        </span>
        <span className={`text-xs leading-tight line-clamp-2 ${task.status === "completed" ? "line-through text-gray-400" : ""}`}>
          {task.contentLabel}
        </span>
      </div>

      {task.status !== "completed" && (
        <button
          className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => {
            e.stopPropagation();
            onMarkComplete(task.id);
          }}
          title="Mark complete"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
        </button>
      )}
    </div>
  );
}

// ─── Droppable Day Column ─────────────────────────────────────────────────────
function DroppableDay({
  date,
  dayIndex,
  tasks,
  onMarkComplete,
  onTaskClick,
  activeTaskId,
}: {
  date: string;
  dayIndex: number;
  tasks: any[];
  onMarkComplete: (id: number) => void;
  onTaskClick: (task: any) => void;
  activeTaskId: number | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: date });
  const isCurrentDay = isToday(date);
  const isPastDay = isPast(date);

  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl studola-card border p-2 min-h-[140px] transition-colors ${
        isOver
          ? "border-violet-400 bg-violet-50 dark:bg-violet-900/20 ring-2 ring-violet-300"
          : isCurrentDay
          ? "border-violet-400 bg-violet-50 dark:bg-violet-900/20"
          : isPastDay
          ? "border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40"
          : "border-gray-200 dark:border-gray-700 bg-card"
      }`}
    >
      {/* Day header */}
      <div className="text-center mb-2">
        <div className={`text-xs font-medium ${isCurrentDay ? "text-violet-700 dark:text-violet-300" : "text-gray-500"}`}>
          {DAYS[dayIndex]}
        </div>
        <div
          className={`text-sm font-bold w-7 h-7 rounded-full flex items-center justify-center mx-auto ${
            isCurrentDay
              ? "bg-violet-600 text-white"
              : isPastDay
              ? "text-gray-400"
              : "text-gray-700 dark:text-gray-300"
          }`}
        >
          {new Date(date + "T00:00:00").getDate()}
        </div>
      </div>

      {/* Tasks */}
      <div className="space-y-1">
        {tasks.map((task: any) => (
          <DraggableTask
            key={task.id}
            task={task}
            onMarkComplete={onMarkComplete}
            onTaskClick={onTaskClick}
            isDragging={activeTaskId === task.id}
          />
        ))}

        {tasks.length === 0 && (
          <div className={`text-xs text-center py-3 rounded-lg border-2 border-dashed transition-colors ${
            isOver ? "border-violet-300 dark:border-violet-700 text-violet-400" : "border-gray-200 dark:border-gray-700 text-gray-300"
          }`}>
            {isPastDay ? "—" : isOver ? "Drop here" : "Free"}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Score Trend Chart ────────────────────────────────────────────────────────
function ScoreTrendChart({ targetScore }: { targetScore: number }) {
  const { data: trend, isLoading } = trpc.studyPlan.getScoreTrend.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });

  if (isLoading) {
    return (
      <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
        Loading score trend…
      </div>
    );
  }

  if (!trend || trend.length < 1) {
    return (
      <div className="h-48 flex flex-col items-center justify-center text-gray-400 text-base gap-2">
        <TrendingUp className="w-8 h-8 text-gray-300" />
        <p>Complete practice exams to see your score trend here.</p>
      </div>
    );
  }

  // Use appropriate score range based on exam type (MCAT: 472-528, Step 2: 1-300)
  const isStep2Range = targetScore > 528;
  const scoreFloor = isStep2Range ? 1 : 472;
  const scoreCeil = isStep2Range ? 300 : 528;
  const minScore = Math.max(scoreFloor, Math.min(...trend.map((d: any) => d.score)) - 5);
  const maxScore = Math.min(scoreCeil, Math.max(...trend.map((d: any) => d.score), targetScore) + 5);

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={trend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="date"
          tickFormatter={(v: string) => formatDate(v)}
          tick={{ fontSize: 11, fill: "#9ca3af" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[minScore, maxScore]}
          tick={{ fontSize: 11, fill: "#9ca3af" }}
          axisLine={false}
          tickLine={false}
          width={36}
        />
        <Tooltip
          formatter={(value: number, _name: string, props: any) => [
            `${value}`,
            props.payload?.label ?? "Score",
          ]}
          labelFormatter={(label: string) => formatDate(label)}
          contentStyle={{
            borderRadius: "8px",
            border: "1px solid #e5e7eb",
            fontSize: "12px",
          }}
        />
        <ReferenceLine
          y={targetScore}
          stroke="#7c3aed"
          strokeDasharray="6 3"
          label={{ value: `Target ${targetScore}`, position: "right", fontSize: 11, fill: "#7c3aed" }}
        />
        <Line
          type="monotone"
          dataKey="score"
          stroke="#6366f1"
          strokeWidth={2.5}
          dot={{ fill: "#6366f1", r: 4, strokeWidth: 0 }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ─── Regenerate Confirmation Modal ────────────────────────────────────────────
function RegenerateModal({ onConfirm, onCancel, isLoading }: {
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="studola-card bg-card rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600 dark:text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <h2 className="text-lg font-display font-700 text-gray-900 dark:text-gray-100 dark:text-foreground mb-2">Regenerate Study Plan?</h2>
        <p className="text-base text-gray-600 dark:text-gray-400 mb-6">
          This will deactivate your current plan and restart the onboarding wizard so you can create a fresh plan. Your completed sessions and exam scores are preserved.
        </p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onCancel} className="flex-1" disabled={isLoading}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
            disabled={isLoading}
          >
            {isLoading ? "Resetting…" : "Yes, Regenerate"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function StudyPlanPage() {
  usePageTitle("Study Plan");
  const { user } = useAuth();
  const studyGoal = (user as any)?.studyGoal as string | undefined;
  const isClassTrack = ["premed_classes", "med_student_classes"].includes(studyGoal ?? "");
  const examLabel = (studyGoal === "step2_prep" || studyGoal === "med_student_classes") ? "Step 2 CK" : "MCAT";
  const [weekOffset, setWeekOffset] = useState(0);
  const [activeTaskId, setActiveTaskId] = useState<number | null>(null);
  const [showRegenerateModal, setShowRegenerateModal] = useState(false);
  const [showGenerateForm, setShowGenerateForm] = useState(false);
  const [genExamDate, setGenExamDate] = useState(
    new Date(Date.now() + 16 * 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [genTargetScore, setGenTargetScore] = useState(510);
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const weekDates = getWeekDates(weekOffset);

  const { data: weekData, refetch: refetchWeek } = trpc.studyPlan.getWeeklyView.useQuery(
    { weekOffset },
    { refetchOnWindowFocus: false }
  );

  const { data: activePlan } = trpc.studyPlan.getActivePlan.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });

  const generatePlan = trpc.studyPlan.generateFromPage.useMutation({
    onSuccess: () => {
      toast.success("Study plan generated!");
      utils.studyPlan.getActivePlan.invalidate();
      utils.studyPlan.getWeeklyView.invalidate();
      setShowGenerateForm(false);
    },
    onError: () => toast.error("Failed to generate plan. Please try again."),
  });

  const markComplete = trpc.studyPlan.markTaskComplete.useMutation({
    onSuccess: (data) => {
      refetchWeek();
      utils.studyPlan.getActivePlan.invalidate();
      toast.success("Session complete! Keep going!");
      // Show milestone notifications
      if (data?.milestones && data.milestones.length > 0) {
        const pct = data.milestones[0];
        const msgs: Record<number, string> = {
          25: "25% of your study plan complete! You're building momentum.",
          50: "Halfway there! 50% of your study plan done.",
          75: "75% complete — the finish line is in sight!",
          100: "Study plan complete! You're ready for exam day.",
        };
        if (msgs[pct]) {
          setTimeout(() => toast.success(msgs[pct], { duration: 6000 }), 800);
        }
      }
    },
  });

  const moveTask = trpc.studyPlan.moveTask.useMutation({
    onSuccess: () => {
      refetchWeek();
      toast.success("Session rescheduled.");
    },
    onError: () => {
      toast.error("Failed to reschedule. Please try again.");
    },
  });

  const regeneratePlan = trpc.studyPlan.regeneratePlan.useMutation({
    onSuccess: () => {
      toast.success("Plan reset. Redirecting to onboarding…");
      setTimeout(() => {
        utils.auth.me.invalidate();
        navigate("/dashboard");
      }, 1200);
    },
    onError: () => toast.error("Failed to reset plan. Please try again."),
  });

  // dnd-kit sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveTaskId(Number(event.active.id));
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveTaskId(null);
    const { active, over } = event;
    if (!over) return;
    const taskId = Number(active.id);
    const newDate = String(over.id);
    // Find the task's current date
    const task = weekData?.tasks?.find((t: any) => t.id === taskId);
    if (!task || task.scheduledDate === newDate) return;
    moveTask.mutate({ taskId, newDate });
  }, [weekData, moveTask]);

  // Group tasks by date
  const tasksByDate: Record<string, any[]> = {};
  for (const d of weekDates) tasksByDate[d] = [];
  for (const task of weekData?.tasks ?? []) {
    if (tasksByDate[task.scheduledDate] !== undefined) {
      tasksByDate[task.scheduledDate].push(task);
    }
  }

  // Active dragging task (for overlay)
  const activeTask = activeTaskId
    ? weekData?.tasks?.find((t: any) => t.id === activeTaskId)
    : null;

  // Compute plan progress
  const allTasks = activePlan?.tasks ?? [];
  const completedCount = allTasks.filter((t: any) => t.status === "completed").length;
  const totalCount = allTasks.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Overdue tasks
  const today = new Date().toISOString().split("T")[0];
  const overdueTasks = allTasks.filter(
    (t: any) => t.status === "pending" && t.scheduledDate < today
  );

  function handleTaskClick(task: any) {
    if (task.taskType === "practice_exam") {
      navigate(`/practice-exams/${task.contentId}/take`);
    } else if (task.taskType === "feynman") {
      navigate(`/feynman/${task.contentId}`);
    } else if ((task.taskType === "topic" || task.taskType === "review") && task.topicUrl) {
      navigate(task.topicUrl);
    } else {
      toast.info(`Opening: ${task.contentLabel}`);
    }
  }

  if (!activePlan) {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <div className="w-20 h-20 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-5">
            <CalendarDays className="w-10 h-10 text-violet-600 dark:text-violet-400" />
          </div>
          {isClassTrack ? (
            <>
              <h1 className="text-3xl font-display font-800 tracking-tight text-foreground mb-2">Build Your Class Study Plan</h1>
              <p className="text-muted-foreground mb-2">
                You're on the class-studying track. Your AI study plan is built around your specific class and exam date — not a standardized board exam schedule.
              </p>
              <p className="text-base text-muted-foreground mb-8">
                Head to the Review Builder to upload your notes, then come back here to generate a week-by-week plan tailored to your material.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button onClick={() => navigate("/ai-study-hub")} className="bg-violet-600 hover:bg-violet-700 text-white">
                  <Sparkles className="w-4 h-4 mr-2" /> Open Review Builder
                </Button>
                <Button variant="outline" onClick={() => navigate("/profile")}>
                  <CalendarDays className="w-4 h-4 mr-2" /> Set Exam Date
                </Button>
              </div>
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
                <div className="rounded-xl studola-card bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800 p-6">
                  <div className="text-2xl font-bold text-violet-700 dark:text-violet-300 dark:text-violet-400">AI</div>
                  <div className="text-xs text-violet-600 dark:text-violet-400 mt-1">Generated plan</div>
                </div>
                <div className="rounded-xl studola-card bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800 p-6">
                  <BookOpen className="w-6 h-6 text-violet-700 dark:text-violet-300 dark:text-violet-400 mx-auto" />
                  <div className="text-xs text-violet-600 dark:text-violet-400 mt-1">Your material</div>
                </div>
                <div className="rounded-xl studola-card bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800 p-6">
                  <div className="text-2xl font-bold text-violet-700 dark:text-violet-300 dark:text-violet-400">100%</div>
                  <div className="text-xs text-violet-600 dark:text-violet-400 mt-1">Personalized</div>
                </div>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-display font-800 tracking-tight text-foreground mb-2">No Study Plan Yet</h1>
              <p className="text-muted-foreground mb-2">
                Your personalized {examLabel} study plan adapts to your exam date, availability, and goals.
              </p>
              <p className="text-base text-muted-foreground mb-8">
                Generate your plan now — just pick your exam date and target score.
              </p>

              {!showGenerateForm ? (
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Button onClick={() => setShowGenerateForm(true)} className="bg-violet-600 hover:bg-violet-700 text-white">
                    <Sparkles className="w-4 h-4 mr-2" /> Generate Study Plan
                  </Button>
                  <Button variant="outline" onClick={() => navigate("/dashboard")}>
                    Go to Dashboard
                  </Button>
                </div>
              ) : (
                <div className="max-w-sm mx-auto space-y-4 text-left">
                  <div>
                    <label className="text-sm font-medium text-foreground block mb-1">Exam Date</label>
                    <input
                      type="date"
                      value={genExamDate}
                      onChange={(e) => setGenExamDate(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                      min={new Date().toISOString().split("T")[0]}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground block mb-1">Target Score</label>
                    <input
                      type="number"
                      value={genTargetScore}
                      onChange={(e) => setGenTargetScore(Number(e.target.value))}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                      min={472}
                      max={528}
                      placeholder="510"
                    />
                    <p className="text-xs text-muted-foreground mt-1">MCAT: 472–528 | Step 2: 1–300</p>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      onClick={() => generatePlan.mutate({ examDate: genExamDate, targetScore: genTargetScore })}
                      disabled={generatePlan.isPending}
                      className="flex-1 bg-violet-600 hover:bg-violet-700 text-white"
                    >
                      {generatePlan.isPending ? "Generating..." : "Generate Plan"}
                    </Button>
                    <Button variant="outline" onClick={() => setShowGenerateForm(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
                <div className="rounded-xl studola-card bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800 p-6">
                  <div className="text-2xl font-bold text-violet-700 dark:text-violet-300 dark:text-violet-400">26</div>
                  <div className="text-xs text-violet-600 dark:text-violet-400 mt-1">Weeks of content</div>
                </div>
                <div className="rounded-xl studola-card bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800 p-6">
                  <div className="text-2xl font-bold text-violet-700 dark:text-violet-300 dark:text-violet-400">15</div>
                  <div className="text-xs text-violet-600 dark:text-violet-400 mt-1">Practice exams</div>
                </div>
                <div className="rounded-xl studola-card bg-violet-50 dark:bg-violet-900/20 border border-violet-100 dark:border-violet-800 p-6">
                  <div className="text-2xl font-bold text-violet-700 dark:text-violet-300 dark:text-violet-400">100%</div>
                  <div className="text-xs text-violet-600 dark:text-violet-400 mt-1">Personalized</div>
                </div>
              </div>
            </>
          )}
        </div>
      </AppLayout>
    );
  }

  const plan = activePlan.plan;
  const examDate = plan.examDate;
  const daysLeft = Math.max(
    0,
    Math.floor((new Date(examDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  );

  return (
    <AppLayout>
      {showRegenerateModal && (
        <RegenerateModal
          onConfirm={() => regeneratePlan.mutate()}
          onCancel={() => setShowRegenerateModal(false)}
          isLoading={regeneratePlan.isPending}
        />
      )}

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-display font-bold tracking-tight text-gray-900 dark:text-gray-100 dark:text-foreground flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-violet-600 dark:text-violet-400" />
              My Study Plan
            </h1>
            <p className="text-base text-gray-500 mt-1">
              {!isClassTrack && (
                <>Target: <span className="font-semibold text-gray-700 dark:text-gray-300">{plan.targetScore}</span> · </>
              )}
              Exam: <span className="font-semibold text-gray-700 dark:text-gray-300">{formatDate(examDate)}</span> ·
              <span className="text-violet-600 dark:text-violet-400 font-semibold"> {daysLeft} days left</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Progress */}
            <div className="studola-card bg-card border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 min-w-[180px]">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs text-gray-500">Overall Progress</span>
                <span className="text-xs font-bold text-violet-600 dark:text-violet-400">{progressPct}%</span>
              </div>
              <Progress value={progressPct} className="h-2" />
              <p className="text-sm text-gray-400 mt-1">{completedCount} of {totalCount} sessions</p>
            </div>

            {/* View Calendar button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/calendar")}
              className="flex items-center gap-1.5 text-violet-600 dark:text-violet-400 border-violet-300 dark:border-violet-700 hover:bg-violet-50 dark:bg-violet-900/20 shrink-0"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Calendar
            </Button>
            {/* Regenerate button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRegenerateModal(true)}
              className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:bg-amber-900/20 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate
            </Button>
          </div>
        </div>

        {/* Overdue banner */}
        {overdueTasks.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card px-4 py-3 mb-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-base font-semibold text-amber-800 dark:text-amber-300">
                {overdueTasks.length} overdue {overdueTasks.length === 1 ? "session" : "sessions"}
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-400 mt-0.5">
                {overdueTasks.slice(0, 2).map((t: any) => t.contentLabel).join(", ")}
                {overdueTasks.length > 2 && ` +${overdueTasks.length - 2} more`}
              </p>
            </div>
          </div>
        )}

        {/* Week navigation */}
        <div className="flex items-center justify-between mb-3">
          <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w - 1)}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="text-sm font-medium text-gray-700 dark:text-gray-300 text-center">
            {weekOffset === 0 ? "This Week" : weekOffset === 1 ? "Next Week" : weekOffset === -1 ? "Last Week" : `Week ${weekOffset > 0 ? "+" : ""}${weekOffset}`}
            <span className="text-gray-400 ml-2 text-xs">
              {formatDate(weekDates[0])} – {formatDate(weekDates[6])}
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w + 1)}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Drag hint */}
        <p className="text-sm text-gray-400 text-center mb-3">
          Drag tasks between days to reschedule · Hover to mark complete
        </p>

        {/* Weekly calendar grid with DnD */}
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="overflow-x-auto -mx-4 px-4 pb-2">
          <div className="grid grid-cols-7 gap-2 min-w-[560px]">
            {weekDates.map((date, i) => (
              <DroppableDay
                key={date}
                date={date}
                dayIndex={i}
                tasks={tasksByDate[date] ?? []}
                onMarkComplete={(id) => markComplete.mutate({ taskId: id })}
                onTaskClick={handleTaskClick}
                activeTaskId={activeTaskId}
              />
             ))}
          </div>
          </div>
          {/* Drag overlay - renders the floating card while dragging */}
          <DragOverlay>
            {activeTask ? (
              <div className={`rounded-lg border px-2 py-1.5 shadow-lg ${TASK_COLORS[activeTask.taskType as TaskType]} opacity-95 cursor-grabbing`}>
                <div className="flex items-start gap-1">
                  <span className="mt-0.5 shrink-0">{TASK_ICONS[activeTask.taskType as TaskType]}</span>
                  <span className="text-xs leading-tight line-clamp-2">{activeTask.contentLabel}</span>
                </div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-3 text-xs text-gray-500 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-blue-200" />
            <span>Topic Study</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-purple-200" />
            <span>Practice Exam</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-orange-200" />
            <span>Review</span>
          </div>
        </div>

        {/* Score Trend Chart */}
        <div className="studola-card mt-8 bg-card border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 dark:text-foreground mb-1 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            Score Progression
          </h2>
          <p className="text-sm text-gray-500 mb-4">
            Tracks your composite {examLabel} score from the diagnostic through each completed practice exam.
          </p>
          <ScoreTrendChart targetScore={plan.targetScore} />
        </div>

        {/* Upcoming practice exams — only shown for board exam tracks */}
        {!isClassTrack && (
          <div className="mt-6">
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 dark:text-foreground mb-3 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-purple-600" />
              Upcoming Practice Exams
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allTasks
                .filter((t: any) => t.taskType === "practice_exam" && t.status !== "completed")
                .slice(0, 6)
                .map((task: any) => (
                  <div
                    key={task.id}
                    className="studola-card bg-card border border-gray-200 dark:border-gray-700 rounded-xl p-6 flex items-center justify-between hover:border-purple-300 transition-colors cursor-pointer"
                    onClick={() => navigate(`/practice-exams/${task.contentId}/take`)}
                  >
                    <div>
                      <p className="text-base font-medium text-gray-900 dark:text-gray-100 dark:text-foreground">{task.contentLabel}</p>
                      <p className="text-sm text-gray-500 mt-0.5">{formatDate(task.scheduledDate)}</p>
                    </div>
                    <Badge
                      variant="secondary"
                      className={`text-xs ${isPast(task.scheduledDate) ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400" : "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300"}`}
                    >
                      {isPast(task.scheduledDate) ? "Overdue" : "Upcoming"}
                    </Badge>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

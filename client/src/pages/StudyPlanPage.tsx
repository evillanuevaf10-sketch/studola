import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  BookOpen,
  ClipboardList,
  RotateCcw,
  AlertTriangle,
  TrendingUp,
  Calendar,
  Sparkles,
} from "lucide-react";
import { useLocation } from "wouter";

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

type TaskType = "topic" | "practice_exam" | "review";

const TASK_ICONS: Record<TaskType, React.ReactNode> = {
  topic: <BookOpen className="w-3.5 h-3.5" />,
  practice_exam: <ClipboardList className="w-3.5 h-3.5" />,
  review: <RotateCcw className="w-3.5 h-3.5" />,
};

const TASK_COLORS: Record<TaskType, string> = {
  topic: "bg-blue-100 text-blue-700 border-blue-200",
  practice_exam: "bg-purple-100 text-purple-700 border-purple-200",
  review: "bg-orange-100 text-orange-700 border-orange-200",
};

export default function StudyPlanPage() {
  const [weekOffset, setWeekOffset] = useState(0);
  const [, navigate] = useLocation();

  const weekDates = getWeekDates(weekOffset);

  const { data: weekData, refetch: refetchWeek } = trpc.studyPlan.getWeeklyView.useQuery(
    { weekOffset },
    { refetchOnWindowFocus: false }
  );

  const recalculate = trpc.studyPlan.recalculate.useMutation();

  const markComplete = trpc.studyPlan.markTaskComplete.useMutation({
    onSuccess: () => {
      refetchWeek();
      toast.success("Task completed! Great work — keep the momentum going.");
    },
  });

  const moveTask = trpc.studyPlan.moveTask.useMutation({
    onSuccess: () => refetchWeek(),
  });

  const { data: activePlan } = trpc.studyPlan.getActivePlan.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });

  // Group tasks by date
  const tasksByDate: Record<string, any[]> = {};
  for (const d of weekDates) tasksByDate[d] = [];
  for (const task of weekData?.tasks ?? []) {
    if (tasksByDate[task.scheduledDate]) {
      tasksByDate[task.scheduledDate].push(task);
    }
  }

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
    } else if (task.taskType === "topic") {
      // Navigate to the topic — we need to find the right URL
      // For now, navigate to practice exams or dashboard
      toast.info(task.contentLabel);
    }
  }

  if (!activePlan) {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-teal-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">No Study Plan Yet</h1>
          <p className="text-gray-500 mb-6">
            Complete the onboarding to generate your personalized MCAT study plan.
          </p>
          <Button onClick={() => navigate("/dashboard")} className="bg-teal-600 hover:bg-teal-700 text-white">
            Go to Dashboard
          </Button>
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
      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-teal-600" />
              My Study Plan
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Target: <span className="font-semibold text-gray-700">{plan.targetScore}</span> ·
              Exam: <span className="font-semibold text-gray-700">{formatDate(examDate)}</span> ·
              <span className="text-teal-600 font-semibold"> {daysLeft} days left</span>
            </p>
          </div>

          {/* Progress */}
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 min-w-[200px]">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-gray-500">Overall Progress</span>
              <span className="text-xs font-bold text-teal-600">{progressPct}%</span>
            </div>
            <Progress value={progressPct} className="h-2" />
            <p className="text-xs text-gray-400 mt-1">{completedCount} of {totalCount} sessions</p>
          </div>
        </div>

        {/* Overdue banner */}
        {overdueTasks.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800">
                {overdueTasks.length} overdue {overdueTasks.length === 1 ? "session" : "sessions"}
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                {overdueTasks.slice(0, 2).map((t: any) => t.contentLabel).join(", ")}
                {overdueTasks.length > 2 && ` +${overdueTasks.length - 2} more`}
              </p>
            </div>
          </div>
        )}

        {/* Week navigation */}
        <div className="flex items-center justify-between mb-4">
          <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w - 1)}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="text-sm font-medium text-gray-700">
            {weekOffset === 0 ? "This Week" : weekOffset === 1 ? "Next Week" : weekOffset === -1 ? "Last Week" : `Week ${weekOffset > 0 ? "+" : ""}${weekOffset}`}
            <span className="text-gray-400 ml-2 text-xs">
              {formatDate(weekDates[0])} – {formatDate(weekDates[6])}
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w + 1)}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Weekly calendar grid */}
        <div className="grid grid-cols-7 gap-2">
          {weekDates.map((date, i) => {
            const tasks = tasksByDate[date] ?? [];
            const isCurrentDay = isToday(date);
            const isPastDay = isPast(date);

            return (
              <div
                key={date}
                className={`rounded-xl border p-2 min-h-[120px] transition-colors ${
                  isCurrentDay
                    ? "border-teal-400 bg-teal-50"
                    : isPastDay
                    ? "border-gray-200 bg-gray-50"
                    : "border-gray-200 bg-white"
                }`}
              >
                {/* Day header */}
                <div className="text-center mb-2">
                  <div className={`text-xs font-medium ${isCurrentDay ? "text-teal-700" : "text-gray-500"}`}>
                    {DAYS[i]}
                  </div>
                  <div
                    className={`text-sm font-bold w-7 h-7 rounded-full flex items-center justify-center mx-auto ${
                      isCurrentDay
                        ? "bg-teal-600 text-white"
                        : isPastDay
                        ? "text-gray-400"
                        : "text-gray-700"
                    }`}
                  >
                    {new Date(date + "T00:00:00").getDate()}
                  </div>
                </div>

                {/* Tasks */}
                <div className="space-y-1">
                  {tasks.map((task: any) => (
                    <div
                      key={task.id}
                      className={`group relative rounded-lg border px-2 py-1.5 cursor-pointer transition-all ${
                        task.status === "completed"
                          ? "bg-gray-100 border-gray-200 opacity-60"
                          : TASK_COLORS[task.taskType as TaskType]
                      }`}
                      onClick={() => task.status !== "completed" && handleTaskClick(task)}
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

                      {/* Mark complete button on hover */}
                      {task.status !== "completed" && (
                        <button
                          className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={(e) => {
                            e.stopPropagation();
                            markComplete.mutate({ taskId: task.id });
                          }}
                          title="Mark complete"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                        </button>
                      )}
                    </div>
                  ))}

                  {tasks.length === 0 && (
                    <div className="text-xs text-gray-300 text-center py-2">
                      {isPastDay ? "—" : "Free"}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-4 text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-blue-200" />
            <span>Topic Study</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-purple-200" />
            <span>Practice Exam</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-orange-200" />
            <span>Review</span>
          </div>
          <div className="flex items-center gap-1 ml-auto">
            <span className="text-gray-400">Hover a task to mark complete</span>
          </div>
        </div>

        {/* Upcoming practice exams */}
        <div className="mt-8">
          <h2 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-purple-600" />
            Upcoming Practice Exams
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allTasks
              .filter((t: any) => t.taskType === "practice_exam" && t.status !== "completed")
              .slice(0, 6)
              .map((task: any) => (
                <div
                  key={task.id}
                  className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between hover:border-purple-300 transition-colors cursor-pointer"
                  onClick={() => navigate(`/practice-exams/${task.contentId}/take`)}
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{task.contentLabel}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{formatDate(task.scheduledDate)}</p>
                  </div>
                  <Badge
                    variant="secondary"
                    className={`text-xs ${isPast(task.scheduledDate) ? "bg-amber-100 text-amber-700" : "bg-purple-100 text-purple-700"}`}
                  >
                    {isPast(task.scheduledDate) ? "Overdue" : "Upcoming"}
                  </Badge>
                </div>
              ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, CalendarDays, Brain, Zap, BookOpen, Trophy, Clock, ListChecks, CheckCircle2, AlertCircle, Circle, Moon, Timer, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useLocation } from "wouter";
import { toast } from "sonner";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

type EventType = "quiz" | "challenge" | "srs_review" | "exam" | "plan_task" | "rest_day" | "study_session";

const EVENT_CONFIG: Record<EventType, { color: string; bg: string; icon: React.ElementType; label: string }> = {
  quiz:          { color: "text-blue-400",   bg: "bg-blue-500",   icon: BookOpen,     label: "Quiz" },
  challenge:     { color: "text-amber-400",  bg: "bg-amber-500",  icon: Trophy,       label: "Daily Challenge" },
  srs_review:    { color: "text-purple-400", bg: "bg-purple-500", icon: Brain,        label: "Daily Review" },
  exam:          { color: "text-red-400",    bg: "bg-red-500",    icon: GraduationCap, label: "Exam Day" },
  plan_task:     { color: "text-green-400",  bg: "bg-green-500",  icon: ListChecks,   label: "Study Plan Task" },
  rest_day:      { color: "text-slate-400",  bg: "bg-slate-500",  icon: Moon,         label: "Rest Day" },
  study_session: { color: "text-violet-300",   bg: "bg-violet-400",   icon: Timer,        label: "Study Session" },
};

// Dot color for plan tasks varies by status
function planTaskDotClass(status: string | undefined) {
  if (status === "completed") return "bg-violet-400";
  if (status === "overdue")   return "bg-orange-400";
  if (status === "in_progress") return "bg-yellow-400";
  return "bg-green-400"; // pending
}

function planTaskStatusBadge(status: string | undefined) {
  if (status === "completed")   return <Badge className="text-[10px] px-1.5 py-0 bg-violet-500/20 text-violet-400 border-violet-500/30">Done</Badge>;
  if (status === "overdue")     return <Badge className="text-[10px] px-1.5 py-0 bg-orange-500/20 text-orange-400 border-orange-500/30">Overdue</Badge>;
  if (status === "in_progress") return <Badge className="text-[10px] px-1.5 py-0 bg-yellow-500/20 text-yellow-400 border-yellow-500/30">In Progress</Badge>;
  return <Badge className="text-[10px] px-1.5 py-0 bg-green-500/20 text-green-400 border-green-500/30">Planned</Badge>;
}

function planTaskStatusIcon(status: string | undefined) {
  if (status === "completed")   return <CheckCircle2 className="w-3.5 h-3.5 text-violet-400" />;
  if (status === "overdue")     return <AlertCircle className="w-3.5 h-3.5 text-orange-400" />;
  return <Circle className="w-3.5 h-3.5 text-green-400" />;
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function CalendarPage() {
  usePageTitle("Study Calendar");
  const [, navigate] = useLocation();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1-indexed
  const [selectedDate, setSelectedDate] = useState<string | null>(todayStr());

  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.calendar.events.useQuery(
    { year, month },
    { staleTime: 5 * 60 * 1000 }
  );
  const markTaskComplete = trpc.studyPlan.markTaskComplete.useMutation({
    onSuccess: () => {
      toast.success("Task marked as complete!");
      utils.calendar.events.invalidate();
    },
    onError: () => toast.error("Failed to mark task"),
  });

  // Build a map: date string → events[]
  const eventsByDate = useMemo(() => {
    const map: Record<string, { type: EventType; label: string; meta?: Record<string, unknown> }[]> = {};
    if (!data) return map;
    for (const ev of data.events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push({ type: ev.type as EventType, label: ev.label, meta: ev.meta });
    }
    // Add exam day marker
    if (data.examDate) {
      const [ey, em] = data.examDate.split("-").map(Number);
      if (ey === year && em === month) {
        if (!map[data.examDate]) map[data.examDate] = [];
        map[data.examDate].unshift({ type: "exam", label: "Exam Day" });
      }
    }
    return map;
  }, [data, year, month]);

  // SRS due counts by date
  const srsCountByDate: Record<string, number> = data?.srsCountByDate ?? {};

  // Build calendar grid
  const firstDay = new Date(year, month - 1, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1); }
    else setMonth(m => m + 1);
  };

  const formatDateKey = (day: number) =>
    `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const today = todayStr();
  const examDate = data?.examDate ?? null;

  const daysToExam = useMemo(() => {
    if (!examDate) return null;
    const diff = new Date(examDate).getTime() - new Date(today).getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }, [examDate, today]);

  const selectedEvents = selectedDate ? (eventsByDate[selectedDate] ?? []) : [];
  const selectedSrsDue = selectedDate ? (srsCountByDate[selectedDate] ?? 0) : 0;

  const selectedPlanTasks = selectedEvents.filter(e => e.type === "plan_task");
  const selectedActivityEvents = selectedEvents.filter(e => e.type !== "plan_task" && e.type !== "rest_day" && e.type !== "study_session");
  const selectedRestDay = selectedEvents.some(e => e.type === "rest_day");
  const selectedSessionEvents = selectedEvents.filter(e => e.type === "study_session");

  return (
    <AppLayout>
      <div className="container py-8 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground flex items-center gap-2">
              <CalendarDays className="w-6 h-6 text-violet-400" />
              Study Calendar
            </h1>
            <p className="text-base text-muted-foreground mt-0.5">Your study plan, daily reviews, and activity — all in one place</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => navigate("/study-plan")} className="text-xs gap-1.5">
              <ListChecks className="w-3.5 h-3.5" />
              Study Plan
            </Button>
            {examDate && daysToExam !== null && (
              <div className={cn(
                "rounded-xl studola-card border px-4 py-2 text-center",
                daysToExam <= 7 ? "border-red-500/40 bg-red-500/10" :
                daysToExam <= 30 ? "border-amber-500/40 bg-amber-500/10" :
                "border-violet-500/40 bg-violet-500/10"
              )}>
                <p className="text-sm text-muted-foreground">Exam in</p>
                <p className={cn(
                  "text-2xl font-black",
                  daysToExam <= 7 ? "text-red-400" :
                  daysToExam <= 30 ? "text-amber-400" : "text-violet-400"
                )}>{daysToExam}</p>
                <p className="text-sm text-muted-foreground">days</p>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar */}
          <div className="lg:col-span-2">
            <div className="studola-card rounded-xl border border-border/50 bg-card/50 overflow-hidden overflow-x-auto">
              {/* Month nav */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-border/30">
                <Button variant="ghost" size="icon" onClick={prevMonth}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <h2 className="font-semibold text-foreground">{MONTHS[month - 1]} {year}</h2>
                <Button variant="ghost" size="icon" onClick={nextMonth}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              {/* Day headers */}
              <div className="grid grid-cols-7 border-b border-border/20">
                {DAYS.map(d => (
                  <div key={d} className="py-2 text-center text-sm font-medium text-muted-foreground">{d}</div>
                ))}
              </div>

              {/* Grid */}
              {isLoading ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground text-base">Loading...</div>
              ) : (
                <div className="grid grid-cols-7">
                  {cells.map((day, idx) => {
                    if (!day) return <div key={`empty-${idx}`} className="min-h-[72px] border-b border-r border-border/10" />;
                    const dateKey = formatDateKey(day);
                    const events = eventsByDate[dateKey] ?? [];
                    const srsDue = srsCountByDate[dateKey] ?? 0;
                    const isToday = dateKey === today;
                    const isExam = dateKey === examDate;
                    const isSelected = dateKey === selectedDate;
                    const hasActivity = events.length > 0 || srsDue > 0;
                    const planTasks = events.filter(e => e.type === "plan_task");
                    const activityEvents = events.filter(e => e.type !== "plan_task" && e.type !== "rest_day" && e.type !== "study_session");
                    const isRestDay = events.some(e => e.type === "rest_day");
                    const sessionEvent = events.find(e => e.type === "study_session");

                    return (
                      <button
                        key={dateKey}
                        onClick={() => setSelectedDate(dateKey)}
                        className={cn(
                          "min-h-[72px] p-1.5 border-b border-r border-border/10 text-left transition-colors hover:bg-muted/20 flex flex-col",
                          isSelected && "bg-violet-500/10 border-violet-500/30",
                          isExam && "bg-red-500/10",
                          isToday && !isSelected && "bg-muted/10"
                        )}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className={cn(
                            "text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full",
                            isToday ? "bg-violet-500 text-white" :
                            isExam ? "bg-red-500 text-white" :
                            "text-foreground"
                          )}>
                            {day}
                          </span>
                          {isRestDay && <Moon className="w-2.5 h-2.5 text-slate-400" />}
                        </div>
                        {sessionEvent && (
                          <div className="w-full h-0.5 rounded-full bg-violet-400/50 mb-0.5" />
                        )}
                        {/* Event dots — activity first, then plan tasks */}
                        <div className="flex flex-wrap gap-0.5">
                          {activityEvents.slice(0, 2).map((ev, i) => (
                            <span key={i} className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", EVENT_CONFIG[ev.type].bg)} />
                          ))}
                          {srsDue > 0 && !activityEvents.some(e => e.type === "srs_review") && (
                            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-purple-400 opacity-60" />
                          )}
                          {planTasks.slice(0, 2).map((ev, i) => (
                            <span key={`pt-${i}`} className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", planTaskDotClass(ev.meta?.status as string))} />
                          ))}
                        </div>
                        {/* Plan task count */}
                        {planTasks.length > 0 && (
                          <span className="mt-auto text-[9px] text-green-400 font-medium leading-none">
                            {planTasks.length} task{planTasks.length > 1 ? "s" : ""}
                          </span>
                        )}
                        {/* SRS due count */}
                        {srsDue > 0 && planTasks.length === 0 && (
                          <span className="mt-auto text-[9px] text-purple-400 font-medium leading-none">
                            {srsDue} due
                          </span>
                        )}
                        {!hasActivity && !isToday && !isExam && (
                          <span className="mt-auto text-[9px] text-muted-foreground/30">—</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 mt-3 px-1">
              {Object.entries(EVENT_CONFIG).map(([type, cfg]) => (
                <div key={type} className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <span className={cn("w-2 h-2 rounded-full", cfg.bg)} />
                  {cfg.label}
                </div>
              ))}
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className="w-2 h-2 rounded-full bg-orange-400" />
                Overdue Task
              </div>
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className="w-2 h-2 rounded-full bg-violet-400" />
                Completed Task
              </div>
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className="w-2 h-2 rounded-full bg-purple-400 opacity-60" />
                SRS Due (upcoming)
              </div>
            </div>
          </div>

          {/* Day detail panel */}
          <div className="lg:col-span-1">
            <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-5 sticky top-4 space-y-4">
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-violet-400" />
                {selectedDate
                  ? new Date(selectedDate + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })
                  : "Select a day"}
              </h3>

              {selectedDate && (
                <>
                  {/* SRS due banner */}
                  {selectedSrsDue > 0 && (
                    <div className="rounded-lg bg-purple-500/10 border border-purple-500/20 px-3 py-2 flex items-center gap-2">
                      <Brain className="w-4 h-4 text-purple-400 flex-shrink-0" />
                      <span className="text-sm text-purple-300">
                        <span className="font-semibold">{selectedSrsDue}</span> SRS card{selectedSrsDue > 1 ? "s" : ""} due
                      </span>
                    </div>
                  )}

                  {/* Rest day banner */}
                  {selectedRestDay && (
                    <div className="rounded-lg bg-slate-500/10 border border-slate-500/20 px-3 py-2 flex items-center gap-2">
                      <Moon className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      <span className="text-sm text-slate-300">Rest Day — recharge!</span>
                    </div>
                  )}
                  {/* Study sessions */}
                  {selectedSessionEvents.map((ev, i) => (
                    <div key={i} className="rounded-lg bg-violet-400/10 border border-violet-400/20 px-3 py-2 flex items-center gap-2">
                      <Timer className="w-4 h-4 text-violet-300 flex-shrink-0" />
                      <span className="text-sm text-violet-300">{ev.label}</span>
                    </div>
                  ))}
                  {/* Study plan tasks */}
                  {selectedPlanTasks.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <ListChecks className="w-3.5 h-3.5" /> Study Plan
                      </p>
                      <div className="space-y-1.5">
                        {selectedPlanTasks.map((ev, i) => {
                          const taskId = ev.meta?.taskId as number | undefined;
                          const status = ev.meta?.status as string | undefined;
                          const isDone = status === "completed";
                          return (
                            <div key={i} className="flex items-center gap-2 rounded-lg bg-muted/20 px-3 py-2">
                              {planTaskStatusIcon(status)}
                              <span className="text-base text-foreground flex-1 leading-snug">{ev.label}</span>
                              {planTaskStatusBadge(status)}
                              {!isDone && taskId && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 px-2 text-[10px] text-violet-400 hover:text-violet-300 hover:bg-violet-500/10 ml-1 flex-shrink-0"
                                  disabled={markTaskComplete.isPending}
                                  onClick={() => markTaskComplete.mutate({ taskId })}
                                >
                                  Done
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Activity events */}
                  {selectedActivityEvents.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Activity</p>
                      <div className="space-y-1.5">
                        {selectedActivityEvents.map((ev, i) => {
                          const cfg = EVENT_CONFIG[ev.type];
                          const Icon = cfg.icon;
                          return (
                            <div key={i} className="flex items-start gap-2.5 rounded-lg bg-muted/20 px-3 py-2.5">
                              <div className={cn(
                                "w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0",
                                ev.type === "quiz" ? "bg-blue-500/20" :
                                ev.type === "challenge" ? "bg-amber-500/20" :
                                ev.type === "srs_review" ? "bg-purple-500/20" : "bg-red-500/20"
                              )}>
                                <Icon className={cn("w-3.5 h-3.5", cfg.color)} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-base text-foreground leading-snug">{ev.label}</p>
                                {ev.meta && typeof ev.meta === "object" && "xpEarned" in ev.meta && (
                                  <p className="text-sm text-amber-400 flex items-center gap-1 mt-0.5">
                                    <Zap className="w-3 h-3" />+{ev.meta.xpEarned as number} XP
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedEvents.length === 0 && selectedSrsDue === 0 && (
                    <p className="text-base text-muted-foreground">No activity on this day.</p>
                  )}
                </>
              )}

              {/* Exam reminder */}
              {examDate && (
                <div className="pt-3 border-t border-border/30">
                  <p className="text-sm text-muted-foreground mb-1">Your exam</p>
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-red-400" />
                    <span className="text-base font-medium text-foreground">
                      {new Date(examDate + "T00:00:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}
                    </span>
                  </div>
                  {daysToExam !== null && (
                    <Badge className={cn(
                      "mt-2 text-xs",
                      daysToExam <= 7 ? "bg-red-500/20 text-red-400 border-red-500/30" :
                      daysToExam <= 30 ? "bg-amber-500/20 text-amber-400 border-amber-500/30" :
                      "bg-violet-500/20 text-violet-400 border-violet-500/30"
                    )}>
                      {daysToExam > 0 ? `${daysToExam} days away` : daysToExam === 0 ? "Today!" : "Passed"}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

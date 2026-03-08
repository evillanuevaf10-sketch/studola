/**
 * DeckStats.tsx
 * Per-deck dashboard: countdown to exam, projected grade, mastery ring,
 * readiness score, score trend, and session history.
 */

import { trpc } from "@/lib/trpc";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trophy, Clock, BarChart2, Zap, BookOpen, CalendarDays, Target, TrendingUp, CheckCircle2, AlertTriangle, Flame, Edit2 } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useState } from "react";
import { toast } from "sonner";

interface DeckStatsProps {
  deckId: number;
  totalCards: number;
  examDate?: string | null;
  examName?: string | null;
}

// ─── Mastery Ring ─────────────────────────────────────────────────────────────
function MasteryRing({ pct }: { pct: number }) {
  const r = 42;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  const color = pct >= 80 ? "#14b8a6" : pct >= 50 ? "#f59e0b" : "#ef4444";
  return (
    <svg width="100" height="100" viewBox="0 0 100 100" className="rotate-[-90deg]">
      <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-muted/30" />
      <circle
        cx="50" cy="50" r={r} fill="none"
        stroke={color} strokeWidth="10"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.8s ease" }}
      />
    </svg>
  );
}

// ─── Readiness Score ──────────────────────────────────────────────────────────
function computeReadiness(avgMastery: number, lastScore: number | null, daysLeft: number | null): number {
  // Weighted: 40% mastery, 40% last quiz score, 20% time pressure
  const masteryScore = avgMastery;
  const quizScore = lastScore ?? 0;
  let timePressure = 50; // neutral if no exam date
  if (daysLeft !== null) {
    if (daysLeft <= 0) timePressure = 100;
    else if (daysLeft <= 3) timePressure = 80;
    else if (daysLeft <= 7) timePressure = 60;
    else if (daysLeft <= 14) timePressure = 40;
    else timePressure = 20;
  }
  return Math.min(100, Math.round(0.4 * masteryScore + 0.4 * quizScore + 0.2 * timePressure));
}

function readinessLabel(score: number): { label: string; color: string; bg: string } {
  if (score >= 80) return { label: "Ready", color: "text-teal-400", bg: "bg-teal-500/10 border-teal-500/20" };
  if (score >= 60) return { label: "On Track", color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" };
  if (score >= 40) return { label: "Needs Work", color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/20" };
  return { label: "At Risk", color: "text-red-400", bg: "bg-red-500/10 border-red-500/20" };
}

// ─── Exam Date Editor ─────────────────────────────────────────────────────────
function ExamDateEditor({ deckId, examName, examDate, onSaved }: {
  deckId: number;
  examName?: string | null;
  examDate?: string | null;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(examName ?? "");
  const [date, setDate] = useState(examDate ?? "");
  const updateMeta = trpc.customDecks.updateExamMeta.useMutation({
    onSuccess: () => { setEditing(false); onSaved(); toast.success("Exam details saved"); },
    onError: () => toast.error("Failed to save"),
  });

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <Edit2 className="w-3 h-3" />
        {examDate ? "Edit exam date" : "Set exam date"}
      </button>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <p className="text-sm font-semibold">Exam Details</p>
      <div>
        <label className="text-xs text-muted-foreground mb-1 block">Exam Name</label>
        <input
          className="w-full rounded-lg border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Biochemistry Midterm"
        />
      </div>
      <div>
        <label className="text-xs text-muted-foreground mb-1 block">Exam Date</label>
        <input
          type="date"
          className="w-full rounded-lg border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          value={date}
          onChange={e => setDate(e.target.value)}
        />
      </div>
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
        <Button size="sm" onClick={() => updateMeta.mutate({ deckId, examName: name || undefined, examDate: date || undefined })} disabled={updateMeta.isPending}>
          Save
        </Button>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export function DeckStats({ deckId, totalCards, examDate, examName }: DeckStatsProps) {
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.customDecks.getDeckStats.useQuery({ deckId });

  // Countdown
  const daysLeft = examDate
    ? Math.ceil((new Date(examDate + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-3">
        <div className="h-4 bg-muted rounded w-1/3" />
        <div className="h-20 bg-muted rounded" />
        <div className="h-4 bg-muted rounded w-1/2" />
      </div>
    );
  }

  // Predicted grade: linear extrapolation from last 3 quiz scores
  const trend = data?.scoreTrend ?? [];
  let predictedScore: number | null = null;
  if (trend.length >= 2) {
    const last = trend[trend.length - 1].score;
    const prev = trend[trend.length - 2].score;
    const delta = last - prev;
    predictedScore = Math.min(100, Math.max(0, Math.round(last + delta)));
  }

  const avgMastery = data?.avgMastery ?? 0;
  const lastScore = data?.lastScore ?? null;
  const readiness = computeReadiness(avgMastery, lastScore, daysLeft);
  const readinessInfo = readinessLabel(readiness);

  const masteryColor =
    avgMastery >= 80 ? "text-teal-400" : avgMastery >= 50 ? "text-yellow-400" : "text-red-400";

  const hasSessions = (data?.totalSessions ?? 0) > 0;

  return (
    <div className="space-y-5">
      {/* ── Exam Countdown Banner ── */}
      {examDate ? (
        <div className={`rounded-2xl border p-4 ${daysLeft !== null && daysLeft <= 3 ? "border-red-500/30 bg-red-500/5" : "border-border/50 bg-card/50"}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${daysLeft !== null && daysLeft <= 3 ? "bg-red-500/10" : "bg-teal-500/10"}`}>
                <CalendarDays className={`w-5 h-5 ${daysLeft !== null && daysLeft <= 3 ? "text-red-400" : "text-teal-400"}`} />
              </div>
              <div>
                <p className="text-sm font-semibold">{examName || "Exam"}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(examDate + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                </p>
              </div>
            </div>
            <div className="text-right">
              {daysLeft === null ? null : daysLeft <= 0 ? (
                <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-sm font-bold">Exam Day!</Badge>
              ) : (
                <div>
                  <p className={`text-2xl font-black ${daysLeft <= 3 ? "text-red-400" : daysLeft <= 7 ? "text-orange-400" : "text-foreground"}`}>{daysLeft}</p>
                  <p className="text-xs text-muted-foreground">days left</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarDays className="w-4 h-4" />
            <span className="text-sm">No exam date set</span>
          </div>
          <ExamDateEditor deckId={deckId} examName={examName} examDate={examDate} onSaved={() => utils.customDecks.get.invalidate({ deckId })} />
        </div>
      )}

      {/* ── Mastery Ring + Readiness ── */}
      <div className="grid grid-cols-2 gap-4">
        {/* Mastery Ring */}
        <div className="rounded-2xl border bg-card/50 p-4 flex flex-col items-center justify-center gap-2">
          <div className="relative">
            <MasteryRing pct={avgMastery} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-xl font-black ${masteryColor}`}>{avgMastery}%</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground font-medium">Mastery</p>
          <p className="text-xs text-muted-foreground text-center">{totalCards} cards total</p>
        </div>

        {/* Readiness Score */}
        <div className={`rounded-2xl border p-4 flex flex-col items-center justify-center gap-2 ${readinessInfo.bg}`}>
          <div className="w-12 h-12 rounded-full border-2 flex items-center justify-center" style={{ borderColor: "currentColor" }}>
            <Target className={`w-6 h-6 ${readinessInfo.color}`} />
          </div>
          <div className="text-center">
            <p className={`text-2xl font-black ${readinessInfo.color}`}>{readiness}%</p>
            <p className={`text-xs font-semibold ${readinessInfo.color}`}>{readinessInfo.label}</p>
          </div>
          <p className="text-xs text-muted-foreground text-center">Readiness Score</p>
        </div>
      </div>

      {/* ── Projected Grade ── */}
      {predictedScore !== null && (
        <div className="rounded-2xl border bg-card/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-semibold">Projected Grade</span>
            </div>
            <Badge className={`text-sm font-bold px-3 ${predictedScore >= 80 ? "bg-teal-500/20 text-teal-400 border-teal-500/30" : predictedScore >= 60 ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" : "bg-red-500/20 text-red-400 border-red-500/30"}`}>
              {predictedScore}%
            </Badge>
          </div>
          <Progress value={predictedScore} className="h-2" />
          <p className="text-xs text-muted-foreground mt-1.5">
            Based on your last {trend.length} quiz session{trend.length !== 1 ? "s" : ""} — keep studying to improve!
          </p>
        </div>
      )}

      {!hasSessions && (
        <div className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm font-medium">No study sessions yet</p>
          <p className="text-xs mt-1">Complete a quiz or learn session to see your stats here</p>
        </div>
      )}

      {hasSessions && (
        <>
          {/* Stat cards row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard
              icon={<BookOpen className="w-4 h-4 text-blue-500" />}
              label="Sessions"
              value={String(data!.totalSessions)}
            />
            <StatCard
              icon={<Trophy className="w-4 h-4 text-yellow-500" />}
              label="Best Score"
              value={data!.bestScore !== null ? `${data!.bestScore}%` : "—"}
            />
            <StatCard
              icon={<Zap className="w-4 h-4 text-purple-500" />}
              label="Last Score"
              value={data!.lastScore !== null ? `${data!.lastScore}%` : "—"}
            />
            <StatCard
              icon={<Clock className="w-4 h-4 text-teal-500" />}
              label="Study Time"
              value={data!.totalTimeMinutes < 60 ? `${data!.totalTimeMinutes}m` : `${Math.floor(data!.totalTimeMinutes / 60)}h ${data!.totalTimeMinutes % 60}m`}
            />
          </div>

          {/* Score trend chart */}
          {trend.length >= 2 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Quiz Score Trend</span>
                {predictedScore !== null && (
                  <Badge variant="secondary" className="text-xs">
                    Next predicted: {predictedScore}%
                  </Badge>
                )}
              </div>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={trend} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="completedAt" hide />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(v: number) => [`${v}%`, "Score"]}
                    labelFormatter={() => ""}
                    contentStyle={{ fontSize: 12 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Recent sessions */}
          {data!.recentSessions.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">Recent Sessions</p>
              <div className="space-y-2">
                {data!.recentSessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-sm rounded-lg border px-3 py-2">
                    <div className="flex items-center gap-2">
                      <ModeIcon mode={s.mode} />
                      <span className="capitalize text-muted-foreground">{s.mode.replace("_", " ")}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {s.score !== null && (
                        <span className={`font-semibold ${s.score >= 70 ? "text-teal-400" : "text-red-400"}`}>
                          {s.score}%
                        </span>
                      )}
                      <span>{s.masteredCards}/{s.totalCards} cards</span>
                      <span>{new Date(s.completedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit exam date (when already set) */}
      {examDate && (
        <div className="pt-2 border-t">
          <ExamDateEditor deckId={deckId} examName={examName} examDate={examDate} onSaved={() => utils.customDecks.get.invalidate({ deckId })} />
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-3 flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <span className="text-lg font-bold">{value}</span>
    </div>
  );
}

function ModeIcon({ mode }: { mode: string }) {
  if (mode === "learn") return <BookOpen className="w-3.5 h-3.5 text-teal-500" />;
  if (mode === "flashcards") return <BookOpen className="w-3.5 h-3.5 text-blue-500" />;
  if (mode === "quiz_exam") return <Zap className="w-3.5 h-3.5 text-orange-500" />;
  return <BarChart2 className="w-3.5 h-3.5 text-purple-500" />;
}

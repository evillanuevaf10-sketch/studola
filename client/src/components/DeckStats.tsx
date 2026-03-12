import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { CalendarDays, TrendingUp, Zap, Target, BookOpen, AlertTriangle, BarChart3, Flame, Award, ChevronRight, Sparkles, CheckCircle2, Bell } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

interface DeckStatsProps {
  deckId: number;
  totalCards?: number;
  examDate?: string | null;
  examName?: string | null;
}

function daysUntil(dateStr: string): number {
  return Math.ceil((new Date(dateStr + "T00:00:00").getTime() - Date.now()) / 86400000);
}

function gradeColor(grade: string) {
  return grade === "A" ? "from-emerald-400 to-violet-400" :
    grade === "B" ? "from-blue-400 to-violet-300" :
    grade === "C" ? "from-amber-400 to-yellow-400" :
    grade === "D" ? "from-orange-400 to-red-400" :
    "from-red-500 to-rose-500";
}

function gradeTextColor(grade: string) {
  return grade === "A" ? "text-emerald-400" :
    grade === "B" ? "text-blue-400" :
    grade === "C" ? "text-amber-400" :
    grade === "D" ? "text-orange-400" : "text-red-400";
}

function gradeLabel(grade: string) {
  return grade === "A" ? "Exam Ready" :
    grade === "B" ? "Almost There" :
    grade === "C" ? "Keep Studying" :
    grade === "D" ? "Needs Work" : "Just Starting";
}

function readinessMessage(composite: number, daysLeft: number | null): string {
  if (composite >= 85) return daysLeft && daysLeft <= 7 ? "You're ready. Go crush it." : "You're on track for an A.";
  if (composite >= 70) return daysLeft && daysLeft <= 14 ? "Push hard this week." : "Solid progress — keep the pace.";
  if (composite >= 50) return "You're building momentum.";
  return "Start reviewing your weak cards today.";
}

function MiniBar({ value, color = "bg-violet-500" }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
      <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

function StudyHeatmap({ heatmap }: { heatmap: { date: string; count: number }[] }) {
  return (
    <div className="flex items-end gap-1">
      {heatmap.map((h, i) => {
        const intensity = h.count === 0 ? "bg-white/5" : h.count === 1 ? "bg-violet-500/40" : "bg-violet-500/75";
        return (
          <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
            <div
              className={`w-full rounded-sm ${intensity} transition-colors`}
              style={{ height: "18px" }}
              title={`${h.date}: ${h.count} session${h.count !== 1 ? "s" : ""}`}
            />
          </div>
        );
      })}
    </div>
  );
}

function ScoreTrendChart({ data }: { data: { score: number; completedAt: number }[] }) {
  if (data.length === 0) return null;
  const chartData = data.map((d, i) => ({
    session: i + 1,
    score: d.score,
    label: new Date(d.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
  }));
  const scores = data.map(d => d.score);
  const minScore = Math.max(0, Math.min(...scores) - 10);
  const maxScore = Math.min(100, Math.max(...scores) + 10);
  const trend = scores.length >= 2 ? scores[scores.length - 1] - scores[0] : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[9px] text-muted-foreground uppercase tracking-wider">Score trend ({data.length} sessions)</p>
        <span className={`text-[10px] font-bold flex items-center gap-0.5 ${
          trend > 0 ? 'text-emerald-400' : trend < 0 ? 'text-red-400' : 'text-muted-foreground'
        }`}>
          {trend > 0 ? '↑' : trend < 0 ? '↓' : '→'} {Math.abs(trend)}%
        </span>
      </div>
      <ResponsiveContainer width="100%" height={80}>
        <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -32, bottom: 0 }}>
          <defs>
            <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" tick={{ fontSize: 8, fill: '#8b7faa' }} axisLine={false} tickLine={false} />
          <YAxis domain={[minScore, maxScore]} tick={{ fontSize: 8, fill: '#8b7faa' }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }}
            labelStyle={{ color: '#f5f0e8' }}
            itemStyle={{ color: '#a78bfa' }}
            formatter={(v: number) => [`${v}%`, 'Score']}
          />
          {scores.length >= 2 && (
            <ReferenceLine y={scores[0]} stroke="#8b7faa" strokeDasharray="3 3" strokeWidth={1} />
          )}
          <Area type="monotone" dataKey="score" stroke="#a78bfa" strokeWidth={2} fill="url(#scoreGrad)" dot={{ fill: '#a78bfa', r: 3 }} activeDot={{ r: 5 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DeckStats({ deckId, examDate, examName }: DeckStatsProps) {
  const [, navigate] = useLocation();
  const [editingDate, setEditingDate] = useState(false);
  const [dateInput, setDateInput] = useState(examDate ?? "");
  const [nameInput, setNameInput] = useState(examName ?? "");
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [studyPlan, setStudyPlan] = useState<string | null>(null);
  const utils = trpc.useUtils();

  const { data: stats, isLoading } = trpc.customDecks.getDeckStats.useQuery({ deckId });
  const generatePlan = trpc.studyPlan.generateForDeck.useMutation({
    onMutate: () => setGeneratingPlan(true),
    onSuccess: (result) => { setStudyPlan(JSON.stringify(result.days, null, 2)); setGeneratingPlan(false); },
    onError: () => { toast.error("Failed to generate plan"); setGeneratingPlan(false); },
  });
  const updateMeta = trpc.customDecks.updateExamMeta.useMutation({
    onSuccess: () => {
      utils.customDecks.get.invalidate({ deckId });
      setEditingDate(false);
      toast.success("Exam details updated");
    },
    onError: () => toast.error("Failed to update"),
  });

  const daysLeft = examDate ? daysUntil(examDate) : null;
  const urgency = daysLeft !== null ? (daysLeft <= 7 ? "red" : daysLeft <= 21 ? "amber" : "violet") : "violet";
  const urgencyGradient = urgency === "red"
    ? "from-red-500/15 to-rose-500/5 border-red-500/25"
    : urgency === "amber"
    ? "from-amber-500/15 to-yellow-500/5 border-amber-500/25"
    : "from-violet-500/15 to-emerald-500/5 border-violet-500/25";
  const urgencyText = urgency === "red" ? "text-red-400" : urgency === "amber" ? "text-amber-400" : "text-violet-400";
  const urgencyBar = urgency === "red"
    ? "bg-gradient-to-r from-red-500 to-rose-400"
    : urgency === "amber"
    ? "bg-gradient-to-r from-amber-500 to-yellow-400"
    : "bg-gradient-to-r from-violet-500 to-emerald-400";

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-white/5" />
        ))}
      </div>
    );
  }

  if (!stats) return null;

  const {
    composite = 0, letterGrade = "F", avgMastery = 0,
    totalCards: tc = 0, masteredCount = 0, learningCount = 0, newCount = 0,
    lastScore = null, bestScore = null,
    predictedScore = null, predictedLow = null, predictedHigh = null,
    retentionRate = null, velocityPerDay = 0, daysToComplete = null,
    weakSpots = [], heatmap = [], studyDaysLast14 = 0,
    totalSessions = 0, totalTimeMinutes = 0, scoreTrend = [],
  } = stats;

  const masteryPct = tc > 0 ? Math.round((masteredCount / tc) * 100) : 0;
  const learningPct = tc > 0 ? Math.round((learningCount / tc) * 100) : 0;
  const newPct = tc > 0 ? Math.round((newCount / tc) * 100) : 0;
  const circ = 251.2;

  return (
    <div className="space-y-4 pb-8">

      {/* ── Hero: Countdown + Grade ─────────────────────────────────────────── */}
      <div className={`relative rounded-2xl border bg-gradient-to-br ${urgencyGradient} p-5 overflow-hidden`}>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.04),transparent_60%)] pointer-events-none" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            {examDate ? (
              <>
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
                  {examName || "Exam"}
                </p>
                <div className="flex items-baseline gap-2">
                  <span className={`text-5xl font-black leading-none ${urgencyText}`}>{daysLeft}</span>
                  <span className="text-base font-semibold text-muted-foreground">days left</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {new Date(examDate + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
                </p>
                <p className={`text-base font-semibold mt-2 ${urgencyText}`}>
                  {readinessMessage(composite, daysLeft)}
                </p>
              </>
            ) : (
              <div>
                <p className="text-base font-semibold text-foreground mb-1">No exam date set</p>
                <p className="text-sm text-muted-foreground">Set your exam date to unlock the full dashboard.</p>
              </div>
            )}
          </div>

          {/* Letter Grade Badge */}
          <div className="flex flex-col items-center shrink-0">
            <div className={`relative w-[72px] h-[72px] rounded-2xl bg-gradient-to-br ${gradeColor(letterGrade)} p-[2px]`}>
              <div className="w-full h-full rounded-[14px] bg-[#0f172a] flex flex-col items-center justify-center">
                <span className={`text-3xl font-black leading-none ${gradeTextColor(letterGrade)}`}>{letterGrade}</span>
              </div>
            </div>
            <span className={`text-[10px] font-bold mt-1.5 ${gradeTextColor(letterGrade)}`}>{gradeLabel(letterGrade)}</span>
          </div>
        </div>

        {/* Readiness bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Readiness Score</span>
            <span className={`text-xs font-black ${urgencyText}`}>{composite}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/8 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-1000 ${urgencyBar}`} style={{ width: `${composite}%` }} />
          </div>
          <p className="text-[9px] text-muted-foreground/60 mt-1">50% mastery · 30% quiz score · 20% consistency</p>
        </div>

        {/* Edit exam date */}
        {!editingDate ? (
          <button
            onClick={() => setEditingDate(true)}
            className="mt-3 text-[10px] text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
          >
            {examDate ? "Change exam date" : "Set exam date"}
          </button>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            <input
              type="text"
              placeholder="Exam name (e.g. Biochem Midterm)"
              value={nameInput}
              onChange={e => setNameInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl studola-card bg-white/8 border border-white/15 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-violet-500/50"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={dateInput}
                onChange={e => setDateInput(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl studola-card bg-white/8 border border-white/15 text-base text-foreground focus:outline-none focus:border-violet-500/50"
              />
              <button
                onClick={() => updateMeta.mutate({ deckId, examName: nameInput || undefined, examDate: dateInput || undefined })}
                disabled={updateMeta.isPending}
                className="px-4 py-2 rounded-xl studola-card bg-violet-500 text-white text-sm font-semibold hover:bg-violet-400 transition-colors disabled:opacity-50"
              >Save</button>
              <button onClick={() => setEditingDate(false)} className="px-3 py-2 rounded-xl bg-white/8 text-muted-foreground text-sm hover:bg-white/15 transition-colors">✕</button>
            </div>
          </div>
        )}
      </div>

      {/* ── Card Mastery Breakdown ──────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/8 bg-white/3 backdrop-blur-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 rounded-lg bg-violet-500/15 flex items-center justify-center">
            <BookOpen className="w-3.5 h-3.5 text-violet-400" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Card Mastery</h3>
          <span className="ml-auto text-sm text-muted-foreground">{tc} cards total</span>
        </div>

        <div className="flex items-center gap-5 mb-4">
          {/* Donut */}
          <div className="relative shrink-0" style={{ width: 96, height: 96 }}>
            <svg width={96} height={96} style={{ transform: "rotate(-90deg)" }}>
              <circle cx={48} cy={48} r={38} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={9} />
              {masteryPct > 0 && (
                <circle cx={48} cy={48} r={38} fill="none" stroke="#a78bfa" strokeWidth={9}
                  strokeDasharray={`${(masteryPct / 100) * circ} ${circ}`} strokeLinecap="round"
                  style={{ transition: "stroke-dasharray 0.8s ease" }} />
              )}
              {learningPct > 0 && (
                <circle cx={48} cy={48} r={38} fill="none" stroke="#f59e0b" strokeWidth={9}
                  strokeDasharray={`${(learningPct / 100) * circ} ${circ}`}
                  strokeDashoffset={`${-(masteryPct / 100) * circ}`}
                  strokeLinecap="round" />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-black text-foreground">{masteryPct}%</span>
              <span className="text-[9px] text-muted-foreground">mastered</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex-1 space-y-2.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-violet-500" />
                  <span className="text-sm text-muted-foreground">Mastered</span>
                </div>
                <span className="text-xs font-bold text-violet-400">{masteredCount}</span>
              </div>
              <MiniBar value={masteryPct} color="bg-violet-500" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-amber-500" />
                  <span className="text-sm text-muted-foreground">Learning</span>
                </div>
                <span className="text-xs font-bold text-amber-400">{learningCount}</span>
              </div>
              <MiniBar value={learningPct} color="bg-amber-500" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-white/20" />
                  <span className="text-sm text-muted-foreground">Not started</span>
                </div>
                <span className="text-sm font-bold text-muted-foreground">{newCount}</span>
              </div>
              <MiniBar value={newPct} color="bg-white/20" />
            </div>
          </div>
        </div>

        {/* Retention + Velocity */}
        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/6">
          <div className="rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <div className="flex items-center gap-1.5 mb-1">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[10px] text-muted-foreground">Retention Rate</span>
            </div>
            <p className="text-2xl font-black text-foreground">
              {retentionRate !== null ? `${retentionRate}%` : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">of mastered cards held</p>
          </div>
          <div className="rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-[10px] text-muted-foreground">Study Velocity</span>
            </div>
            <p className="text-2xl font-black text-foreground">
              {velocityPerDay > 0 ? `${velocityPerDay}` : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {velocityPerDay > 0
                ? `cards/day · done in ${daysToComplete ?? "?"} days`
                : "no recent sessions"}
            </p>
          </div>
        </div>
      </div>

      {/* ── Quiz Performance ────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/8 bg-white/3 backdrop-blur-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 rounded-lg bg-blue-500/15 flex items-center justify-center">
            <Target className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Quiz Performance</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <p className="text-2xl font-black text-foreground">{lastScore !== null ? `${lastScore}%` : "—"}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Last score</p>
          </div>
          <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <p className="text-2xl font-black text-emerald-400">{bestScore !== null ? `${bestScore}%` : "—"}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Best score</p>
          </div>
          <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <p className="text-2xl font-black text-blue-400">
              {predictedScore !== null ? `${predictedScore}%` : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Predicted</p>
          </div>
        </div>

        {predictedScore !== null && predictedLow !== null && predictedHigh !== null && (
          <div className="rounded-xl studola-card bg-blue-500/8 border border-blue-500/15 px-3 py-2 mb-4">
            <p className="text-sm text-blue-300">
              <span className="font-semibold">Predicted range:</span> {predictedLow}% – {predictedHigh}%
              <span className="text-blue-400/50 ml-1">· based on your last {Math.min(5, scoreTrend.length)} quizzes</span>
            </p>
          </div>
        )}

        {scoreTrend.length >= 1 ? (
          <ScoreTrendChart data={scoreTrend} />
        ) : (
          <button
            onClick={() => navigate(`/my-decks?deckId=${deckId}&mode=quiz`)}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl studola-card bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-semibold hover:bg-blue-500/20 transition-colors"
          >
            <Target className="w-4 h-4" /> Take your first quiz
          </button>
        )}
      </div>

      {/* ── Study Consistency ───────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/8 bg-white/3 backdrop-blur-sm p-5">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-7 h-7 rounded-lg bg-orange-500/15 flex items-center justify-center">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Study Consistency</h3>
          <span className="ml-auto text-sm font-bold text-orange-400">{studyDaysLast14}/14 days</span>
        </div>
        <p className="text-[10px] text-muted-foreground mb-3">Last 14 days of activity on this deck</p>
        {heatmap.length > 0 && <StudyHeatmap heatmap={heatmap} />}
        <div className="mt-2.5 flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-white/5 border border-white/10" />
            <span className="text-[9px] text-muted-foreground">No study</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-violet-500/40" />
            <span className="text-[9px] text-muted-foreground">1 session</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-violet-500/75" />
            <span className="text-[9px] text-muted-foreground">2+ sessions</span>
          </div>
        </div>
      </div>

      {/* ── Weak Spots ──────────────────────────────────────────────────────── */}
      {weakSpots.length > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 backdrop-blur-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <h3 className="text-base font-semibold text-foreground">Weak Spots</h3>
            <span className="ml-auto text-xs text-amber-400">{weakSpots.length} card{weakSpots.length !== 1 ? "s" : ""} need attention</span>
          </div>
          <div className="space-y-2">
            {weakSpots.map((w: { front: string; status: string; easeFactor: number }, i: number) => (
              <div key={i} className="flex items-start gap-2.5 rounded-xl bg-white/3 border border-amber-500/12 px-3 py-2.5">
                <div className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-[9px] font-bold text-amber-400">{i + 1}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground line-clamp-2">{w.front}</p>
                  <p className="text-[10px] text-amber-400/70 mt-0.5">Ease: {w.easeFactor.toFixed(1)} · {w.status.toLowerCase()}</p>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={() => navigate(`/my-decks?deckId=${deckId}&mode=learn`)}
            className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl studola-card bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold hover:bg-amber-500/20 transition-colors"
          >
            Review weak cards <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Session Summary ──────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/8 bg-white/3 backdrop-blur-sm p-5">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-purple-500/15 flex items-center justify-center">
            <BarChart3 className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Session Summary</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <p className="text-2xl font-black text-foreground">{totalSessions}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Sessions</p>
          </div>
          <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <p className="text-2xl font-black text-foreground">{totalTimeMinutes}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Minutes</p>
          </div>
          <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-5">
            <p className="text-2xl font-black text-foreground">{avgMastery}%</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Avg mastery</p>
          </div>
        </div>
      </div>

      {/* ── Readiness Threshold Alerts ──────────────────────────────────────── */}
      {composite >= 80 && (
        <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/12 to-violet-500/5 p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-base font-bold text-emerald-400">You're exam-ready! 🎉</p>
              <p className="text-sm text-muted-foreground mt-0.5">Readiness {composite}% — above the 80% threshold. Go crush it.</p>
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => navigate(`/decks/${deckId}/learn`)}
              className="flex-1 py-2 rounded-xl studola-card bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/25 transition-colors"
            >Keep sharp — study now</button>
          </div>
        </div>
      )}
      {composite > 0 && composite < 40 && (
        <div className="rounded-2xl border border-red-500/30 bg-gradient-to-br from-red-500/10 to-rose-500/5 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-base font-bold text-red-400">Time to study!</p>
              <p className="text-sm text-muted-foreground mt-0.5">Readiness {composite}% — below 40%. Focus on your weak cards today.</p>
            </div>
          </div>
          <button
            onClick={() => navigate(`/decks/${deckId}/learn`)}
            className="mt-3 w-full py-2.5 rounded-xl studola-card bg-red-500/15 border border-red-500/25 text-red-400 text-xs font-semibold hover:bg-red-500/25 transition-colors"
          >Start a study session now</button>
        </div>
      )}

      {/* ── AI Study Plan ────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-purple-500/20 bg-purple-500/5 backdrop-blur-sm p-5">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-lg bg-purple-500/15 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <h3 className="text-base font-semibold text-foreground">AI Study Plan</h3>
          {examDate && (
            <span className="ml-auto text-[10px] text-muted-foreground">
              {daysLeft !== null ? `${daysLeft} days to exam` : ""}
            </span>
          )}
        </div>
        {!studyPlan ? (
          <>
            <p className="text-sm text-muted-foreground mb-3">
              {examDate
                ? `Generate a day-by-day plan from today to your ${examName || "exam"}, prioritizing your weak spots.`
                : "Set an exam date to generate a personalized study plan."}
            </p>
            <button
              onClick={() => {
                if (!examDate) { toast.error("Set an exam date first"); return; }
                generatePlan.mutate({ deckId, examDate: examDate! });
              }}
              disabled={generatingPlan || !examDate}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl studola-card bg-purple-500/15 border border-purple-500/25 text-purple-400 text-sm font-semibold hover:bg-purple-500/25 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {generatingPlan ? (
                <><span className="animate-spin">⟳</span> Generating plan...</>
              ) : (
                <><Sparkles className="w-4 h-4" /> Generate Study Plan</>
              )}
            </button>
          </>
        ) : (
          <>
            <div className="rounded-xl studola-card bg-white/3 border border-white/8 p-5 max-h-64 overflow-y-auto">
              <pre className="text-sm text-foreground whitespace-pre-wrap font-sans leading-relaxed">{studyPlan}</pre>
            </div>
            <button
              onClick={() => setStudyPlan(null)}
              className="mt-2 text-[10px] text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
            >Regenerate</button>
          </>
        )}
      </div>

    </div>
  );
}

export default DeckStats;

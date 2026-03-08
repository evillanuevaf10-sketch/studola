/**
 * DeckStats.tsx
 * Per-deck statistics panel: mastery %, score trend, session history, predicted grade.
 */

import { trpc } from "@/lib/trpc";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Trophy, Clock, BarChart2, Zap, BookOpen } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

interface DeckStatsProps {
  deckId: number;
  totalCards: number;
}

export function DeckStats({ deckId, totalCards }: DeckStatsProps) {
  const { data, isLoading } = trpc.customDecks.getDeckStats.useQuery({ deckId });

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-3">
        <div className="h-4 bg-muted rounded w-1/3" />
        <div className="h-20 bg-muted rounded" />
        <div className="h-4 bg-muted rounded w-1/2" />
      </div>
    );
  }

  if (!data || data.totalSessions === 0) {
    return (
      <div className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
        <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
        <p className="text-sm font-medium">No study sessions yet</p>
        <p className="text-xs mt-1">Complete a session to see your stats here</p>
      </div>
    );
  }

  // Predicted grade: linear extrapolation from last 3 quiz scores
  const trend = data.scoreTrend;
  let predictedScore: number | null = null;
  if (trend.length >= 2) {
    const last = trend[trend.length - 1].score;
    const prev = trend[trend.length - 2].score;
    const delta = last - prev;
    predictedScore = Math.min(100, Math.max(0, Math.round(last + delta)));
  }

  const masteryColor =
    data.avgMastery >= 80 ? "text-teal-600" : data.avgMastery >= 50 ? "text-yellow-600" : "text-red-500";

  return (
    <div className="space-y-5">
      {/* Stat cards row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          icon={<BookOpen className="w-4 h-4 text-blue-500" />}
          label="Sessions"
          value={String(data.totalSessions)}
        />
        <StatCard
          icon={<Trophy className="w-4 h-4 text-yellow-500" />}
          label="Best Score"
          value={data.bestScore !== null ? `${data.bestScore}%` : "—"}
        />
        <StatCard
          icon={<Zap className="w-4 h-4 text-purple-500" />}
          label="Last Score"
          value={data.lastScore !== null ? `${data.lastScore}%` : "—"}
        />
        <StatCard
          icon={<Clock className="w-4 h-4 text-teal-500" />}
          label="Study Time"
          value={data.totalTimeMinutes < 60 ? `${data.totalTimeMinutes}m` : `${Math.floor(data.totalTimeMinutes / 60)}h ${data.totalTimeMinutes % 60}m`}
        />
      </div>

      {/* Mastery bar */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-medium">Average Mastery</span>
          <span className={`text-sm font-bold ${masteryColor}`}>{data.avgMastery}%</span>
        </div>
        <Progress value={data.avgMastery} className="h-2.5" />
        <p className="text-xs text-muted-foreground mt-1">
          Based on {data.totalSessions} session{data.totalSessions !== 1 ? "s" : ""} across {totalCards} cards
        </p>
      </div>

      {/* Score trend chart */}
      {trend.length >= 2 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Quiz Score Trend</span>
            {predictedScore !== null && (
              <Badge variant="secondary" className="text-xs">
                Predicted next: {predictedScore}%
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
      {data.recentSessions.length > 0 && (
        <div>
          <p className="text-sm font-medium mb-2">Recent Sessions</p>
          <div className="space-y-2">
            {data.recentSessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-sm rounded-lg border px-3 py-2">
                <div className="flex items-center gap-2">
                  <ModeIcon mode={s.mode} />
                  <span className="capitalize text-muted-foreground">{s.mode.replace("_", " ")}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  {s.score !== null && (
                    <span className={`font-semibold ${s.score >= 70 ? "text-teal-600" : "text-red-500"}`}>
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

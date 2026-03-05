import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Flame, Star, Trophy, Zap, CheckCircle, Lock, Shield, AlertTriangle, Target, Swords } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function getBadgeEmoji(slug: string): string {
  if (slug.includes("streak")) return "🔥";
  if (slug.includes("xp-1000") || slug.includes("xp-500")) return "⭐";
  if (slug.includes("xp-100")) return "✨";
  if (slug.includes("perfect")) return "💯";
  if (slug.includes("first")) return "🎯";
  if (slug.includes("boss")) return "⚔️";
  if (slug.includes("night")) return "🌙";
  if (slug.includes("speed")) return "⚡";
  if (slug.includes("master")) return "🏆";
  return "🏅";
}

export default function ProfilePage() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery();
  const { data: allBadges } = trpc.gamification.allBadges.useQuery();
  const { data: allProgress } = trpc.progress.all.useQuery();
  const { data: weakTopics } = trpc.gamification.weakTopics.useQuery();
  const { data: myBattles } = trpc.battles.myBattles.useQuery();
  const buyFreeze = trpc.gamification.buyStreakFreeze.useMutation({
    onSuccess: (res) => {
      if (res.success) { toast.success(res.message); utils.gamification.stats.invalidate(); }
      else toast.error(res.message);
    },
  });

  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;
  const earnedBadgeIds = new Set(myBadges?.map((b) => b.badge.id) || []);
  const streakFreezes = stats?.streakFreezes ?? 0;
  const weeklyXp = stats?.weeklyXp ?? 0;
  const finishedBattles = myBattles?.filter((b) => b.status === "finished") ?? [];
  const wins = finishedBattles.filter((b) => b.won).length;
  const losses = finishedBattles.filter((b) => !b.won && !b.tied).length;
  const ties = finishedBattles.filter((b) => b.tied).length;
  const totalXpFromBattles = finishedBattles.reduce((sum, b) => sum + (b.won ? (b.xpTransferred ?? 0) : -(b.xpTransferred ?? 0)), 0);

  // Categorize badges
  const streakBadges = allBadges?.filter((b) => b.slug.includes("streak")) || [];
  const xpBadges = allBadges?.filter((b) => b.slug.includes("xp")) || [];
  const achievementBadges = allBadges?.filter((b) => !b.slug.includes("streak") && !b.slug.includes("xp")) || [];

  const BadgeGrid = ({ badges }: { badges: typeof allBadges }) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {badges?.map((badge) => {
        const earned = earnedBadgeIds.has(badge.id);
        const earnedData = myBadges?.find((b) => b.badge.id === badge.id);
        return (
          <div
            key={badge.id}
            className={cn(
              "bg-white rounded-2xl border p-4 text-center transition-all shadow-sm",
              earned ? "border-amber-200 shadow-amber-50" : "border-border opacity-50 grayscale"
            )}
          >
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl",
              earned ? "bg-amber-50 border-2 border-amber-200" : "bg-slate-100"
            )}>
              {earned ? getBadgeEmoji(badge.slug) : <Lock className="w-5 h-5 text-slate-400" />}
            </div>
            <h3 className="font-semibold text-sm text-foreground mb-1">{badge.name}</h3>
            <p className="text-xs text-muted-foreground">{badge.description}</p>
            {earned && earnedData && (
              <p className="text-xs text-teal-600 mt-2 font-medium">
                Earned {new Date(earnedData.earnedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <AppLayout>
      <div className="container py-8 max-w-3xl mx-auto">
        {/* Profile Header */}
        <div className="bg-white border border-border rounded-2xl p-8 mb-6 text-center shadow-sm">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl font-display font-bold text-white">
              {(user?.name || "?")[0].toUpperCase()}
            </span>
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-1">{user?.name || "Student"}</h1>
          <p className="text-muted-foreground text-sm mb-4">{user?.email}</p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-sm font-bold">
              <Zap className="w-4 h-4" /> Level {stats?.level || 1}
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-sm font-bold">
              <Flame className="w-4 h-4" /> {stats?.streakDays || 0} day streak
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total XP", value: (stats?.xp ?? 0).toLocaleString(), icon: Star, iconCls: "text-amber-500", bg: "bg-amber-50 border-amber-200" },
            { label: "Weekly XP", value: weeklyXp.toLocaleString(), icon: Zap, iconCls: "text-blue-500", bg: "bg-blue-50 border-blue-200" },
            { label: "Topics Passed", value: `${totalPassed}`, icon: CheckCircle, iconCls: "text-teal-500", bg: "bg-teal-50 border-teal-200" },
            { label: "Badges Earned", value: `${myBadges?.length || 0}`, icon: Trophy, iconCls: "text-violet-500", bg: "bg-violet-50 border-violet-200" },
          ].map((stat) => (
            <div key={stat.label} className={`rounded-2xl border p-4 text-center ${stat.bg}`}>
              <div className="w-10 h-10 rounded-lg bg-white/60 flex items-center justify-center mx-auto mb-2">
                <stat.icon className={cn("w-5 h-5", stat.iconCls)} />
              </div>
              <div className="text-xl font-display font-bold text-foreground">{stat.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* XP Progress */}
        {stats && (
          <div className="bg-white border border-border rounded-2xl p-5 mb-6 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold text-foreground">Level {stats.level} Progress</span>
              <span className="text-sm text-muted-foreground">{stats.xpToNextLevel} XP to Level {stats.level + 1}</span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${stats.xpProgress * 100}%` }} />
            </div>
            <div className="flex justify-between mt-2 text-xs text-muted-foreground">
              <span>Level {stats.level}</span>
              <span>Level {stats.level + 1}</span>
            </div>
          </div>
        )}

        {/* Streak Freeze */}
        <div className="bg-white border border-border rounded-2xl p-5 mb-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-500" />
              <h2 className="font-bold text-foreground">Streak Freezes</h2>
            </div>
            <span className="text-xs text-muted-foreground">{streakFreezes} / 3 available</span>
          </div>
          <div className="flex items-center gap-3 mb-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "flex-1 h-10 rounded-xl border-2 flex items-center justify-center transition-all",
                  i < streakFreezes ? "bg-blue-100 border-blue-400" : "bg-slate-50 border-slate-200"
                )}
              >
                <Shield className={cn("w-5 h-5", i < streakFreezes ? "text-blue-500" : "text-slate-300")} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            A streak freeze protects your streak for one missed day. Costs <strong>100 XP</strong> each.
          </p>
          {streakFreezes < 3 ? (
            <button
              onClick={() => buyFreeze.mutate()}
              disabled={buyFreeze.isPending || (stats?.xp ?? 0) < 100}
              className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
            >
              {buyFreeze.isPending ? "Purchasing..." : `Buy Streak Freeze — 100 XP (${(stats?.xp ?? 0).toLocaleString()} available)`}
            </button>
          ) : (
            <div className="text-center text-sm text-blue-600 font-semibold py-2">You have the maximum 3 freezes!</div>
          )}
        </div>

        {/* Weak Topics (AI Tutor Suggestions) */}
        {weakTopics && weakTopics.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h2 className="font-bold text-foreground">Topics to Review</h2>
            </div>
            <p className="text-xs text-muted-foreground mb-3">These topics have your lowest quiz scores. The AI Tutor can help!</p>
            <div className="space-y-2">
              {weakTopics.map((t) => (
                <div key={t.topicId} className="flex items-center justify-between bg-white rounded-xl border border-amber-200 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-amber-500" />
                    <span className="text-sm font-semibold text-foreground">{t.topicName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">{t.attempts} attempt{t.attempts !== 1 ? "s" : ""}</span>
                    <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", Math.round(t.avgScore) >= 60 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700")}>
                      {Math.round(t.avgScore)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Battle History */}
        {(myBattles && myBattles.length > 0) && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold text-foreground flex items-center gap-2">
                <Swords className="w-5 h-5 text-red-500" /> Battle Record
              </h2>
              <span className="text-sm text-muted-foreground">{finishedBattles.length} battles</span>
            </div>
            {/* Win/Loss summary */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-green-600">{wins}</p>
                <p className="text-xs text-green-700 font-medium mt-0.5">Wins</p>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-red-600">{losses}</p>
                <p className="text-xs text-red-700 font-medium mt-0.5">Losses</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-slate-600">{ties}</p>
                <p className="text-xs text-slate-600 font-medium mt-0.5">Ties</p>
              </div>
            </div>
            {/* Net XP from battles */}
            <div className={cn(
              "rounded-xl border px-4 py-3 mb-4 flex items-center justify-between",
              totalXpFromBattles >= 0 ? "bg-teal-50 border-teal-200" : "bg-red-50 border-red-200"
            )}>
              <span className="text-sm font-medium text-foreground">Net XP from battles</span>
              <span className={cn("font-bold text-sm", totalXpFromBattles >= 0 ? "text-teal-700" : "text-red-600")}>
                {totalXpFromBattles >= 0 ? "+" : ""}{totalXpFromBattles} XP
              </span>
            </div>
            {/* Recent battles list */}
            <div className="space-y-2">
              {myBattles.slice(0, 5).map((b) => (
                <div key={b.id} className="flex items-center gap-3 bg-white border border-border rounded-xl px-4 py-3">
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0",
                    b.status !== "finished" ? "bg-yellow-100 text-yellow-600"
                    : b.tied ? "bg-slate-100 text-slate-600"
                    : b.won ? "bg-green-100 text-green-600"
                    : "bg-red-100 text-red-600"
                  )}>
                    {b.status !== "finished" ? "⏳" : b.tied ? "=" : b.won ? "W" : "L"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">vs {b.opponentName}</p>
                    <p className="text-xs text-muted-foreground">{b.topicName}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {b.status === "finished" ? (
                      <>
                        <p className="text-xs font-medium text-foreground">{b.myScore ?? 0}% vs {b.oppScore ?? 0}%</p>
                        <p className={cn("text-xs font-bold", b.won ? "text-green-600" : b.tied ? "text-slate-500" : "text-red-500")}>
                          {b.won ? `+${b.xpTransferred}` : b.tied ? "±0" : `-${b.xpTransferred}`} XP
                        </p>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground capitalize">{b.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Badges */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-display font-bold text-foreground">Badges</h2>
            <span className="text-sm text-muted-foreground">{myBadges?.length || 0} / {allBadges?.length || 0} earned</span>
          </div>

          {streakBadges.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" /> Streak Badges
              </h3>
              <BadgeGrid badges={streakBadges} />
            </div>
          )}
          {xpBadges.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" /> XP Milestones
              </h3>
              <BadgeGrid badges={xpBadges} />
            </div>
          )}
          {achievementBadges.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-violet-500" /> Achievements
              </h3>
              <BadgeGrid badges={achievementBadges} />
            </div>
          )}

          {(!allBadges || allBadges.length === 0) && (
            <div className="text-center py-12 text-muted-foreground bg-white border border-dashed border-border rounded-2xl">
              <Trophy className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>No badges defined yet. Complete quizzes to unlock achievements!</p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

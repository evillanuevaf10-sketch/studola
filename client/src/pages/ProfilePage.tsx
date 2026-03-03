import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Progress } from "@/components/ui/progress";
import { Flame, Star, Trophy, Zap, CheckCircle, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ProfilePage() {
  const { user } = useAuth();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery();
  const { data: allBadges } = trpc.gamification.allBadges.useQuery();
  const { data: allProgress } = trpc.progress.all.useQuery();

  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;
  const totalTopics = allProgress?.length || 0;
  const earnedBadgeIds = new Set(myBadges?.map((b) => b.badge.id) || []);

  return (
    <AppLayout>
      <div className="container py-8 max-w-3xl mx-auto">
        {/* Profile Header */}
        <div className="rounded-xl border border-border bg-card p-8 mb-6 text-center">
          <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl font-display font-bold text-primary">
              {(user?.name || "?")[0].toUpperCase()}
            </span>
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-1">{user?.name || "Student"}</h1>
          <p className="text-muted-foreground text-sm mb-4">{user?.email}</p>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/20 text-primary text-sm font-bold">
            <Zap className="w-4 h-4" /> Level {stats?.level || 1}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total XP", value: stats?.xp?.toLocaleString() || "0", icon: Star, color: "text-yellow-400", bg: "bg-yellow-400/10" },
            { label: "Day Streak", value: `${stats?.streakDays || 0}`, icon: Flame, color: "text-orange-400", bg: "bg-orange-400/10" },
            { label: "Topics Passed", value: `${totalPassed}`, icon: CheckCircle, color: "text-emerald-400", bg: "bg-emerald-400/10" },
            { label: "Badges Earned", value: `${myBadges?.length || 0}`, icon: Trophy, color: "text-violet-400", bg: "bg-violet-400/10" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-border bg-card p-4 text-center">
              <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center mx-auto mb-2", stat.bg)}>
                <stat.icon className={cn("w-5 h-5", stat.color)} />
              </div>
              <div className="text-xl font-display font-bold text-foreground">{stat.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* XP Progress */}
        {stats && (
          <div className="rounded-xl border border-border bg-card p-5 mb-6">
            <div className="flex items-center justify-between mb-3">
              <span className="font-medium text-foreground">Level {stats.level} Progress</span>
              <span className="text-sm text-muted-foreground">{stats.xpToNextLevel} XP to Level {stats.level + 1}</span>
            </div>
            <Progress value={stats.xpProgress * 100} className="h-3" />
            <div className="flex justify-between mt-2 text-xs text-muted-foreground">
              <span>Level {stats.level}</span>
              <span>Level {stats.level + 1}</span>
            </div>
          </div>
        )}

        {/* Badges */}
        <div>
          <h2 className="text-xl font-display font-bold text-foreground mb-4">Badges</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {allBadges?.map((badge) => {
              const earned = earnedBadgeIds.has(badge.id);
              const earnedData = myBadges?.find((b) => b.badge.id === badge.id);
              return (
                <div
                  key={badge.id}
                  className={cn(
                    "rounded-xl border p-4 text-center transition-all",
                    earned ? "border-border bg-card" : "border-border/50 bg-card/50 opacity-50"
                  )}
                >
                  <div className={cn("w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3", earned ? "bg-yellow-400/20" : "bg-muted")}>
                    {earned ? (
                      <Trophy className="w-6 h-6 text-yellow-400" />
                    ) : (
                      <Lock className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                  <h3 className="font-medium text-sm text-foreground mb-1">{badge.name}</h3>
                  <p className="text-xs text-muted-foreground">{badge.description}</p>
                  {earned && earnedData && (
                    <p className="text-xs text-primary mt-2">
                      Earned {new Date(earnedData.earnedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

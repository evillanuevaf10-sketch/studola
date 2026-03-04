import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Flame, Star, Trophy, Zap, CheckCircle, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ProfilePage() {
  const { user } = useAuth();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery();
  const { data: allBadges } = trpc.gamification.allBadges.useQuery();
  const { data: allProgress } = trpc.progress.all.useQuery();

  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;
  const earnedBadgeIds = new Set(myBadges?.map((b) => b.badge.id) || []);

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
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-sm font-bold">
            <Zap className="w-4 h-4" /> Level {stats?.level || 1}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total XP", value: stats?.xp?.toLocaleString() || "0", icon: Star, iconCls: "text-amber-500", bg: "bg-amber-50 border-amber-200" },
            { label: "Day Streak", value: `${stats?.streakDays || 0}`, icon: Flame, iconCls: "text-orange-500", bg: "bg-orange-50 border-orange-200" },
            { label: "Topics Passed", value: `${totalPassed}`, icon: CheckCircle, iconCls: "text-teal-500", bg: "bg-teal-50 border-teal-200" },
            { label: "Badges Earned", value: `${myBadges?.length || 0}`, icon: Trophy, iconCls: "text-blue-500", bg: "bg-blue-50 border-blue-200" },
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
                    "bg-white rounded-2xl border p-4 text-center transition-all shadow-sm",
                    earned ? "border-border" : "border-border opacity-50"
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3",
                    earned ? "bg-amber-50 border border-amber-200" : "bg-slate-100"
                  )}>
                    {earned ? (
                      <Trophy className="w-6 h-6 text-amber-500" />
                    ) : (
                      <Lock className="w-5 h-5 text-slate-400" />
                    )}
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
        </div>
      </div>
    </AppLayout>
  );
}

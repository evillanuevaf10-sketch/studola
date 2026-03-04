import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { BookOpen, Flame, Star, Trophy, ChevronRight, CheckCircle, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data: exams } = trpc.exams.list.useQuery();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery();
  const { data: allProgress } = trpc.progress.all.useQuery();

  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;

  const examColors: Record<string, { dot: string; bg: string }> = {
    step1:  { dot: "#2563EB", bg: "#EFF6FF" },
    step2:  { dot: "#0891B2", bg: "#ECFEFF" },
    comlex: { dot: "#7C3AED", bg: "#F5F3FF" },
    shelf:  { dot: "#059669", bg: "#ECFDF5" },
  };

  const statCards = [
    { label: "Total XP",      value: stats?.xp ?? 0,              icon: Star,         iconCls: "text-yellow-500", bgCls: "bg-yellow-50" },
    { label: "Current Level", value: `Lv. ${stats?.level ?? 1}`,  icon: Zap,          iconCls: "text-violet-600", bgCls: "bg-violet-50" },
    { label: "Day Streak",    value: `${stats?.streakDays ?? 0}`,  icon: Flame,        iconCls: "text-orange-500", bgCls: "bg-orange-50" },
    { label: "Topics Passed", value: totalPassed,                  icon: CheckCircle,  iconCls: "text-emerald-600", bgCls: "bg-emerald-50" },
  ];

  return (
    <AppLayout>
      <div className="container py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold text-foreground">
            Welcome back, {user?.name?.split(" ")[0] || "Student"} 👋
          </h1>
          <p className="text-muted-foreground mt-1">Keep the momentum going. Every card counts.</p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {statCards.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-border bg-white p-5 shadow-sm">
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center mb-3", stat.bgCls)}>
                <stat.icon className={cn("w-5 h-5", stat.iconCls)} />
              </div>
              <div className="text-2xl font-display font-bold text-foreground">{stat.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* XP Progress */}
        {stats && (
          <div className="rounded-2xl border border-border bg-white p-5 mb-8 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-foreground">Level {stats.level} → Level {stats.level + 1}</span>
              <span className="text-sm text-muted-foreground">{stats.xpToNextLevel} XP to go</span>
            </div>
            <Progress value={stats.xpProgress * 100} className="h-2.5" />
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Exam Selection */}
          <div className="lg:col-span-2">
            <h2 className="text-xl font-display font-bold text-foreground mb-4">Choose Your Exam</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {exams?.map((exam) => {
                const colors = examColors[exam.slug] ?? { dot: "#2563EB", bg: "#EFF6FF" };
                return (
                  <button
                    key={exam.id}
                    onClick={() => navigate(`/exam/${exam.slug}`)}
                    className="card-hover rounded-2xl border border-border bg-white p-6 text-left group shadow-sm"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: colors.bg }}
                      >
                        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: colors.dot }} />
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                    <h3 className="font-display font-semibold text-foreground mb-1">{exam.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2">{exam.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Badges */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold text-foreground">Recent Badges</h2>
              <button onClick={() => navigate("/profile")} className="text-sm text-primary hover:underline font-medium">
                View all
              </button>
            </div>
            {myBadges && myBadges.length > 0 ? (
              <div className="space-y-3">
                {myBadges.slice(0, 5).map(({ badge }) => (
                  <div key={badge.id} className="flex items-center gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${badge.color || "#F59E0B"}20` }}
                    >
                      <Trophy className="w-5 h-5" style={{ color: badge.color || "#F59E0B" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-foreground">{badge.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{badge.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-slate-50 p-8 text-center">
                <div className="w-12 h-12 rounded-full bg-yellow-50 flex items-center justify-center mx-auto mb-3">
                  <Trophy className="w-6 h-6 text-yellow-500" />
                </div>
                <p className="text-sm text-muted-foreground mb-4">Complete quizzes to earn your first badge!</p>
                <Button size="sm" className="rounded-full" onClick={() => navigate("/exam/step1")}>
                  <BookOpen className="w-4 h-4 mr-1.5" /> Start Studying
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

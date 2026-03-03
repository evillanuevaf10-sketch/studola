import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { BookOpen, Flame, Star, Trophy, ChevronRight, Lock, CheckCircle, Clock, Zap } from "lucide-react";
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
  const totalTopics = allProgress?.length || 0;

  const examColors: Record<string, string> = {
    step1: "#6366f1",
    step2: "#10b981",
    comlex: "#f59e0b",
    shelf: "#ec4899",
  };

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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total XP", value: stats?.xp || 0, icon: Star, color: "text-yellow-400", bg: "bg-yellow-400/10" },
            { label: "Current Level", value: `Lv. ${stats?.level || 1}`, icon: Zap, color: "text-violet-400", bg: "bg-violet-400/10" },
            { label: "Day Streak", value: `${stats?.streakDays || 0} days`, icon: Flame, color: "text-orange-400", bg: "bg-orange-400/10" },
            { label: "Topics Passed", value: `${totalPassed}`, icon: CheckCircle, color: "text-emerald-400", bg: "bg-emerald-400/10" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-border bg-card p-5">
              <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center mb-3", stat.bg)}>
                <stat.icon className={cn("w-5 h-5", stat.color)} />
              </div>
              <div className="text-2xl font-display font-bold text-foreground">{stat.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* XP Progress to next level */}
        {stats && (
          <div className="rounded-xl border border-border bg-card p-5 mb-8">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-foreground">Level {stats.level} → Level {stats.level + 1}</span>
              <span className="text-sm text-muted-foreground">{stats.xpToNextLevel} XP to go</span>
            </div>
            <Progress value={stats.xpProgress * 100} className="h-2.5" />
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Exam Selection */}
          <div className="lg:col-span-2">
            <h2 className="text-xl font-display font-bold text-foreground mb-4">Choose Your Exam</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {exams?.map((exam) => (
                <button
                  key={exam.id}
                  onClick={() => navigate(`/exam/${exam.slug}`)}
                  className="card-hover rounded-xl border border-border bg-card p-6 text-left group"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${examColors[exam.slug] || "#6366f1"}20` }}>
                      <div className="w-4 h-4 rounded-full" style={{ backgroundColor: examColors[exam.slug] || "#6366f1" }} />
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                  </div>
                  <h3 className="font-display font-semibold text-foreground mb-1">{exam.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">{exam.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Badges */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold text-foreground">Recent Badges</h2>
              <button onClick={() => navigate("/profile")} className="text-sm text-primary hover:underline">View all</button>
            </div>
            {myBadges && myBadges.length > 0 ? (
              <div className="space-y-3">
                {myBadges.slice(0, 5).map(({ badge, earnedAt }) => (
                  <div key={badge.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg" style={{ backgroundColor: `${badge.color}20` }}>
                      <Trophy className="w-5 h-5" style={{ color: badge.color || "#f59e0b" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm text-foreground">{badge.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{badge.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center">
                <Trophy className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Complete quizzes to earn your first badge!</p>
                <Button size="sm" className="mt-4" onClick={() => navigate("/exam/step1")}>
                  Start Studying
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

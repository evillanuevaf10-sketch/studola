import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { BookOpen, Flame, Star, Trophy, ChevronRight, CheckCircle, Zap, Brain, Sparkles } from "lucide-react";

export default function Dashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data: exams } = trpc.exams.list.useQuery();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery();
  const { data: allProgress } = trpc.progress.all.useQuery();

  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;
  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const xpProgress = stats?.xpProgress ?? 0;
  const xpToNextLevel = stats?.xpToNextLevel ?? level * 200;

  const statCards = [
    {
      label: "Total XP",
      value: xp.toLocaleString(),
      icon: Star,
      cardCls: "stat-card-orange",
      iconCls: "text-yellow-400",
    },
    {
      label: "Level",
      value: `Lv. ${level}`,
      icon: Zap,
      cardCls: "stat-card-purple",
      iconCls: "text-purple-400",
    },
    {
      label: "Day Streak",
      value: `${stats?.streakDays ?? 0}🔥`,
      icon: Flame,
      cardCls: "stat-card-orange",
      iconCls: "text-orange-400",
    },
    {
      label: "Topics Passed",
      value: totalPassed,
      icon: CheckCircle,
      cardCls: "stat-card-green",
      iconCls: "text-green-400",
    },
  ];

  const examConfig: Record<string, { cardCls: string; iconColor: string; icon: typeof Brain }> = {
    mcat:  { cardCls: "exam-card-mcat",  iconColor: "text-purple-400", icon: Brain },
    step2: { cardCls: "exam-card-step2", iconColor: "text-green-400",  icon: BookOpen },
  };

  return (
    <AppLayout>
      <div className="container py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">
            Welcome back,{" "}
            <span className="gradient-text">{user?.name?.split(" ")[0] || "Student"}</span> 👋
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Keep the momentum going. Every card counts.
          </p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {statCards.map((s) => (
            <div key={s.label} className={`rounded-2xl p-5 ${s.cardCls}`}>
              <s.icon className={`w-5 h-5 mb-3 ${s.iconCls}`} />
              <div className="text-2xl font-black text-foreground">{s.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5 font-medium">{s.label}</div>
            </div>
          ))}
        </div>

        {/* XP Progress */}
        <div className="glass-card p-5 mb-8">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-bold text-foreground">
                Level {level} → Level {level + 1}
              </span>
            </div>
            <span className="text-xs text-muted-foreground font-medium">{xpToNextLevel} XP to go</span>
          </div>
          <div className="xp-bar">
            <div className="xp-bar-fill" style={{ width: `${xpProgress * 100}%` }} />
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Exam Selection */}
          <div className="lg:col-span-2">
            <h2 className="text-xl font-bold text-foreground mb-4">Choose Your Exam</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {exams?.map((exam) => {
                const cfg = examConfig[exam.slug] ?? examConfig["mcat"];
                const Icon = cfg.icon;
                return (
                  <button
                    key={exam.id}
                    onClick={() => navigate(`/exam/${exam.slug}`)}
                    className={`glass-card-hover p-6 text-left group ${cfg.cardCls}`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-11 h-11 rounded-xl glass flex items-center justify-center">
                        <Icon className={`w-5 h-5 ${cfg.iconColor}`} />
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </div>
                    <h3 className="font-bold text-foreground mb-1">{exam.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2">{exam.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Badges */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-foreground">Badges</h2>
              <button
                onClick={() => navigate("/profile")}
                className="text-sm text-purple-400 hover:text-purple-300 font-semibold transition-colors"
              >
                View all
              </button>
            </div>
            {myBadges && myBadges.length > 0 ? (
              <div className="space-y-3">
                {myBadges.slice(0, 5).map(({ badge }) => (
                  <div key={badge.id} className="glass-card flex items-center gap-3 p-4">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${badge.color || "#A855F7"}25` }}
                    >
                      <Trophy className="w-5 h-5" style={{ color: badge.color || "#A855F7" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-foreground">{badge.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{badge.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass-card p-8 text-center border border-dashed border-border/60">
                <div className="w-12 h-12 rounded-full stat-card-orange flex items-center justify-center mx-auto mb-3">
                  <Trophy className="w-6 h-6 text-yellow-400" />
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Complete quizzes to earn your first badge!
                </p>
                <button
                  onClick={() => navigate("/study")}
                  className="btn-gradient px-5 py-2 text-sm font-bold text-white rounded-full inline-flex items-center gap-2"
                >
                  <BookOpen className="w-4 h-4" />
                  Start Studying
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

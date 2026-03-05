import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { BookOpen, Flame, Star, Trophy, ChevronRight, CheckCircle, Zap, Brain, Sparkles, PlayCircle, ArrowRight } from "lucide-react";

export default function Dashboard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data: exams } = trpc.exams.list.useQuery();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery();
  const { data: allProgress } = trpc.progress.all.useQuery();
  const { data: lastStudied } = trpc.progress.lastStudied.useQuery();
  const { data: examSummary } = trpc.progress.examSummary.useQuery();

  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;
  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const xpProgress = stats?.xpProgress ?? 0;
  const xpToNextLevel = stats?.xpToNextLevel ?? level * 200;

  const statCards = [
    { label: "Total XP", value: xp.toLocaleString(), icon: Star, bg: "bg-amber-50", border: "border-amber-200", iconCls: "text-amber-500" },
    { label: "Level", value: `Lv. ${level}`, icon: Zap, bg: "bg-blue-50", border: "border-blue-200", iconCls: "text-blue-500" },
    { label: "Day Streak", value: `${stats?.streakDays ?? 0} 🔥`, icon: Flame, bg: "bg-orange-50", border: "border-orange-200", iconCls: "text-orange-500" },
    { label: "Topics Passed", value: totalPassed, icon: CheckCircle, bg: "bg-teal-50", border: "border-teal-200", iconCls: "text-teal-500" },
  ];

  const examConfig: Record<string, { bg: string; border: string; iconBg: string; iconColor: string; icon: typeof Brain; progressColor: string }> = {
    mcat:  { bg: "bg-blue-50 hover:bg-blue-100",   border: "border-blue-200",  iconBg: "bg-blue-100",  iconColor: "text-blue-600",  icon: Brain,    progressColor: "bg-blue-500" },
    step2: { bg: "bg-teal-50 hover:bg-teal-100",   border: "border-teal-200",  iconBg: "bg-teal-100",  iconColor: "text-teal-600",  icon: BookOpen, progressColor: "bg-teal-500" },
  };

  // Build progress lookup by examSlug
  const examProgressMap: Record<string, { total: number; passed: number }> = {};
  if (examSummary) {
    for (const s of examSummary) {
      examProgressMap[s.examSlug] = { total: s.totalTopics, passed: s.passedTopics };
    }
  }

  return (
    <AppLayout>
      <div className="container py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-display font-800 text-foreground">
            Welcome back, <span className="gradient-text">{user?.name?.split(" ")[0] || "Student"}</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Keep the momentum going. Every card counts.
          </p>
        </div>

        {/* Continue where you left off */}
        {lastStudied && (
          <div className="mb-8">
            <button
              onClick={() => navigate(`/exam/${lastStudied.examSlug}/subject/${lastStudied.subjectSlug}/topic/${lastStudied.topicId}/flashcards`)}
              className="w-full bg-gradient-to-r from-teal-500 to-cyan-600 rounded-2xl p-5 text-left group hover:from-teal-600 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg animate-banner-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                    <PlayCircle className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white uppercase tracking-widest mb-1 opacity-90">
                      ▶ Continue where you left off
                    </p>
                    <h3 className="text-lg font-display font-700 text-white leading-tight">
                      {lastStudied.topicName}
                    </h3>
                    <p className="text-sm text-white/80 mt-0.5">
                      {lastStudied.subjectName} · {lastStudied.examName}
                      {lastStudied.lastCardIndex > 0 && (
                        <span className="ml-2 text-white/90 font-semibold">
                          · Card {lastStudied.lastCardIndex + 1}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-6 h-6 text-white/80 group-hover:text-white group-hover:translate-x-1 transition-all flex-shrink-0" />
              </div>
            </button>
          </div>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {statCards.map((s) => (
            <div key={s.label} className={`rounded-2xl p-5 border ${s.bg} ${s.border}`}>
              <s.icon className={`w-5 h-5 mb-3 ${s.iconCls}`} />
              <div className="text-2xl font-display font-bold text-foreground">{s.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5 font-medium">{s.label}</div>
            </div>
          ))}
        </div>

        {/* XP Progress */}
        <div className="bg-white border border-border rounded-2xl p-5 mb-8 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-500" />
              <span className="text-sm font-bold text-foreground">
                Level {level} → Level {level + 1}
              </span>
            </div>
            <span className="text-xs text-muted-foreground font-medium">{xpToNextLevel} XP to go</span>
          </div>
          <div className="progress-bar">
            <div className="progress-bar-fill" style={{ width: `${xpProgress * 100}%` }} />
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Exam Selection */}
          <div className="lg:col-span-2">
            <h2 className="text-xl font-display font-700 text-foreground mb-4">Choose Your Exam</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {exams?.map((exam) => {
                const cfg = examConfig[exam.slug] ?? examConfig["mcat"];
                const Icon = cfg.icon;
                return (
                  <button
                    key={exam.id}
                    onClick={() => navigate(`/exam/${exam.slug}`)}
                    className={`rounded-2xl p-6 text-left group border transition-colors ${cfg.bg} ${cfg.border}`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className={`w-11 h-11 rounded-xl ${cfg.iconBg} flex items-center justify-center`}>
                        <Icon className={`w-5 h-5 ${cfg.iconColor}`} />
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </div>
                    <h3 className="font-display font-700 text-foreground mb-1">{exam.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-4">{exam.description}</p>
                    {/* Progress bar */}
                    {(() => {
                      const prog = examProgressMap[exam.slug];
                      if (!prog || prog.total === 0) return null;
                      const pct = Math.round((prog.passed / prog.total) * 100);
                      return (
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs text-muted-foreground font-medium">Progress</span>
                            <span className="text-xs font-bold text-foreground">{prog.passed} / {prog.total} topics</span>
                          </div>
                          <div className="w-full h-2.5 bg-white/60 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${cfg.progressColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">{pct}% complete</p>
                        </div>
                      );
                    })()}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Badges */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-700 text-foreground">Badges</h2>
              <button
                onClick={() => navigate("/profile")}
                className="text-sm text-teal-600 hover:text-teal-700 font-semibold transition-colors"
              >
                View all
              </button>
            </div>
            {myBadges && myBadges.length > 0 ? (
              <div className="space-y-3">
                {myBadges.slice(0, 5).map(({ badge }) => (
                  <div key={badge.id} className="bg-white border border-border rounded-xl flex items-center gap-3 p-4 shadow-sm">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${badge.color || "#0d9488"}20` }}
                    >
                      <Trophy className="w-5 h-5" style={{ color: badge.color || "#0d9488" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-foreground">{badge.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{badge.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white border border-dashed border-border rounded-2xl p-8 text-center">
                <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-3">
                  <Trophy className="w-6 h-6 text-amber-500" />
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Complete quizzes to earn your first badge!
                </p>
                <button
                  onClick={() => navigate("/dashboard")}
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

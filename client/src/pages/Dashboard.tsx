import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { BookOpen, Flame, Star, Trophy, ChevronRight, CheckCircle, Zap, Brain, PlayCircle, ArrowRight } from "lucide-react";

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
  const xpRemaining = Math.round((1 - xpProgress) * xpToNextLevel);

  const statCards = [
    {
      label: "Total XP",
      value: xp.toLocaleString(),
      icon: Star,
      bg: "from-amber-50 to-orange-50",
      border: "border-amber-200/70",
      iconBg: "bg-amber-100",
      iconColor: "text-amber-600",
      valueColor: "text-amber-700",
    },
    {
      label: "Level",
      value: `Lv. ${level}`,
      icon: Zap,
      bg: "from-blue-50 to-indigo-50",
      border: "border-blue-200/70",
      iconBg: "bg-blue-100",
      iconColor: "text-blue-600",
      valueColor: "text-blue-700",
    },
    {
      label: "Day Streak",
      value: `${stats?.streakDays ?? 0} 🔥`,
      icon: Flame,
      bg: "from-orange-50 to-red-50",
      border: "border-orange-200/70",
      iconBg: "bg-orange-100",
      iconColor: "text-orange-500",
      valueColor: "text-orange-700",
    },
    {
      label: "Topics Passed",
      value: String(totalPassed),
      icon: CheckCircle,
      bg: "from-teal-50 to-emerald-50",
      border: "border-teal-200/70",
      iconBg: "bg-teal-100",
      iconColor: "text-teal-600",
      valueColor: "text-teal-700",
    },
  ];

  const examConfig: Record<string, {
    iconBg: string; iconColor: string;
    icon: typeof Brain; progressFrom: string; progressTo: string; ringColor: string;
  }> = {
    mcat: {
      iconBg: "bg-blue-100", iconColor: "text-blue-600",
      icon: Brain,
      progressFrom: "oklch(0.55 0.24 252)", progressTo: "oklch(0.50 0.22 268)",
      ringColor: "ring-blue-200/80",
    },
    step2: {
      iconBg: "bg-teal-100", iconColor: "text-teal-600",
      icon: BookOpen,
      progressFrom: "oklch(0.50 0.19 196)", progressTo: "oklch(0.62 0.21 162)",
      ringColor: "ring-teal-200/80",
    },
  };

  const examProgressMap: Record<string, { total: number; passed: number }> = {};
  if (examSummary) {
    for (const s of examSummary) {
      examProgressMap[s.examSlug] = { total: s.totalTopics, passed: s.passedTopics };
    }
  }

  return (
    <AppLayout>
      <div className="container py-10 max-w-6xl">

        {/* ── Welcome ── */}
        <div className="mb-10">
          <h1 className="text-4xl font-display font-extrabold tracking-tight text-foreground leading-tight">
            Welcome back,{" "}
            <span className="gradient-text">{user?.name?.split(" ")[0] || "Student"}</span>
          </h1>
          <p className="text-muted-foreground mt-2 text-base leading-relaxed">
            Keep the momentum going. Every card counts.
          </p>
        </div>

        {/* ── Continue Banner ── */}
        {lastStudied && (
          <div className="mb-10">
            <button
              onClick={() => navigate(`/exam/${lastStudied.examSlug}/subject/${lastStudied.subjectSlug}/topic/${lastStudied.topicId}/flashcards`)}
              className="w-full rounded-2xl text-left group transition-all animate-banner-pulse overflow-hidden"
              style={{
                background: "linear-gradient(135deg, oklch(0.50 0.19 196) 0%, oklch(0.44 0.20 210) 50%, oklch(0.38 0.22 225) 100%)",
                boxShadow: "0 4px 24px oklch(0.50 0.19 196 / 0.32), 0 1px 0 oklch(1 0 0 / 0.10) inset, 0 0 0 1px oklch(0.50 0.19 196 / 0.20)",
              }}
            >
              <div className="p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-5">
                  <div className="w-14 h-14 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0 border border-white/20">
                    <PlayCircle className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold text-white/70 uppercase tracking-[0.14em] mb-1.5">
                      ▶ Continue where you left off
                    </p>
                    <h3 className="text-xl font-display font-extrabold text-white leading-tight tracking-tight">
                      {lastStudied.topicName}
                    </h3>
                    <p className="text-sm text-white/70 mt-1">
                      {lastStudied.subjectName} · {lastStudied.examName}
                      {lastStudied.lastCardIndex > 0 && (
                        <span className="ml-2 font-bold text-white/90">
                          · Card {lastStudied.lastCardIndex + 1}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0 group-hover:bg-white/25 transition-colors border border-white/20">
                  <ArrowRight className="w-5 h-5 text-white" />
                </div>
              </div>
            </button>
          </div>
        )}

        {/* ── Stat Cards ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {statCards.map((card) => (
            <div
              key={card.label}
              className={`rounded-2xl border bg-gradient-to-br p-5 ${card.bg} ${card.border}`}
              style={{
                boxShadow: "0 0 0 1px oklch(0 0 0 / 0.03), 0 1px 2px oklch(0 0 0 / 0.06), 0 4px 16px oklch(0 0 0 / 0.04)",
              }}
            >
              <div className={`w-9 h-9 rounded-xl ${card.iconBg} flex items-center justify-center mb-3`}>
                <card.icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
              </div>
              <div className={`text-3xl font-display font-extrabold tracking-tight ${card.valueColor}`}>
                {card.value}
              </div>
              <div className="text-xs text-muted-foreground font-medium mt-1">{card.label}</div>
            </div>
          ))}
        </div>

        {/* ── XP Level Progress ── */}
        <div
          className="rounded-2xl border border-border/60 bg-card p-5 mb-10"
          style={{
            boxShadow: "0 0 0 1px oklch(0 0 0 / 0.03), 0 1px 2px oklch(0 0 0 / 0.05), 0 4px 16px oklch(0 0 0 / 0.04)",
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-blue-500" />
              <span className="text-sm font-bold text-foreground">Level {level} → Level {level + 1}</span>
            </div>
            <span className="text-sm font-semibold text-muted-foreground">{xpRemaining} XP to go</span>
          </div>
          <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${xpProgress * 100}%`,
                background: "linear-gradient(90deg, oklch(0.50 0.19 196), oklch(0.55 0.24 252))",
              }}
            />
          </div>
        </div>

        {/* ── Exams + Badges ── */}
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <h2 className="text-xl font-display font-bold tracking-tight text-foreground mb-5">Choose Your Exam</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {exams?.map((exam) => {
                const cfg = examConfig[exam.slug] ?? examConfig["mcat"];
                const Icon = cfg.icon;
                const prog = examProgressMap[exam.slug];
                const pct = prog && prog.total > 0 ? Math.round((prog.passed / prog.total) * 100) : 0;
                return (
                  <button
                    key={exam.id}
                    onClick={() => navigate(`/exam/${exam.slug}`)}
                    className="glass-card-hover rounded-2xl p-6 text-left group"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <div className={`w-12 h-12 rounded-xl ${cfg.iconBg} flex items-center justify-center ring-4 ${cfg.ringColor}`}>
                        <Icon className={`w-6 h-6 ${cfg.iconColor}`} />
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h3 className="font-display font-extrabold text-foreground text-lg tracking-tight mb-1">{exam.name}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-5 leading-relaxed">{exam.description}</p>
                    {prog && prog.total > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-muted-foreground font-medium">Progress</span>
                          <span className="text-xs font-bold text-foreground">{prog.passed} / {prog.total} · {pct}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${pct}%`,
                              background: `linear-gradient(90deg, ${cfg.progressFrom}, ${cfg.progressTo})`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Badges ── */}
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-display font-bold tracking-tight text-foreground">Badges</h2>
              <button
                onClick={() => navigate("/profile")}
                className="text-sm text-primary hover:opacity-80 font-semibold transition-opacity flex items-center gap-1"
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {myBadges && myBadges.length > 0 ? (
              <div className="space-y-3">
                {myBadges.slice(0, 5).map(({ badge }) => (
                  <div
                    key={badge.id}
                    className="rounded-xl border border-border/60 bg-card flex items-center gap-3 p-4"
                    style={{ boxShadow: "0 1px 2px oklch(0 0 0 / 0.05), 0 4px 12px oklch(0 0 0 / 0.04)" }}
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: `${badge.color || "#0d9488"}18` }}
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
              <div
                className="rounded-2xl border border-dashed border-border bg-card p-8 text-center"
                style={{ boxShadow: "0 1px 2px oklch(0 0 0 / 0.04)" }}
              >
                <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-3">
                  <Trophy className="w-6 h-6 text-amber-500" />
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

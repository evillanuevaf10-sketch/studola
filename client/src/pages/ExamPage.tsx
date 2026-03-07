import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ChevronRight, ArrowLeft, BookOpen, FlaskConical, Atom, Microscope, Zap, Brain, FileText, Grid3X3 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageTitle } from "@/hooks/usePageTitle";

const subjectIcons: Record<string, React.ElementType> = {
  biology:      Microscope,
  biochemistry: FlaskConical,
  "gen-chem":   Atom,
  "org-chem":   FlaskConical,
  physics:      Zap,
  "psych-soc":  Brain,
  cars:         FileText,
};

// Neon-tinted card styles for dark theme
const subjectCardStyles: Record<string, { card: string; iconColor: string; glowColor: string }> = {
  biology:      { card: "stat-card-green",  iconColor: "text-green-400",  glowColor: "#22c55e" },
  biochemistry: { card: "stat-card-purple", iconColor: "text-purple-400", glowColor: "#a855f7" },
  "gen-chem":   { card: "stat-card-purple", iconColor: "text-blue-400",   glowColor: "#3b82f6" },
  "org-chem":   { card: "stat-card-orange", iconColor: "text-orange-400", glowColor: "#f97316" },
  physics:      { card: "stat-card-orange", iconColor: "text-red-400",    glowColor: "#ef4444" },
  "psych-soc":  { card: "stat-card-pink",   iconColor: "text-pink-400",   glowColor: "#ec4899" },
  cars:         { card: "stat-card-purple", iconColor: "text-cyan-400",   glowColor: "#06b6d4" },
};

const examConfig: Record<string, { label: string; gradient: string }> = {
  mcat:  { label: "MCAT",            gradient: "gradient-text" },
  step2: { label: "USMLE Step 2 CK", gradient: "gradient-text-green" },
};

export default function ExamPage() {
  const params = useParams<{ examSlug: string }>();
  const [, navigate] = useLocation();
  const { data: exam, isLoading: examLoading } = trpc.exams.bySlug.useQuery({ slug: params.examSlug }, { staleTime: 10 * 60 * 1000 });
  const { data: subjects, isLoading: subjectsLoading } = trpc.subjects.byExam.useQuery({ examSlug: params.examSlug }, { staleTime: 10 * 60 * 1000 });
  const { data: subjectSummary } = trpc.progress.subjectSummary.useQuery({ examSlug: params.examSlug });

  const cfg = examConfig[params.examSlug] ?? examConfig["mcat"];

  // Build subject progress lookup
  const subjectProgressMap: Record<string, { total: number; passed: number }> = {};
  let totalTopics = 0;
  let totalPassed = 0;
  if (subjectSummary) {
    for (const s of subjectSummary) {
      subjectProgressMap[s.subjectSlug] = { total: s.totalTopics, passed: s.passedTopics };
      totalTopics += s.totalTopics;
      totalPassed += s.passedTopics;
    }
  }
  const examPct = totalTopics > 0 ? Math.round((totalPassed / totalTopics) * 100) : 0;

  usePageTitle("Exam");

  if (params.examSlug === "step2") {
    return (
      <AppLayout>
        <div className="container py-16 flex flex-col items-center justify-center text-center">
          <button
            onClick={() => navigate("/dashboard")}
            className="self-start mb-8 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <div className="w-20 h-20 rounded-3xl bg-amber-100 border-2 border-amber-200 flex items-center justify-center mb-6">
            <BookOpen className="w-10 h-10 text-amber-500" />
          </div>
          <span className="text-xs font-bold uppercase tracking-widest bg-amber-100 text-amber-700 px-3 py-1.5 rounded-full border border-amber-200 mb-4">Coming Soon</span>
          <h1 className="text-3xl font-black text-foreground mb-3">USMLE Step 2 CK</h1>
          <p className="text-muted-foreground max-w-md text-sm leading-relaxed">
            Step 2 CK content is under development. We're building comprehensive question banks, flashcard decks, and clinical reasoning passages — stay tuned.
          </p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-8">
        {/* Breadcrumb */}
        <nav className="mb-5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <button onClick={() => navigate("/dashboard")} className="hover:text-foreground transition-colors font-medium">Dashboard</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="text-foreground font-semibold">{exam?.name ?? params.examSlug.toUpperCase()}</span>
        </nav>

        {examLoading ? (
          <div className="space-y-4 mb-8">
            <Skeleton className="h-10 w-64 bg-secondary/60" />
            <Skeleton className="h-5 w-96 bg-secondary/60" />
          </div>
        ) : (
          <div className="mb-8">
            <h1 className="text-3xl font-black text-foreground mb-2">
              <span className={cfg.gradient}>{exam?.name}</span>
            </h1>
            <p className="text-muted-foreground max-w-2xl text-sm mb-6">{exam?.description}</p>
            {/* Overall exam progress bar */}
            {totalTopics > 0 && (
              <div className="bg-white border border-border rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <span className="text-base font-bold text-foreground">Overall Progress</span>
                    <span className="ml-2 text-sm text-muted-foreground">{exam?.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black text-teal-600">{examPct}%</span>
                    <p className="text-xs text-muted-foreground">{totalPassed} / {totalTopics} topics passed</p>
                  </div>
                </div>
                <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-500 transition-all duration-500"
                    style={{ width: `${examPct}%` }}
                  />
                </div>
                {examPct === 100 && (
                  <p className="text-sm font-bold text-teal-600 mt-2 text-center">Exam complete! 🎉</p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-foreground">Subjects</h2>
          <button
            onClick={() => navigate(`/exam/${params.examSlug}/heatmap`)}
            className="flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:text-teal-700 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 rounded-xl transition-colors"
          >
            <Grid3X3 className="w-4 h-4" />
            Mastery Heatmap
          </button>
        </div>
        {subjectsLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(7)].map((_, i) => (
              <Skeleton key={i} className="h-36 rounded-2xl bg-secondary/60" />
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects?.map((subject, subjectIndex) => {
              const Icon = subjectIcons[subject.slug] ?? BookOpen;
              const style = subjectCardStyles[subject.slug] ?? subjectCardStyles["biology"];
              const prog = subjectProgressMap[subject.slug];
              const isFirstUnstarted = subjectIndex === 0 && totalPassed === 0;
              return (
                <button
                  key={subject.id}
                  onClick={() => navigate(`/exam/${params.examSlug}/subject/${subject.slug}`)}
                  className={`glass-card-hover p-6 text-left group relative ${style.card}`}
                >
                  {isFirstUnstarted && (
                    <div className="absolute -top-2 -right-2 z-10">
                      <span className="bg-teal-500 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-md">Start here →</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl glass flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${style.iconColor}`} />
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                  </div>
                  <h3 className="font-bold text-foreground mb-1">{subject.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{subject.description}</p>
                  {/* Progress bar */}
                  {(() => {
                    const prog = subjectProgressMap[subject.slug];
                    if (!prog || prog.total === 0) return null;
                    const pct = Math.round((prog.passed / prog.total) * 100);
                    return (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-muted-foreground">{prog.passed}/{prog.total} topics</span>
                          <span className="text-xs font-bold text-foreground">{pct}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-200/40 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-400 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

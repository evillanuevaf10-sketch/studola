import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ChevronRight, ArrowLeft, BookOpen, FlaskConical, Atom, Microscope, Zap, Brain, FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const subjectIcons: Record<string, React.ElementType> = {
  biology:      Microscope,
  biochemistry: FlaskConical,
  "gen-chem":   Atom,
  "org-chem":   FlaskConical,
  physics:      Zap,
  "psych-soc":  Brain,
  cars:         FileText,
};

const subjectCardStyles: Record<string, {
  iconBg: string; iconColor: string;
  progressFrom: string; progressTo: string;
}> = {
  biology:      { iconBg: "bg-emerald-100", iconColor: "text-emerald-600", progressFrom: "oklch(0.62 0.21 162)", progressTo: "oklch(0.68 0.20 148)" },
  biochemistry: { iconBg: "bg-violet-100",  iconColor: "text-violet-600",  progressFrom: "oklch(0.54 0.22 295)", progressTo: "oklch(0.60 0.20 280)" },
  "gen-chem":   { iconBg: "bg-blue-100",    iconColor: "text-blue-600",    progressFrom: "oklch(0.55 0.24 252)", progressTo: "oklch(0.50 0.22 268)" },
  "org-chem":   { iconBg: "bg-orange-100",  iconColor: "text-orange-600",  progressFrom: "oklch(0.65 0.22 50)",  progressTo: "oklch(0.60 0.23 38)" },
  physics:      { iconBg: "bg-red-100",     iconColor: "text-red-600",     progressFrom: "oklch(0.58 0.23 25)",  progressTo: "oklch(0.52 0.24 15)" },
  "psych-soc":  { iconBg: "bg-pink-100",    iconColor: "text-pink-600",    progressFrom: "oklch(0.62 0.22 340)", progressTo: "oklch(0.58 0.24 325)" },
  cars:         { iconBg: "bg-cyan-100",    iconColor: "text-cyan-700",    progressFrom: "oklch(0.55 0.18 210)", progressTo: "oklch(0.50 0.19 196)" },
};

const defaultCardStyle = subjectCardStyles["biology"];

const examConfig: Record<string, { gradient: string }> = {
  mcat:  { gradient: "gradient-text" },
  step2: { gradient: "gradient-text-green" },
};

export default function ExamPage() {
  const params = useParams<{ examSlug: string }>();
  const [, navigate] = useLocation();
  const { data: exam, isLoading: examLoading } = trpc.exams.bySlug.useQuery({ slug: params.examSlug });
  const { data: subjects, isLoading: subjectsLoading } = trpc.subjects.byExam.useQuery({ examSlug: params.examSlug });
  const { data: subjectSummary } = trpc.progress.subjectSummary.useQuery({ examSlug: params.examSlug });

  const cfg = examConfig[params.examSlug] ?? examConfig["mcat"];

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

  return (
    <AppLayout>
      <div className="container py-10 max-w-6xl">

        {/* Back */}
        <button
          onClick={() => navigate("/dashboard")}
          className="mb-8 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors font-semibold group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Back to Dashboard
        </button>

        {/* Header */}
        {examLoading ? (
          <div className="space-y-4 mb-10">
            <Skeleton className="h-12 w-64 bg-secondary/60" />
            <Skeleton className="h-5 w-96 bg-secondary/60" />
          </div>
        ) : (
          <div className="mb-10">
            <h1 className="text-4xl font-display font-extrabold tracking-tight mb-2">
              <span className={cfg.gradient}>{exam?.name}</span>
            </h1>
            <p className="text-muted-foreground max-w-2xl text-base leading-relaxed mb-8">{exam?.description}</p>

            {/* Overall exam progress */}
            {totalTopics > 0 && (
              <div
                className="rounded-2xl border border-border/60 bg-card p-6"
                style={{
                  boxShadow: "0 0 0 1px oklch(0 0 0 / 0.03), 0 1px 2px oklch(0 0 0 / 0.06), 0 4px 20px oklch(0 0 0 / 0.05)",
                }}
              >
                <div className="flex items-end justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-foreground">Overall Progress</h2>
                    <p className="text-sm text-muted-foreground mt-0.5">{totalPassed} of {totalTopics} topics passed</p>
                  </div>
                  <span
                    className="text-4xl font-display font-extrabold tracking-tight"
                    style={{ color: "oklch(0.50 0.19 196)" }}
                  >
                    {examPct}%
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-secondary overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${examPct}%`,
                      background: "linear-gradient(90deg, oklch(0.50 0.19 196), oklch(0.55 0.24 252))",
                      boxShadow: examPct > 0 ? "0 0 12px oklch(0.50 0.19 196 / 0.40)" : "none",
                    }}
                  />
                </div>
                {examPct === 100 && (
                  <p className="text-sm font-bold mt-3 text-center" style={{ color: "oklch(0.50 0.19 196)" }}>
                    Exam complete! 🎉
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Subjects */}
        <h2 className="text-xl font-display font-bold tracking-tight text-foreground mb-5">Subjects</h2>
        {subjectsLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(7)].map((_, i) => (
              <Skeleton key={i} className="h-44 rounded-2xl bg-secondary/60" />
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects?.map((subject) => {
              const Icon = subjectIcons[subject.slug] ?? BookOpen;
              const style = subjectCardStyles[subject.slug] ?? defaultCardStyle;
              const prog = subjectProgressMap[subject.slug];
              const pct = prog && prog.total > 0 ? Math.round((prog.passed / prog.total) * 100) : 0;
              return (
                <button
                  key={subject.id}
                  onClick={() => navigate(`/exam/${params.examSlug}/subject/${subject.slug}`)}
                  className="glass-card-hover rounded-2xl p-6 text-left group"
                >
                  <div className="flex items-center justify-between mb-5">
                    <div className={`w-12 h-12 rounded-xl ${style.iconBg} flex items-center justify-center`}>
                      <Icon className={`w-5.5 h-5.5 ${style.iconColor}`} />
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <h3 className="font-display font-bold text-foreground text-base tracking-tight mb-1.5">{subject.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-4 leading-relaxed">{subject.description}</p>
                  {prog && prog.total > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-muted-foreground font-medium">{prog.passed}/{prog.total} topics</span>
                        <span className="text-xs font-bold text-foreground">{pct}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background: `linear-gradient(90deg, ${style.progressFrom}, ${style.progressTo})`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

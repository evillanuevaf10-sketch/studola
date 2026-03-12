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

const examConfig: Record<string, { label: string }> = {
  mcat:  { label: "MCAT" },
  step2: { label: "USMLE Step 2 CK" },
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
            className="self-start mb-8 flex items-center gap-2 text-base text-muted-foreground hover:text-foreground transition-colors font-semibold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <div className="w-20 h-20 rounded-xl bg-card border border-border flex items-center justify-center mb-6">
            <BookOpen className="w-10 h-10 text-primary" />
          </div>
          <span className="text-xs font-bold uppercase tracking-widest bg-primary/10 text-primary px-3 py-1.5 rounded-full border border-primary/20 mb-4">Coming Soon</span>
          <h1 className="text-3xl font-display font-800 tracking-tight text-foreground mb-3">USMLE Step 2 CK</h1>
          <p className="text-muted-foreground max-w-md text-base leading-relaxed">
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
        <nav className="mb-5 flex items-center gap-1.5 text-base text-muted-foreground">
          <button onClick={() => navigate("/dashboard")} className="hover:text-foreground transition-colors font-medium">Dashboard</button>
          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="text-foreground font-semibold">{exam?.name ?? params.examSlug.toUpperCase()}</span>
        </nav>

        {examLoading ? (
          <div className="space-y-4 mb-8">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-5 w-96" />
          </div>
        ) : (
          <div className="mb-8">
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground mb-1">{exam?.name}</h1>
            {/* Single summary line instead of full description paragraph */}
            <p className="text-base text-muted-foreground mb-6">
              {subjects?.length ?? 7} subjects · {totalTopics > 0 ? totalTopics : "48"} topics · Track your mastery
            </p>
            {/* Overall exam progress — only show if user has started */}
            {totalTopics > 0 && totalPassed > 0 && (
              <div className="studola-card bg-card border border-border rounded-xl p-5 shadow-sm mb-2">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <span className="text-base font-semibold text-foreground">Overall Progress</span>
                    <span className="ml-2 text-base text-muted-foreground">{cfg.label}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-bold text-primary">{examPct}%</span>
                    <p className="text-sm text-muted-foreground">{totalPassed} / {totalTopics} topics passed</p>
                  </div>
                </div>
                <div className="w-full h-2 bg-border rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${examPct}%` }}
                  />
                </div>
                {examPct === 100 && (
                  <p className="text-base font-semibold text-primary mt-2 text-center">Exam complete!</p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-display font-semibold tracking-tight text-foreground">Subjects</h2>
          <button
            onClick={() => navigate(`/exam/${params.examSlug}/heatmap`)}
            className="flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
          >
            <Grid3X3 className="w-4 h-4" />
            Mastery Heatmap
          </button>
        </div>
        {subjectsLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(7)].map((_, i) => (
              <Skeleton key={i} className="h-36 rounded-xl studola-card" />
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects?.map((subject, subjectIndex) => {
              const Icon = subjectIcons[subject.slug] ?? BookOpen;
              const prog = subjectProgressMap[subject.slug];
              const isFirstUnstarted = subjectIndex === 0 && totalPassed === 0;
              const pct = prog && prog.total > 0 ? Math.round((prog.passed / prog.total) * 100) : 0;
              const hasStarted = prog && prog.passed > 0;
              return (
                <button
                  key={subject.id}
                  onClick={() => navigate(`/exam/${params.examSlug}/subject/${subject.slug}`)}
                  className="studola-card bg-card border border-border rounded-xl p-5 text-left group hover:shadow-md hover:-translate-y-0.5 transition-all relative"
                >
                  {isFirstUnstarted && (
                    <div className="absolute -top-2 -right-2 z-10">
                      <span className="bg-primary text-primary-foreground text-xs font-bold px-2.5 py-1 rounded-full shadow-sm">Start here →</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between mb-4">
                    {/* Uniform violet icon — differentiated by shape, not color */}
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-primary" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold text-foreground mb-1">{subject.name}</h3>
                  {/* Progress or ready-to-start state */}
                  {hasStarted ? (
                    <div className="mt-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm text-muted-foreground">{prog!.passed}/{prog!.total} topics</span>
                        <span className="text-sm font-semibold text-foreground">{pct}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-border rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground mt-2">
                      {prog ? `${prog.total} topics · Ready to start` : "Ready to start"}
                    </p>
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

import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ChevronRight, ArrowLeft, BookOpen, FlaskConical, Atom, Microscope, Zap, Brain, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const examStyles: Record<string, { dot: string; bg: string }> = {
  mcat:  { dot: "#2563EB", bg: "#EFF6FF" },
  step2: { dot: "#0891B2", bg: "#ECFEFF" },
};

// Subject-specific icons for MCAT subjects
const subjectIcons: Record<string, React.ElementType> = {
  biology:       Microscope,
  biochemistry:  FlaskConical,
  "gen-chem":    Atom,
  "org-chem":    FlaskConical,
  physics:       Zap,
  "psych-soc":   Brain,
  cars:          FileText,
};

const subjectColors: Record<string, { icon: string; bg: string }> = {
  biology:       { icon: "#059669", bg: "#ECFDF5" },
  biochemistry:  { icon: "#7C3AED", bg: "#F5F3FF" },
  "gen-chem":    { icon: "#2563EB", bg: "#EFF6FF" },
  "org-chem":    { icon: "#D97706", bg: "#FFFBEB" },
  physics:       { icon: "#DC2626", bg: "#FEF2F2" },
  "psych-soc":   { icon: "#DB2777", bg: "#FDF2F8" },
  cars:          { icon: "#0891B2", bg: "#ECFEFF" },
};

export default function ExamPage() {
  const params = useParams<{ examSlug: string }>();
  const [, navigate] = useLocation();
  const { data: exam, isLoading: examLoading } = trpc.exams.bySlug.useQuery({ slug: params.examSlug });
  const { data: subjects, isLoading: subjectsLoading } = trpc.subjects.byExam.useQuery({ examSlug: params.examSlug });

  const style = examStyles[params.examSlug] ?? { dot: "#2563EB", bg: "#EFF6FF" };

  return (
    <AppLayout>
      <div className="container py-8">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/dashboard")}
          className="mb-6 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Button>

        {examLoading ? (
          <div className="space-y-4 mb-8">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-5 w-96" />
          </div>
        ) : (
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: style.bg }}
              >
                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: style.dot }} />
              </div>
              <h1 className="text-3xl font-display font-bold text-foreground">{exam?.name}</h1>
            </div>
            <p className="text-muted-foreground max-w-2xl">{exam?.description}</p>
          </div>
        )}

        <h2 className="text-xl font-display font-semibold text-foreground mb-4">Subjects</h2>
        {subjectsLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(7)].map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects?.map((subject) => {
              const Icon = subjectIcons[subject.slug] ?? BookOpen;
              const colors = subjectColors[subject.slug] ?? { icon: "#2563EB", bg: "#EFF6FF" };
              return (
                <button
                  key={subject.id}
                  onClick={() => navigate(`/exam/${params.examSlug}/subject/${subject.slug}`)}
                  className="card-hover rounded-2xl border border-border bg-white p-6 text-left group shadow-sm"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: colors.bg }}
                    >
                      <Icon className="w-5 h-5" style={{ color: colors.icon }} />
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-display font-semibold text-foreground mb-1">{subject.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">{subject.description}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

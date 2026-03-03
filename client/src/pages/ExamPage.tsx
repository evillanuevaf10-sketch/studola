import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { ChevronRight, ArrowLeft, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const examColors: Record<string, string> = {
  step1: "#6366f1",
  step2: "#10b981",
  comlex: "#f59e0b",
  shelf: "#ec4899",
};

export default function ExamPage() {
  const params = useParams<{ examSlug: string }>();
  const [, navigate] = useLocation();
  const { data: exam, isLoading: examLoading } = trpc.exams.bySlug.useQuery({ slug: params.examSlug });
  const { data: subjects, isLoading: subjectsLoading } = trpc.subjects.byExam.useQuery({ examSlug: params.examSlug });

  const color = examColors[params.examSlug] || "#6366f1";

  return (
    <AppLayout>
      <div className="container py-8">
        <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard")} className="mb-6 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
        </Button>

        {examLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-5 w-96" />
          </div>
        ) : (
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${color}20` }}>
                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: color }} />
              </div>
              <h1 className="text-3xl font-display font-bold text-foreground">{exam?.name}</h1>
            </div>
            <p className="text-muted-foreground">{exam?.description}</p>
          </div>
        )}

        <h2 className="text-xl font-display font-semibold text-foreground mb-4">Subjects</h2>
        {subjectsLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects?.map((subject) => (
              <button
                key={subject.id}
                onClick={() => navigate(`/exam/${params.examSlug}/subject/${subject.slug}`)}
                className="card-hover rounded-xl border border-border bg-card p-6 text-left group"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                </div>
                <h3 className="font-display font-semibold text-foreground mb-1">{subject.name}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{subject.description}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

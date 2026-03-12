import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

const SECTION_COLORS: Record<string, string> = {
  CP: "text-blue-400",
  CARS: "text-purple-400",
  BB: "text-emerald-400",
  PS: "text-amber-400",
};

export default function ExamComparisonPage() {
  const { examId } = useParams<{ examId: string }>();
  const [, navigate] = useLocation();

  const { data: comparison, isLoading } = trpc.practiceExamEnhanced.getComparison.useQuery(
    { examId: examId ?? "" },
    { enabled: !!examId }
  );

  usePageTitle("Exam Comparison");

  if (isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-muted-foreground">Loading comparison...</div>
        </div>
      </AppLayout>
    );
  }

  if (!comparison) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center space-y-4">
            <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
            <p className="text-muted-foreground">Need at least 2 completed attempts to compare.</p>
            <Button variant="outline" onClick={() => navigate("/practice-exams")}>
              Back to Practice Exams
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const scoreDiff = (comparison.latest.composite ?? 0) - (comparison.previous.composite ?? 0);
  return (
    <AppLayout>
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-card/95 backdrop-blur border-b border-border/50 px-4 py-3 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate("/practice-exams")}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          Practice Exams
        </Button>
        <div className="flex-1">
          <h1 className="text-base font-display font-semibold tracking-tight text-foreground">Attempt Comparison</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* Score comparison hero */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-5 text-center">
            <div className="text-sm text-muted-foreground mb-2">Previous Attempt</div>
            <div className="text-5xl font-bold text-foreground tabular-nums">{comparison.previous.composite ?? "—"}</div>
            <div className="text-sm text-muted-foreground mt-1">
              {comparison.previous.completedAt ? new Date(comparison.previous.completedAt).toLocaleDateString() : ""}
            </div>
          </div>
          <div className="rounded-xl studola-card border border-border/50 bg-card/50 p-5 text-center flex flex-col items-center justify-center">
            {scoreDiff > 0 ? (
              <>
                <TrendingUp className="w-8 h-8 text-emerald-400 mb-2" />
                <div className="text-2xl font-bold text-emerald-400">+{scoreDiff}</div>
                <div className="text-sm text-muted-foreground">points improved</div>
              </>
            ) : scoreDiff < 0 ? (
              <>
                <TrendingDown className="w-8 h-8 text-red-400 mb-2" />
                <div className="text-2xl font-bold text-red-400">{scoreDiff}</div>
                <div className="text-sm text-muted-foreground">points change</div>
              </>
            ) : (
              <>
                <Minus className="w-8 h-8 text-muted-foreground mb-2" />
                <div className="text-2xl font-bold text-muted-foreground">0</div>
                <div className="text-sm text-muted-foreground">no change</div>
              </>
            )}
          </div>
          <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-5 text-center">
            <div className="text-sm text-muted-foreground mb-2">Latest Attempt</div>
            <div className="text-5xl font-bold text-violet-400 tabular-nums">{comparison.latest.composite ?? "—"}</div>
            <div className="text-sm text-muted-foreground mt-1">
              {comparison.latest.completedAt ? new Date(comparison.latest.completedAt).toLocaleDateString() : ""}
            </div>
          </div>
        </div>

        {/* Section comparison */}
        <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-5">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Section Scores</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {["CP", "CARS", "BB", "PS"].map(code => {
              const prev = (comparison.previous.sections as any)?.[code]?.score ?? null;
              const latest = (comparison.latest.sections as any)?.[code]?.score ?? null;
              const diff = prev !== null && latest !== null ? latest - prev : null;
              return (
                <div key={code} className="rounded-lg bg-muted/20 p-3 text-center">
                  <div className={`text-xs font-semibold uppercase tracking-wide mb-2 ${SECTION_COLORS[code] ?? "text-violet-400"}`}>{code}</div>
                  <div className="flex items-center justify-center gap-3">
                    <span className="text-lg text-muted-foreground tabular-nums">{prev ?? "—"}</span>
                    <span className="text-muted-foreground">→</span>
                    <span className="text-xl font-display font-700 text-foreground tabular-nums">{latest ?? "—"}</span>
                  </div>
                  {diff !== null && (
                    <div className={`text-sm mt-1 font-medium ${diff > 0 ? "text-emerald-400" : diff < 0 ? "text-red-400" : "text-muted-foreground"}`}>
                      {diff > 0 ? `+${diff}` : diff === 0 ? "same" : diff}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Question-level summary */}
        <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-5">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Question Changes</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 mb-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-emerald-400">{comparison.improved}</div>
              <div className="text-sm text-muted-foreground mt-1 flex items-center justify-center gap-1">
                <TrendingUp className="w-3 h-3" /> Improved
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-muted-foreground">{comparison.same}</div>
              <div className="text-sm text-muted-foreground mt-1 flex items-center justify-center gap-1">
                <Minus className="w-3 h-3" /> Same
              </div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-red-400">{comparison.regressed}</div>
              <div className="text-sm text-muted-foreground mt-1 flex items-center justify-center gap-1">
                <TrendingDown className="w-3 h-3" /> Regressed
              </div>
            </div>
          </div>

          {/* Changed questions list */}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {comparison.comparison
              .filter(c => c.change !== "same" && c.change !== "unknown")
              .slice(0, 50)
              .map((c, i) => (
                <div key={i} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${
                  c.change === "improved" ? "bg-emerald-500/5 border border-emerald-500/20" : "bg-red-500/5 border border-red-500/20"
                }`}>
                  {c.change === "improved"
                    ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    : <XCircle className="w-4 h-4 text-red-400 shrink-0" />}
                  <span className="text-xs font-mono text-muted-foreground shrink-0">Q{c.questionId}</span>
                  <div className="flex items-center gap-2 text-xs">
                    <Badge variant="outline" className="text-[10px] py-0">
                      {c.prevAnswer ?? "—"} → {c.latestAnswer ?? "—"}
                    </Badge>
                  </div>
                  <span className={`ml-auto text-xs font-medium ${c.change === "improved" ? "text-emerald-400" : "text-red-400"}`}>
                    {c.change === "improved" ? "Fixed" : "Missed"}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
    </AppLayout>
  );
}

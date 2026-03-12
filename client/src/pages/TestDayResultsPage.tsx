import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingDown, TrendingUp, Minus, Trophy, Brain, AlertTriangle, ChevronRight } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function TestDayResultsPage() {
  usePageTitle("Test Day Results");
  const { attemptId } = useParams<{ attemptId: string }>();
  const [, navigate] = useLocation();

  const { data: attempt, isLoading } = trpc.practiceExams.getAttempt.useQuery(
    { examId: attemptId ?? "" },
    { enabled: !!attemptId }
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400 animate-pulse">Loading your results...</div>
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-slate-400">Results not found.</p>
          <Button onClick={() => navigate("/practice-exams")}>Back to Exams</Button>
        </div>
      </div>
    );
  }

  const scoreReport = attempt.scoreReport ? JSON.parse(attempt.scoreReport) : null;
  const pressureReport = attempt.pressureReport ? JSON.parse(attempt.pressureReport) : null;

  const fatigueDropPct = pressureReport?.fatigueDropPct ?? 0;
  const firstHalf = pressureReport?.firstHalfAccuracy ?? 0;
  const secondHalf = pressureReport?.secondHalfAccuracy ?? 0;

  const getFatigueLabel = (drop: number) => {
    if (drop <= 2) return { label: "Excellent stamina", color: "text-green-400", icon: <TrendingUp className="w-5 h-5 text-green-400" /> };
    if (drop <= 8) return { label: "Mild fatigue", color: "text-amber-400", icon: <Minus className="w-5 h-5 text-amber-400" /> };
    return { label: "Significant fatigue drop", color: "text-red-400", icon: <TrendingDown className="w-5 h-5 text-red-400" /> };
  };

  const fatigue = getFatigueLabel(fatigueDropPct);

  return (
    <AppLayout>
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in-up">
        {/* Header */}
        <div className="text-center space-y-2">
          <Badge className="bg-red-500/20 text-red-300 border-red-500/40 text-xs uppercase tracking-wide">
            Test Day Mode Complete
          </Badge>
          <h1 className="text-3xl font-display font-black tracking-tight text-white">Pressure Performance Report</h1>
          <p className="text-slate-400">How did you perform under real test conditions?</p>
        </div>

        {/* Composite Score */}
        {scoreReport && (
          <Card className="bg-slate-900/80 border-slate-700/50">
            <CardContent className="p-6 text-center">
              <p className="text-slate-400 text-base mb-1">Composite Score</p>
              <p className="text-6xl font-black text-white">{scoreReport.composite ?? "—"}</p>
              <p className="text-slate-500 text-base mt-1">out of 528</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                {scoreReport.sections?.map((s: any) => (
                  <div key={s.section} className="text-center">
                    <p className="text-xs text-slate-500 uppercase">{s.section}</p>
                    <p className="text-xl font-bold text-white">{s.sectionScore ?? "—"}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Pressure Analysis */}
        {pressureReport && (
          <Card className="bg-slate-900/80 border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Brain className="w-5 h-5 text-purple-400" />
                Pressure Analysis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-800/60 rounded-xl studola-card p-6 text-center">
                  <p className="text-slate-400 text-sm mb-1">First 20 min accuracy</p>
                  <p className="text-3xl font-black text-green-400">{Math.round(firstHalf)}%</p>
                  <p className="text-slate-500 text-sm mt-1">Fresh & focused</p>
                </div>
                <div className="bg-slate-800/60 rounded-xl studola-card p-6 text-center">
                  <p className="text-slate-400 text-sm mb-1">Last 20 min accuracy</p>
                  <p className={`text-3xl font-black ${fatigueDropPct > 8 ? "text-red-400" : fatigueDropPct > 2 ? "text-amber-400" : "text-green-400"}`}>
                    {Math.round(secondHalf)}%
                  </p>
                  <p className="text-slate-500 text-sm mt-1">Under pressure</p>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-slate-800/40 rounded-xl studola-card p-4">
                {fatigue.icon}
                <div>
                  <p className={`font-semibold ${fatigue.color}`}>{fatigue.label}</p>
                  <p className="text-slate-400 text-base">
                    {fatigueDropPct <= 2
                      ? "Your accuracy barely dropped under pressure. Excellent mental endurance."
                      : fatigueDropPct <= 8
                      ? `Your accuracy dropped ${Math.round(fatigueDropPct)}% in the final stretch. Focus on pacing practice.`
                      : `Your accuracy dropped ${Math.round(fatigueDropPct)}% in the final stretch. Consider more timed practice to build stamina.`}
                  </p>
                </div>
              </div>

              {fatigueDropPct > 5 && (
                <div className="flex items-start gap-3 bg-amber-950/40 border border-amber-700/30 rounded-xl studola-card p-4">
                  <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-amber-300 font-semibold text-base">Recommendation</p>
                    <p className="text-amber-200/70 text-base">
                      Practice the last 20 questions of each section under a strict timer. Fatigue drops are trainable — your brain adapts to sustained focus with repeated exposure.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            className="flex-1 border-slate-600 text-slate-300 hover:bg-slate-800"
            onClick={() => navigate("/practice-exams")}
          >
            Back to Practice Exams
          </Button>
          <Button
            className="flex-1 bg-violet-600 hover:bg-violet-500 text-white font-bold gap-2"
            onClick={() => navigate("/dashboard")}
          >
            <Trophy className="w-4 h-4" />
            View Full Dashboard
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
    </AppLayout>
  );
}

import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Clock, Lock, ChevronRight, Shield, Brain, Zap } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function TestDayModePage() {
  usePageTitle("Test Day Mode");
  const { examId } = useParams<{ examId: string }>();
  const [, navigate] = useLocation();

  const { data: exams } = trpc.practiceExams.listExams.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const exam = exams?.find((e: any) => e.examId === examId);

  const rules = [
    { icon: <Lock className="w-5 h-5 text-red-500" />, title: "No Pausing", desc: "Once you start, you cannot pause the exam. Closing the tab will count as a submission." },
    { icon: <Clock className="w-5 h-5 text-amber-500" />, title: "Strict Timer", desc: "Each section has a fixed time limit. The clock does not stop. When time runs out, the section auto-submits." },
    { icon: <Shield className="w-5 h-5 text-blue-500" />, title: "No Going Back", desc: "Once you move to the next question, you cannot return to a previous one within the same section." },
    { icon: <Brain className="w-5 h-5 text-purple-500" />, title: "Pressure Report", desc: "After the exam, you'll receive a Pressure Performance Report showing your accuracy in the first vs. last 20 minutes of each section." },
    { icon: <Zap className="w-5 h-5 text-green-500" />, title: "Bonus XP", desc: "Completing a full Test Day Mode exam awards 2× the normal XP — because it's 2× as hard." },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl space-y-6 animate-fade-in-up">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 bg-red-500/20 border border-red-500/40 rounded-full px-4 py-1.5">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span className="text-red-300 text-sm font-semibold tracking-wide uppercase">Test Day Simulation</span>
          </div>
          <h1 className="text-4xl font-display font-black tracking-tight text-white">
            This is the real thing.
          </h1>
          <p className="text-slate-400 text-lg max-w-lg mx-auto">
            {exam ? `${exam.examName} — Full Length` : "Full Length Practice Exam"} · No pausing · No going back · 95 minutes per section
          </p>
        </div>

        {/* Rules */}
        <Card className="bg-slate-900/80 border-slate-700/50 backdrop-blur">
          <CardContent className="p-6 space-y-4">
            <p className="text-slate-300 font-semibold text-sm uppercase tracking-wide">Before you begin</p>
            {rules.map((rule, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="mt-0.5 flex-shrink-0">{rule.icon}</div>
                <div>
                  <p className="text-white font-semibold text-base">{rule.title}</p>
                  <p className="text-slate-400 text-base">{rule.desc}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Tips */}
        <Card className="bg-amber-950/40 border-amber-700/30 backdrop-blur">
          <CardContent className="p-4">
            <p className="text-amber-300 text-base font-semibold mb-2">Pro tips for test day conditions:</p>
            <ul className="text-amber-200/80 text-base space-y-1 list-disc list-inside">
              <li>Put your phone in another room</li>
              <li>Use scratch paper — no digital notes</li>
              <li>Take the optional 10-minute break between sections</li>
              <li>Eat a meal beforehand, just like the real test</li>
            </ul>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            className="flex-1 border-slate-600 text-slate-300 hover:bg-slate-800"
            onClick={() => navigate("/practice-exams")}
          >
            Not ready — go back
          </Button>
          <Button
            className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold text-base gap-2"
            onClick={() => navigate(`/practice-exams/${examId}/take?testDayMode=true`)}
          >
            I'm ready — start the clock
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>

        <p className="text-center text-slate-600 dark:text-slate-400 text-sm">
          Test Day Mode results are tracked separately from regular practice attempts.
        </p>
      </div>
    </div>
  );
}

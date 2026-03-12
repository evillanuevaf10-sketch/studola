import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Zap, CheckCircle, XCircle, Trophy, RotateCcw, History, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

type Phase = "idle" | "spinning" | "quiz" | "result";

const WHEEL_COLORS = [
  "#7c3aed", "#2563eb", "#059669", "#d97706", "#dc2626",
  "#7c3aed", "#2563eb", "#059669", "#d97706", "#dc2626",
];

export default function SpinWheelPage() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [rotation, setRotation] = useState(0);
  const [selectedTopic, setSelectedTopic] = useState<{ id: number; name: string } | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const spinRef = useRef<HTMLDivElement>(null);

  const { data: status, refetch: refetchStatus } = trpc.spinWheel.status.useQuery(undefined, { staleTime: 0 });
  const { data: spinHistory } = trpc.spinHistory.mine.useQuery();
  const [showHistory, setShowHistory] = useState(false);
  const getQs = trpc.spinWheel.getQuestions.useQuery(
    { topicId: selectedTopic?.id ?? 0 },
    { enabled: false }
  );
  const complete = trpc.spinWheel.complete.useMutation({
    onSuccess: (data) => {
      toast.success(`+${data.xpEarned} XP earned!`);
      refetchStatus();
    },
  });

  const handleSpin = () => {
    if (!status?.canSpin || !status.randomTopic) return;
    setPhase("spinning");
    const spins = 5 + Math.random() * 5;
    const finalAngle = rotation + spins * 360 + Math.random() * 360;
    setRotation(finalAngle);
    setSelectedTopic(status.randomTopic);
    setTimeout(async () => {
      const result = await getQs.refetch();
      if (result.data && result.data.length > 0) {
        setQuestions(result.data);
        setCurrentQ(0);
        setScore(0);
        setAnswers([]);
        setSelected(null);
        setPhase("quiz");
      }
    }, 2500);
  };

  const handleAnswer = (option: string) => {
    if (selected) return;
    setSelected(option);
    const q = questions[currentQ];
    const correct = option === q.correctOption;
    if (correct) setScore(s => s + 1);
    setAnswers(a => [...a, correct]);
    setTimeout(() => {
      if (currentQ + 1 >= questions.length) {
        const finalScore = score + (correct ? 1 : 0);
        complete.mutate({ topicId: selectedTopic!.id, score: finalScore, total: questions.length });
        setPhase("result");
      } else {
        setCurrentQ(c => c + 1);
        setSelected(null);
      }
    }, 900);
  };

  const handleReset = () => {
    setPhase("idle");
    setSelectedTopic(null);
    setQuestions([]);
    setCurrentQ(0);
    setScore(0);
    setAnswers([]);
    setSelected(null);
  };

    const canSpin = status?.canSpin ?? false;
  const todayAttempt = status?.todayAttempt;

  usePageTitle("Spin the Wheel");

  if (!status) {
    return (
      <AppLayout>
        <div className="max-w-lg mx-auto px-4 py-8 space-y-6">
          <div className="h-8 w-48 bg-muted animate-pulse rounded mx-auto" />
          <div className="w-56 h-56 rounded-full bg-muted animate-pulse mx-auto" />
          <div className="h-12 bg-muted animate-pulse rounded-xl" />
        </div>
      </AppLayout>
    );
  }
  return (
    <AppLayout>
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Spin the Wheel</h1>
          <p className="text-muted-foreground text-base mt-1">Spin once per day for a random topic challenge</p>
        </div>

        {phase === "idle" && (
          <div className="space-y-6">
            {/* Wheel visual */}
            <div className="flex justify-center">
              <div className="relative">
                {/* Pointer */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-2 z-10 w-0 h-0"
                  style={{ borderLeft: "10px solid transparent", borderRight: "10px solid transparent", borderTop: "20px solid #f59e0b" }} />
                <div
                  ref={spinRef}
                  className="w-56 h-56 rounded-full border-4 border-border relative overflow-hidden shadow-xl"
                  style={{
                    transition: "none",
                    transform: `rotate(${rotation}deg)`,
                    background: `conic-gradient(${WHEEL_COLORS.map((c, i) => `${c} ${i * 36}deg ${(i + 1) * 36}deg`).join(", ")})`,
                  }}
                >
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-gray-900 border-2 border-white/30 flex items-center justify-center">
                      <Zap className="w-5 h-5 text-yellow-400" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {canSpin ? (
              <div className="text-center">
                <Button
                  size="lg"
                  onClick={handleSpin}
                  className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-8"
                >
                  <Zap className="w-5 h-5 mr-2" />
                  Spin Now
                </Button>
                <p className="text-muted-foreground text-sm mt-2">Random topic — 5 questions — earn XP</p>
              </div>
            ) : (
              <Card>
                <CardContent className="py-6 text-center">
                  <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-3" />
                  <p className="text-foreground font-semibold">Already spun today!</p>
                  {todayAttempt && (
                    <p className="text-muted-foreground text-base mt-1">
                      Score: {todayAttempt.score}/{todayAttempt.total} · +{todayAttempt.xpEarned} XP
                    </p>
                  )}
                  <p className="text-muted-foreground text-sm mt-2">Come back tomorrow for another spin</p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {phase === "spinning" && (
          <div className="flex justify-center">
            <div className="relative">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-2 z-10 w-0 h-0"
                style={{ borderLeft: "10px solid transparent", borderRight: "10px solid transparent", borderTop: "20px solid #f59e0b" }} />
              <div
                className="w-56 h-56 rounded-full border-4 border-border relative overflow-hidden shadow-xl"
                style={{
                  transition: "transform 2.5s cubic-bezier(0.17, 0.67, 0.12, 0.99)",
                  transform: `rotate(${rotation}deg)`,
                  background: `conic-gradient(${WHEEL_COLORS.map((c, i) => `${c} ${i * 36}deg ${(i + 1) * 36}deg`).join(", ")})`,
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-gray-900 border-2 border-white/30 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-yellow-400 animate-spin" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {phase === "quiz" && questions[currentQ] && (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <Badge variant="outline" className="border-purple-400 text-purple-700 dark:text-purple-300">
                {selectedTopic?.name}
              </Badge>
              <span className="text-muted-foreground text-base">{currentQ + 1} / {questions.length}</span>
            </div>
            {/* Progress dots */}
            <div className="flex gap-1.5 mb-4">
              {questions.map((_, i) => (
                <div key={i} className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  i < answers.length
                    ? answers[i] ? "bg-green-500" : "bg-red-500"
                    : i === currentQ ? "bg-purple-500" : "bg-slate-200"
                )} />
              ))}
            </div>

            <Card>
              <CardContent className="p-5">
                <p className="text-foreground font-medium leading-relaxed">{questions[currentQ].question}</p>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {(["A", "B", "C", "D"] as const).map((opt) => {
                const text = questions[currentQ][`option${opt}`];
                const isCorrect = opt === questions[currentQ].correctOption;
                const isSelected = selected === opt;
                return (
                  <button
                    key={opt}
                    className={cn(
                      "w-full text-left p-5.5 rounded-xl studola-card border text-sm font-medium transition-all",
                      !selected
                        ? "bg-card border-border text-foreground hover:bg-slate-50 dark:bg-slate-800/30 hover:border-purple-400"
                        : isCorrect
                          ? "bg-green-50 dark:bg-green-900/20 border-green-500 text-green-800 dark:text-green-300"
                          : isSelected
                            ? "bg-red-50 dark:bg-red-900/20 border-red-500 text-red-800 dark:text-red-300"
                            : "bg-card border-border text-muted-foreground"
                    )}
                    onClick={() => handleAnswer(opt)}
                    disabled={!!selected}
                  >
                    <span className="font-bold mr-2">{opt}.</span>{text}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {phase === "result" && (
          <div className="space-y-4">
            <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
              <CardContent className="py-8 text-center">
                <Trophy className="w-14 h-14 text-yellow-500 mx-auto mb-4" />
                <h2 className="text-3xl font-display font-800 tracking-tight text-foreground mb-1">
                  {score}/{questions.length}
                </h2>
                <p className="text-muted-foreground mb-4">
                  {selectedTopic?.name}
                </p>
                <div className="flex justify-center gap-1.5 mb-4">
                  {answers.map((correct, i) => (
                    correct
                      ? <CheckCircle key={i} className="w-5 h-5 text-green-500" />
                      : <XCircle key={i} className="w-5 h-5 text-red-500" />
                  ))}
                </div>
                <Badge className="bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 border-yellow-300 text-sm px-3 py-1">
                  +{score * 5 + 25} XP earned
                </Badge>
              </CardContent>
            </Card>
            <Button variant="outline" className="w-full bg-background" onClick={handleReset}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Back (spin again tomorrow)
            </Button>
          </div>
        )}
        {/* Spin History */}
        {spinHistory && spinHistory.length > 0 && (
          <div className="mt-8">
            <button
              className="flex items-center gap-2 w-full text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 hover:text-foreground transition-colors"
              onClick={() => setShowHistory(v => !v)}
            >
              <History className="w-4 h-4 text-purple-400" />
              Spin History ({spinHistory.length})
              {showHistory ? <ChevronUp className="w-3.5 h-3.5 ml-auto" /> : <ChevronDown className="w-3.5 h-3.5 ml-auto" />}
            </button>
            {showHistory && (
              <div className="space-y-2">
                {spinHistory.map((s: { id: number; topicName: string; completedAt: Date; score: number; total: number; xpEarned: number }) => (
                  <div key={s.id} className="studola-card flex items-center gap-4 rounded-xl border border-border/40 bg-card/50 px-4 py-3">
                    <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center flex-shrink-0">
                      <Zap className="w-4 h-4 text-purple-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-base text-foreground truncate">{s.topicName}</p>
                      <p className="text-sm text-muted-foreground">{new Date(s.completedAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-base font-bold text-foreground">{s.score}/{s.total}</p>
                      <p className="text-sm text-amber-500 font-medium">+{s.xpEarned} XP</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

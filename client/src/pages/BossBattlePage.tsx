import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useParams, useLocation } from "wouter";
import { useState, useEffect, useRef } from "react";
import { playQuizCorrect, playQuizWrong } from "@/lib/sounds";
import { Swords, ChevronLeft, Trophy, AlertTriangle, Brain, FlaskConical, HeartPulse, Pill, Bug, Bone, Skull } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";

const BOSS_NAMES: Record<string, { name: string; emoji: React.ReactNode; description: string }> = {
  default: { name: "The Final Examiner", emoji: <Brain className="w-16 h-16 mx-auto" />, description: "Master of all topics in this subject" },
  biochemistry: { name: "The Enzyme Lord", emoji: <FlaskConical className="w-16 h-16 mx-auto" />, description: "Commands all metabolic pathways" },
  cardiology: { name: "The Heart Crusher", emoji: <HeartPulse className="w-16 h-16 mx-auto" />, description: "Rules the cardiovascular realm" },
  pharmacology: { name: "The Drug Overlord", emoji: <Pill className="w-16 h-16 mx-auto" />, description: "Controls all receptor interactions" },
  pathology: { name: "The Disease Weaver", emoji: <Bug className="w-16 h-16 mx-auto" />, description: "Weaves complex disease mechanisms" },
  anatomy: { name: "The Anatomist", emoji: <Bone className="w-16 h-16 mx-auto" />, description: "Guardian of all structural knowledge" },
};

function getBoss(subjectName?: string) {
  if (!subjectName) return BOSS_NAMES.default;
  const key = subjectName.toLowerCase();
  for (const [k, v] of Object.entries(BOSS_NAMES)) {
    if (key.includes(k)) return v;
  }
  return BOSS_NAMES.default;
}

export default function BossBattlePage() {
  const params = useParams<{ examSlug: string; subjectSlug: string }>();
  const [, navigate] = useLocation();

  const { data: subject } = trpc.subjects.bySlug.useQuery({ slug: params.subjectSlug, examSlug: params.examSlug }, { staleTime: 10 * 60 * 1000 });
  const { data: battleStatus } = trpc.bossBattle.status.useQuery(
    { subjectId: subject?.id ?? 0 },
    { enabled: !!subject?.id }
  );
  const { data: questions } = trpc.bossBattle.questions.useQuery(
    { subjectId: subject?.id ?? 0 },
    { enabled: !!subject?.id }
  );
  const submitBattle = trpc.bossBattle.submit.useMutation();
  const utils = trpc.useUtils();

  const [phase, setPhase] = useState<"intro" | "battle" | "result">("intro");
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [answers, setAnswers] = useState<{ questionId: number; selected: string; correct: boolean }[]>([]);
  const [result, setResult] = useState<{ score: number; passed: boolean; xpEarned: number } | null>(null);
  const [bossHp, setBossHp] = useState(100);
  const [playerHp, setPlayerHp] = useState(100);
  const [shake, setShake] = useState<"boss" | "player" | null>(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const boss = getBoss(subject?.name);
  const totalQ = questions?.length || 30;
  const question = questions?.[currentQ];

  const optionLabels = ["A", "B", "C", "D"] as const;
  const optionKeys = ["optionA", "optionB", "optionC", "optionD"] as const;

  const handleSelect = (opt: string) => {
    if (selected) return;
    setSelected(opt);
    if (question) {
      if (opt === question.correctOption) playQuizCorrect();
      else playQuizWrong();
    }
  };
  usePageTitle("Boss Battle");
  // Per-question countdown timer — resets on question change, auto-selects on timeout
  useEffect(() => {
    if (phase !== "battle" || !question || selected !== null) return;
    setTimeLeft(30);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          handleSelect("A"); // auto-select first option as forfeit (counts as wrong)
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQ, phase]);
  // Clear timer when answer is selected
  useEffect(() => {
    if (selected !== null && timerRef.current) {
      clearInterval(timerRef.current);
    }
  }, [selected]);

  const handleNext = async () => {
    if (!question || !selected) return;
    const correct = selected === question.correctOption;
    const newAnswers = [...answers, { questionId: question.id, selected, correct }];
    setAnswers(newAnswers);

    const damagePerQ = 100 / totalQ;
    if (correct) {
      setBossHp((hp) => Math.max(0, hp - damagePerQ * 1.5));
      setShake("boss");
    } else {
      setPlayerHp((hp) => Math.max(0, hp - damagePerQ * 2));
      setShake("player");
    }
    setTimeout(() => setShake(null), 400);

    if (currentQ + 1 >= totalQ) {
      try {
        const res = await submitBattle.mutateAsync({ subjectId: subject!.id, answers: newAnswers });
        setResult({ score: res.score, passed: res.passed, xpEarned: res.xpEarned || 0 });
        setPhase("result");
        utils.gamification.stats.invalidate();
        utils.bossBattle.status.invalidate({ subjectId: subject!.id });
      } catch {
        toast.error("Failed to submit battle");
      }
    } else {
      setCurrentQ((q) => q + 1);
      setSelected(null);
    }
  };

  if (!subject || !battleStatus || !questions) {
    return (
      <AppLayout>
        <div className="container py-8 max-w-2xl mx-auto space-y-4">
          <div className="h-6 w-32 bg-muted animate-pulse rounded" />
          <div className="h-48 bg-muted animate-pulse rounded-xl" />
          <div className="h-64 bg-muted animate-pulse rounded-xl" />
        </div>
      </AppLayout>
    );
  }
  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl mx-auto">
        <button
          onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}
          className="flex items-center gap-2 text-base text-muted-foreground hover:text-foreground mb-6 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Back to Subject
        </button>

        {/* Intro Phase */}
        {phase === "intro" && (
          <div className="text-center">
            <div className="bg-gradient-to-br from-red-900 to-slate-900 rounded-xl studola-card p-10 mb-6 shadow-2xl">
              <div className="text-7xl mb-4 animate-bounce">{boss.emoji}</div>
              <h1 className="text-3xl font-display font-bold tracking-tight text-white mb-2">Boss Battle</h1>
              <h2 className="text-xl text-red-300 font-display font-semibold tracking-tight mb-1">{boss.name}</h2>
              <p className="text-slate-400 text-base mb-6">{boss.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 text-center">
                <div className="bg-white/10 rounded-xl studola-card p-5">
                  <div className="text-white font-bold text-lg">{totalQ}</div>
                  <div className="text-slate-400 text-xs">Questions</div>
                </div>
                <div className="bg-white/10 rounded-xl studola-card p-5">
                  <div className="text-white font-bold text-lg">70%</div>
                  <div className="text-slate-400 text-xs">Pass Score</div>
                </div>
                <div className="bg-white/10 rounded-xl studola-card p-5">
                  <div className="text-amber-400 font-bold text-lg">400+</div>
                  <div className="text-slate-400 text-xs">XP Reward</div>
                </div>
              </div>
            </div>

            {battleStatus?.passed && (
              <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card p-4 mb-6 flex items-center gap-3">
                <Trophy className="w-6 h-6 text-violet-500 flex-shrink-0" />
                <div>
                  <p className="font-bold text-violet-800 dark:text-violet-300">Already Defeated!</p>
                  <p className="text-base text-violet-600 dark:text-violet-400">You scored {battleStatus.score}% and earned {battleStatus.xpEarned} XP. Challenge again!</p>
                </div>
              </div>
            )}

            {questions && questions.length < 5 && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card p-4 mb-6 flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                <p className="text-base text-amber-700 dark:text-amber-400">Not enough questions yet. Complete more topics to unlock the full Boss Battle!</p>
              </div>
            )}

            <Button
              onClick={() => setPhase("battle")}
              disabled={!questions || questions.length < 5}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 text-lg rounded-xl studola-card shadow-lg"
            >
              <Swords className="w-5 h-5 mr-2" />
              {battleStatus?.attempted && !battleStatus?.passed ? "Retry Battle" : "Begin Battle"}
            </Button>
          </div>
        )}

        {/* Battle Phase */}
        {phase === "battle" && question && (
          <div>
            {/* HP Bars */}
            <div className="studola-card bg-card border border-border rounded-xl p-6 mb-4 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400">You</span>
                    <span className="text-sm text-muted-foreground">{Math.round(playerHp)}%</span>
                  </div>
                  <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        playerHp > 50 ? "bg-blue-500" : playerHp > 25 ? "bg-amber-500" : "bg-red-500",
                        shake === "player" && "animate-pulse"
                      )}
                      style={{ width: `${playerHp}%` }}
                    />
                  </div>
                </div>
                <div className="text-xl font-bold text-muted-foreground"><Swords className="w-5 h-5 inline" /></div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-red-600 dark:text-red-400">{boss.name}</span>
                    <span className="text-sm text-muted-foreground">{Math.round(bossHp)}%</span>
                  </div>
                  <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        bossHp > 50 ? "bg-red-500" : bossHp > 25 ? "bg-orange-500" : "bg-amber-500",
                        shake === "boss" && "animate-pulse"
                      )}
                      style={{ width: `${bossHp}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between mb-4">
              <span className="text-base font-semibold text-muted-foreground">Question {currentQ + 1} / {totalQ}</span>
              <div className="flex items-center gap-3">
                {/* Countdown timer */}
                {!selected && (
                  <div className={cn(
                    "w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all",
                    timeLeft > 10 ? "border-violet-400 text-violet-600 dark:text-violet-400"
                    : timeLeft > 5 ? "border-amber-400 text-amber-600 dark:text-amber-400"
                    : "border-red-500 text-red-600 dark:text-red-400 animate-pulse"
                  )}>
                    {timeLeft}
                  </div>
                )}
                <div className="flex gap-0.5">
                  {Array.from({ length: Math.min(totalQ, 30) }).map((_, i) => (
                    <div key={i} className={cn("w-1.5 h-3 rounded-sm", i < currentQ ? "bg-violet-500" : i === currentQ ? "bg-amber-400" : "bg-slate-200")} />
                  ))}
                </div>
              </div>
            </div>

            <div className="studola-card bg-card border border-border rounded-xl p-5 mb-4 shadow-sm">
              <p className="text-base font-semibold text-foreground leading-relaxed">{question.question}</p>
            </div>

            <div className="space-y-2 mb-4">
              {optionLabels.map((label, i) => {
                const text = question[optionKeys[i]];
                const isSelected = selected === label;
                const isCorrect = selected && label === question.correctOption;
                const isWrong = selected && isSelected && label !== question.correctOption;
                return (
                  <button
                    key={label}
                    onClick={() => handleSelect(label)}
                    disabled={!!selected}
                    className={cn(
                      "w-full text-left rounded-xl studola-card border p-5 text-sm transition-all",
                      !selected ? "border-border hover:border-red-300 dark:border-red-700 hover:bg-red-50 dark:bg-red-900/20" : "",
                      isCorrect ? "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-800 dark:text-violet-300" : "",
                      isWrong ? "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300" : "",
                      isSelected && !isWrong ? "border-red-400 bg-red-50 dark:bg-red-900/20" : ""
                    )}
                  >
                    <span className="font-bold mr-2">{label}.</span>{text}
                  </button>
                );
              })}
            </div>

            {selected && (
              <Button
                onClick={handleNext}
                disabled={submitBattle.isPending}
                className="w-full bg-red-600 hover:bg-red-700"
              >
                {submitBattle.isPending ? "Submitting..." : currentQ + 1 >= totalQ ? <><Swords className="w-4 h-4 mr-2 inline" /> Deliver Final Blow</> : "Next Attack →"}
              </Button>
            )}
          </div>
        )}

        {/* Result Phase */}
        {phase === "result" && result && (
          <div className="text-center">
            <div className={cn(
              "rounded-xl studola-card p-10 mb-6 shadow-2xl",
              result.passed ? "bg-gradient-to-br from-violet-800 to-emerald-900" : "bg-gradient-to-br from-slate-800 to-slate-900"
            )}>
              <div className="text-6xl mb-4">{result.passed ? <Trophy className="w-16 h-16 mx-auto" /> : <Skull className="w-16 h-16 mx-auto" />}</div>
              <h2 className="text-2xl font-display font-bold tracking-tight text-white mb-2">{result.passed ? "Boss Defeated!" : "Defeated..."}</h2>
              <p className="text-slate-300 mb-6">
                {result.passed
                  ? `You crushed ${boss.name} with a ${result.score}% score!`
                  : `${boss.name} was too powerful. Score: ${result.score}% (need 70%)`}
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/10 rounded-xl studola-card p-6">
                  <div className="text-2xl font-bold text-white">{result.score}%</div>
                  <div className="text-slate-400 text-sm">Final Score</div>
                </div>
                <div className="bg-white/10 rounded-xl studola-card p-6">
                  <div className="text-2xl font-bold text-amber-400">+{result.xpEarned}</div>
                  <div className="text-slate-400 text-sm">XP Earned</div>
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}
                className="flex-1"
              >
                Back to Subject
              </Button>
              {!result.passed && (
                <Button
                  onClick={() => {
                    setPhase("intro");
                    setCurrentQ(0);
                    setSelected(null);
                    setAnswers([]);
                    setBossHp(100);
                    setPlayerHp(100);
                  }}
                  className="flex-1 bg-red-600 hover:bg-red-700"
                >
                  Try Again
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

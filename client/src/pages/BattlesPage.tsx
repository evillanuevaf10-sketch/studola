import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { playQuizCorrect, playQuizWrong } from "@/lib/sounds";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Swords, Trophy, Clock, Zap, Copy, Users, ChevronRight, ArrowLeft, CheckCircle, XCircle, Timer, Share2, Shield, ChevronDown, ChevronUp, Handshake, Frown } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

type BattleView = "lobby" | "create" | "waiting" | "battle" | "result";

export default function BattlesPage() {
  const [, navigate] = useLocation();
  const [view, setView] = useState<BattleView>("lobby");
  const [challengeOpponent, setChallengeOpponent] = useState<string | null>(null);
  const [battleId, setBattleId] = useState<number | null>(null);
  const [battleCode, setBattleCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
  const [xpWager, setXpWager] = useState(50);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [answeredIds, setAnsweredIds] = useState<Set<number>>(new Set());
  const [resultView, setResultView] = useState<"pending" | "done">("pending");
  const [timeLeft, setTimeLeft] = useState(30);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Data fetching
  const { data: allExams } = trpc.exams.list.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const { data: myBattles, refetch: refetchMyBattles } = trpc.battles.myBattles.useQuery();
  const { data: bossBattleHistory } = trpc.bossBattleHistory.mine.useQuery();
  const [showBossHistory, setShowBossHistory] = useState(false);
  const { data: openBattles, refetch: refetchOpen } = trpc.battles.openBattles.useQuery();
  const { data: battleState, refetch: refetchBattle } = trpc.battles.get.useQuery(
    { battleId: battleId ?? 0 },
    { enabled: !!battleId, refetchInterval: view === "waiting" || view === "battle" ? 3000 : false }
  );
  const { data: questions } = trpc.battles.questions.useQuery(
    { battleId: battleId ?? 0 },
    { enabled: !!battleId && view === "battle" }
  );

  // Mutations
  const createBattle = trpc.battles.create.useMutation();
  const joinBattle = trpc.battles.join.useMutation();
  const submitAnswer = trpc.battles.answer.useMutation();
  const createAsync = trpc.battles.createAsync.useMutation();
  const { data: pendingAsync } = trpc.battles.pendingAsync.useQuery();
  const [asyncView, setAsyncView] = useState(false);
  const [asyncResult, setAsyncResult] = useState<{ battleId: number; code: string; expiresAt: Date; shareUrl: string } | null>(null);

  // Watch for battle state changes
  useEffect(() => {
    if (!battleState) return;
    if (view === "waiting" && battleState.status === "active") {
      setView("battle");
      setCurrentQuestionIdx(0);
      setAnsweredIds(new Set());
    }
    if (view === "battle" && battleState.status === "finished") {
      setView("result");
      setResultView("done");
    }
  }, [battleState, view]);

  usePageTitle("Study Battles");

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);
  // Per-question countdown timer — resets when question changes, auto-submits on 0
  useEffect(() => {
    if (view !== "battle" || !currentQuestion || selectedAnswer !== null) return;
    setTimeLeft(30);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          // Auto-submit a blank answer (pick first unanswered option as forfeit)
          handleAnswer("__timeout__");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestionIdx, view]);

  // Read ?challenge= query param from URL (set by Leaderboard challenge button)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const opponent = params.get("challenge");
    if (opponent) {
      setChallengeOpponent(decodeURIComponent(opponent));
      setView("create");
      // Clean up URL without reload
      window.history.replaceState({}, "", "/battles");
    }
  }, []);
  // Get all topics from all exams (flat list)
  const { data: examSubjects } = trpc.subjects.byExam.useQuery(
    { examSlug: allExams?.[0]?.slug ?? "" },
    { enabled: !!allExams?.[0] }
  );

  async function handleCreate() {
    if (!selectedTopicId) { toast.error("Pick a topic first"); return; }
    try {
      const result = await createBattle.mutateAsync({ topicId: selectedTopicId, xpWager });
      setBattleId(result.battleId);
      setBattleCode(result.code);
      setView("waiting");
      refetchMyBattles();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to create battle");
    }
  }

  async function handleJoin(code: string) {
    try {
      const result = await joinBattle.mutateAsync({ code });
      setBattleId(result.battleId);
      setView("battle");
      setCurrentQuestionIdx(0);
      setAnsweredIds(new Set());
      refetchMyBattles();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to join battle");
    }
  }

  async function handleAnswer(option: string) {
    if (!questions || !battleId) return;
    const q = questions[currentQuestionIdx];
    if (!q || answeredIds.has(q.id)) return;
    if (timerRef.current) clearInterval(timerRef.current);
    const actualOption = option === "__timeout__" ? "A" : option; // treat timeout as wrong answer
    setSelectedAnswer(option === "__timeout__" ? "TIMEOUT" : option);
    // Sound feedback
    if (option !== "__timeout__" && q) {
      if (option === q.correctOption) playQuizCorrect();
      else playQuizWrong();
    }
    try {
      await submitAnswer.mutateAsync({ battleId, questionId: q.id, selected: actualOption });
      setAnsweredIds((prev) => { const next = new Set(prev); next.add(q.id); return next; });
      setTimeout(() => {
        setSelectedAnswer(null);
        if (currentQuestionIdx < (questions.length - 1)) {
          setCurrentQuestionIdx((i) => i + 1);
        } else {
          // All answered — wait for opponent
          refetchBattle();
        }
      }, 800);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to submit answer");
    }
  }

  function copyCode() {
    navigator.clipboard.writeText(battleCode);
    toast.success("Code copied!");
  }

  const currentQuestion = questions?.[currentQuestionIdx];
  const options = currentQuestion
    ? [
        { key: "A", text: currentQuestion.optionA },
        { key: "B", text: currentQuestion.optionB },
        { key: "C", text: currentQuestion.optionC },
        { key: "D", text: currentQuestion.optionD },
      ]
    : [];

  // ─── LOADING ──────────────────────────────────────────────────────────────────
  if (!allExams || !myBattles || !openBattles) {
    return (
      <AppLayout>
        <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
          <div className="h-32 bg-muted animate-pulse rounded-xl" />
          <div className="h-32 bg-muted animate-pulse rounded-xl" />
          <div className="h-32 bg-muted animate-pulse rounded-xl" />
        </div>
      </AppLayout>
    );
  }
  // ─── LOBBY ────────────────────────────────────────────────────────────────────
  if (view === "lobby") {
    return (
      <AppLayout>
        <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center">
              <Swords className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Study Battles</h1>
              <p className="text-base text-muted-foreground">Challenge other students head-to-head. Winner takes XP.</p>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-violet-400" onClick={() => setView("create")}>
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center">
                  <Swords className="w-6 h-6 text-violet-600 dark:text-violet-400" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Live Battle</p>
                  <p className="text-sm text-muted-foreground">Both players online at the same time</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-purple-400" onClick={() => setAsyncView(true)}>
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center">
                  <Timer className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Async Challenge</p>
                  <p className="text-sm text-muted-foreground">Send a challenge — opponent has 24h to respond</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
              </CardContent>
            </Card>

            <Card className="border-2">
              <CardContent className="p-5">
                <p className="font-semibold text-foreground mb-2">Join by Code</p>
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter code (e.g. AB12CD)"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="font-mono uppercase"
                    maxLength={8}
                  />
                  <Button
                    onClick={() => handleJoin(joinCode)}
                    disabled={joinCode.length < 4 || joinBattle.isPending}
                    className="bg-violet-600 hover:bg-violet-700 text-white"
                  >
                    Join
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Open battles from other users */}
          {openBattles && openBattles.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Open Challenges</h2>
              <div className="space-y-2">
                {openBattles.map((b) => (
                  <Card key={b.id} className="border hover:shadow-sm transition-shadow">
                    <CardContent className="p-4 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-orange-600 dark:text-orange-400 font-bold text-base">
                        {(b.challengerName ?? "?")[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-base text-foreground truncate">{b.challengerName} challenges you</p>
                        <p className="text-sm text-muted-foreground">{b.topicName} · {b.xpWager} XP wager</p>
                      </div>
                      <Button
                        size="sm"
                        className="bg-red-500 hover:bg-red-600 text-white"
                        onClick={() => handleJoin(b.code)}
                        disabled={joinBattle.isPending}
                      >
                        Accept
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* My battle history */}
          {myBattles && myBattles.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">My Battles</h2>
              <div className="space-y-2">
                {myBattles.map((b) => (
                  <Card key={b.id} className="border">
                    <CardContent className="p-4 flex items-center gap-3">
                      <div className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center text-base font-bold",
                        b.status === "finished"
                          ? b.tied ? "bg-gray-100 dark:bg-gray-800/50 text-gray-600 dark:text-gray-400" : b.won ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400" : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                          : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600"
                      )}>
                        {b.status === "finished" ? (b.tied ? "=" : b.won ? "W" : "L") : "⏳"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-base text-foreground truncate">vs {b.opponentName}</p>
                        <p className="text-sm text-muted-foreground">{b.topicName}</p>
                      </div>
                      <div className="text-right">
                        {b.status === "finished" ? (
                          <>
                            <p className="text-base font-bold text-foreground">{b.myScore ?? 0}% vs {b.oppScore ?? 0}%</p>
                            <p className={cn("text-sm font-medium", b.won ? "text-green-600 dark:text-green-400" : b.tied ? "text-gray-500" : "text-red-500")}>
                              {b.won ? `+${b.xpTransferred} XP` : b.tied ? "Tie" : `-${b.xpTransferred} XP`}
                            </p>
                          </>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            {b.status === "waiting" ? "Waiting" : "In Progress"}
                          </Badge>
                        )}
                      </div>
                      {(b.status === "waiting" || b.status === "active") && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setBattleId(b.id); setView(b.status === "waiting" ? "waiting" : "battle"); }}
                        >
                          {b.status === "waiting" ? "View" : "Resume"}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Pending async challenges */}
          {pendingAsync && pendingAsync.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Async Challenges</h2>
              <div className="space-y-2">
                {pendingAsync.map((b) => {
                  const deadline = b.asyncDeadline ? new Date(b.asyncDeadline) : null;
                  const hoursLeft = deadline ? Math.max(0, Math.round((deadline.getTime() - Date.now()) / 3600000)) : null;
                  return (
                    <Card key={b.id} className="border border-purple-200">
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                          <Timer className="w-4 h-4 text-purple-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-base text-foreground truncate">
                            {b.challengerName} sent a challenge
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {hoursLeft !== null ? `${hoursLeft}h remaining` : "Expired"} · {b.xpWager} XP wager
                          </p>
                        </div>
                        <Badge variant="outline" className="text-purple-600 border-purple-300 text-xs">
                          {b.status === "waiting" ? "Pending" : b.status === "active" ? "In Progress" : "Finished"}
                        </Badge>
                        {(b.status === "waiting" || b.status === "active") && (
                          <Button size="sm" className="bg-violet-600 hover:bg-violet-700 text-white"
                            onClick={() => { setBattleId(b.id); setView(b.status === "waiting" ? "waiting" : "battle"); }}
                          >
                            Play
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* Boss Battle History */}
          {bossBattleHistory && bossBattleHistory.length > 0 && (
            <div>
              <button
                className="flex items-center gap-2 w-full text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 hover:text-foreground transition-colors"
                onClick={() => setShowBossHistory(v => !v)}
              >
                <Shield className="w-4 h-4 text-amber-400" />
                Boss Battle History ({bossBattleHistory.length})
                {showBossHistory ? <ChevronUp className="w-3.5 h-3.5 ml-auto" /> : <ChevronDown className="w-3.5 h-3.5 ml-auto" />}
              </button>
              {showBossHistory && (
                <div className="space-y-2">
                  {bossBattleHistory.map((b) => (
                    <div key={b.id} className="studola-card flex items-center gap-4 rounded-xl border border-border/40 bg-card/50 px-4 py-3">
                      <div className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0",
                        b.passed ? "bg-amber-500/20 text-amber-400" : "bg-red-500/20 text-red-400"
                      )}>
                        {b.passed ? "✓" : "✗"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-base text-foreground truncate">{b.subjectName}</p>
                        <p className="text-sm text-muted-foreground">{new Date(b.completedAt).toLocaleDateString()}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-base font-bold text-foreground">{Math.round(b.score)}%</p>
                        <p className={cn("text-sm font-medium", b.xpEarned > 0 ? "text-amber-400" : "text-muted-foreground")}>
                          {b.xpEarned > 0 ? `+${b.xpEarned} XP` : "No XP"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {(!myBattles || myBattles.length === 0) && (!openBattles || openBattles.length === 0) && (
            <div className="rounded-xl studola-card border border-red-200 dark:border-red-700 bg-gradient-to-br from-red-50 to-orange-50 p-8 text-center">
              <div className="w-16 h-16 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-4">
              <Swords className="w-8 h-8 text-red-500" />
            </div>
              <h3 className="text-lg font-display font-bold text-red-900 dark:text-red-100 mb-2">No battles yet — challenge someone!</h3>
              <p className="text-base text-red-700 dark:text-red-400 mb-5 max-w-sm mx-auto">Go head-to-head with classmates in live or async battles. Win streaks earn you the Battle Blaze badge.</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => setView("create")}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl studola-card bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors"
                >
                  <Swords className="w-4 h-4" /> Start a Live Battle
                </button>
                <button
                  onClick={() => navigate("/leaderboard")}
                  className="studola-card flex items-center gap-2 px-5 py-2.5 rounded-xl border border-red-300 dark:border-red-700 bg-card hover:bg-red-50 dark:bg-red-900/20 text-sm font-semibold text-red-700 dark:text-red-400 transition-colors"
                >
                  <Trophy className="w-4 h-4 text-amber-500" /> Challenge from Leaderboard
                </button>
              </div>
            </div>
          )}

          {/* Async challenge creation panel */}
          {asyncView && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <div className="glass-card p-6 w-full max-w-md shadow-2xl">
                {asyncResult ? (
                  <div className="text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto">
                      <Share2 className="w-8 h-8 text-purple-600" />
                    </div>
                    <h3 className="text-2xl font-display font-700 tracking-tight text-foreground">Challenge Created!</h3>
                    <p className="text-base text-muted-foreground">Share this code with your opponent. They have 24 hours to complete it.</p>
                    <div className="bg-muted/40 rounded-xl studola-card p-6 flex items-center justify-between">
                      <span className="text-2xl font-mono font-bold tracking-widest text-foreground">{asyncResult.code}</span>
                      <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(asyncResult.code); toast.success("Code copied!"); }}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">Expires: {new Date(asyncResult.expiresAt).toLocaleString()}</p>
                    <Button className="w-full" onClick={() => { setAsyncView(false); setAsyncResult(null); }}>Done</Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-display font-700 text-foreground">Send Async Challenge</h3>
                      <button onClick={() => setAsyncView(false)} className="text-muted-foreground hover:text-foreground">×</button>
                    </div>
                    <p className="text-base text-muted-foreground">Pick a topic and XP wager. Your opponent has 24h to complete their side.</p>
                    <div className="space-y-3">
                      <div>
                        <label className="text-sm font-medium text-foreground mb-1 block">Topic</label>
                        <TopicPicker selectedTopicId={selectedTopicId} onSelect={setSelectedTopicId} />
                      </div>
                      <div>
                        <label className="text-sm font-medium text-foreground mb-1 block">XP Wager: {xpWager}</label>
                        <input type="range" min={0} max={200} step={10} value={xpWager}
                          onChange={(e) => setXpWager(Number(e.target.value))}
                          className="w-full"
                        />
                      </div>
                    </div>
                    <Button
                      className="w-full bg-violet-600 hover:bg-violet-700 text-white"
                      disabled={!selectedTopicId || createAsync.isPending}
                      onClick={async () => {
                        if (!selectedTopicId) return;
                        try {
                          const result = await createAsync.mutateAsync({ topicId: selectedTopicId, xpWager });
                          setAsyncResult(result);
                        } catch (e: unknown) {
                          toast.error(e instanceof Error ? e.message : "Failed to create challenge");
                        }
                      }}
                    >
                      {createAsync.isPending ? "Creating..." : "Create & Get Code"}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </AppLayout>
    );
  }

  // ─── CREATE ───────────────────────────────────────────────────────────────────
  if (view === "create") {
    return (
      <AppLayout>
        <div className="max-w-xl mx-auto px-4 py-8 space-y-6">
          <button onClick={() => setView("lobby")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">
            {challengeOpponent ? `Challenge ${challengeOpponent}` : "Create a Challenge"}
          </h1>
          {challengeOpponent && (
            <p className="text-base text-muted-foreground -mt-2">
              Share the code with <span className="font-semibold text-foreground">{challengeOpponent}</span> after creating
            </p>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Pick a Topic</CardTitle></CardHeader>
            <CardContent>
              <TopicPicker selectedTopicId={selectedTopicId} onSelect={setSelectedTopicId} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Set XP Wager</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-base text-muted-foreground">Winner takes this XP from the loser. Both players must have enough XP to join.</p>
              <div className="flex gap-2 flex-wrap">
                {[25, 50, 100, 200].map((v) => (
                  <button
                    key={v}
                    onClick={() => setXpWager(v)}
                    className={cn(
                      "px-4 py-2 rounded-lg border text-sm font-semibold transition-all",
                      xpWager === v ? "bg-violet-600 text-white border-violet-600" : "border-border text-foreground hover:border-violet-400"
                    )}
                  >
                    {v} XP
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={10}
                  max={500}
                  value={xpWager}
                  onChange={(e) => setXpWager(Number(e.target.value))}
                  className="w-28"
                />
                <span className="text-base text-muted-foreground">XP (10–500)</span>
              </div>
            </CardContent>
          </Card>

          <Button
            className="w-full bg-violet-600 hover:bg-violet-700 text-white font-bold h-12"
            onClick={handleCreate}
            disabled={!selectedTopicId || createBattle.isPending}
          >
            {createBattle.isPending ? "Creating..." : "Create Challenge →"}
          </Button>
        </div>
      </AppLayout>
    );
  }

  // ─── WAITING ROOM ─────────────────────────────────────────────────────────────
  if (view === "waiting") {
    return (
      <AppLayout>
        <div className="max-w-md mx-auto px-4 py-16 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-violet-50 dark:bg-violet-900/20 border-4 border-violet-200 dark:border-violet-700 flex items-center justify-center mx-auto animate-pulse">
            <Users className="w-10 h-10 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Waiting for opponent…</h1>
            <p className="text-muted-foreground mt-1 text-base">Share this code with your opponent to start the battle</p>
          </div>
          <div className="bg-muted/30 border-2 border-dashed border-border rounded-xl studola-card p-6">
            <p className="text-4xl font-mono font-bold tracking-widest text-foreground">{battleCode}</p>
            <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={copyCode}>
              <Copy className="w-3.5 h-3.5" /> Copy Code
            </Button>
          </div>
          <p className="text-sm text-muted-foreground flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Code expires in 30 minutes
          </p>
          <Button variant="ghost" size="sm" onClick={() => setView("lobby")}>Cancel</Button>
        </div>
      </AppLayout>
    );
  }

  // ─── BATTLE ───────────────────────────────────────────────────────────────────
  if (view === "battle") {
    const totalQ = questions?.length ?? 10;
    const myDone = battleState?.myAnswerCount ?? 0;
    const oppDone = battleState?.opponentAnswerCount ?? 0;

    if (!questions || questions.length === 0) {
      return (
        <AppLayout>
          <div className="max-w-md mx-auto px-4 py-16 text-center">
            <div className="animate-spin w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-muted-foreground">Loading battle questions…</p>
          </div>
        </AppLayout>
      );
    }

    // All answered — waiting for opponent
    if (myDone >= totalQ && battleState?.status !== "finished") {
      return (
        <AppLayout>
          <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
            <h2 className="text-2xl font-display font-700 tracking-tight text-foreground">You finished!</h2>
            <p className="text-muted-foreground">Waiting for your opponent to finish… ({oppDone}/{totalQ} answered)</p>
            <div className="w-full bg-slate-100 dark:bg-slate-800/50 rounded-full h-2 mt-2">
              <div className="bg-violet-500 h-2 rounded-full transition-all" style={{ width: `${(oppDone / totalQ) * 100}%` }} />
            </div>
          </div>
        </AppLayout>
      );
    }

    return (
      <AppLayout>
        <div className="max-w-xl mx-auto px-4 py-6 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Swords className="w-5 h-5 text-red-500" />
              <span className="font-bold text-foreground">{battleState?.topicName ?? "Battle"}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><Zap className="w-3.5 h-3.5 text-violet-500" /> You: {myDone}/{totalQ}</span>
              <span className="flex items-center gap-2"><Users className="w-3.5 h-3.5 text-orange-400" /> Opp: {oppDone}/{totalQ}</span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-100 dark:bg-slate-800/50 rounded-full h-1.5">
            <div className="bg-violet-500 h-1.5 rounded-full transition-all" style={{ width: `${((currentQuestionIdx) / totalQ) * 100}%` }} />
          </div>
          {/* Countdown timer */}
          {!selectedAnswer && (
            <div className="flex items-center justify-center gap-2">
              <div className={cn(
                "relative w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg border-4 transition-all",
                timeLeft > 10 ? "border-violet-400 text-violet-600 dark:text-violet-400" : timeLeft > 5 ? "border-amber-400 text-amber-600 dark:text-amber-400" : "border-red-500 text-red-600 dark:text-red-400 animate-pulse"
              )}>
                {timeLeft}
              </div>
              <span className="text-sm text-muted-foreground">seconds left</span>
            </div>
          )}

          {/* Question */}
          {currentQuestion && (
            <Card className="border-2">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start gap-2">
                  <span className="text-sm font-bold text-muted-foreground bg-slate-100 dark:bg-slate-800/50 px-2 py-0.5 rounded mt-0.5">Q{currentQuestionIdx + 1}</span>
                  <p className="text-base font-medium text-foreground leading-relaxed">{currentQuestion.question}</p>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {options.map(({ key, text }) => {
                    const isSelected = selectedAnswer === key;
                    const isCorrect = selectedAnswer !== null && key === currentQuestion.correctOption;
                    const isWrong = isSelected && key !== currentQuestion.correctOption;
                    return (
                      <button
                        key={key}
                        onClick={() => !selectedAnswer && handleAnswer(key)}
                        disabled={!!selectedAnswer || submitAnswer.isPending}
                        className={cn(
                          "w-full text-left px-4 py-3 rounded-xl studola-card border-2 text-sm font-medium transition-all",
                          selectedAnswer === null
                            ? "border-border hover:border-violet-400 hover:bg-violet-50 dark:bg-violet-900/20 text-foreground"
                            : isCorrect
                              ? "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300"
                              : isWrong
                                ? "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300"
                                : "border-border text-muted-foreground opacity-60"
                        )}
                      >
                        <span className="font-bold mr-2">{key}.</span>{text}
                        {isCorrect && <CheckCircle className="w-4 h-4 inline ml-2 text-green-500" />}
                        {isWrong && <XCircle className="w-4 h-4 inline ml-2 text-red-500" />}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </AppLayout>
    );
  }

  // ─── RESULT ───────────────────────────────────────────────────────────────────
  if (view === "result") {
    const myScore = battleState?.myScore ?? 0;
    const oppScore = battleState?.challengedScore !== null
      ? (battleState?.isChallenger ? battleState?.challengedScore : battleState?.challengerScore)
      : 0;
    const won = battleState?.winnerId !== null && battleState?.isChallenger
      ? battleState?.winnerId === battleState?.challengerId
      : battleState?.winnerId === battleState?.challengedId;
    const tied = battleState?.status === "finished" && battleState?.winnerId === null;

    return (
      <AppLayout>
        <div className="max-w-md mx-auto px-4 py-12 text-center space-y-6">
          <div className={cn(
            "w-24 h-24 rounded-full flex items-center justify-center mx-auto text-5xl",
            tied ? "bg-gray-100 dark:bg-gray-800/50" : won ? "bg-yellow-100 dark:bg-yellow-900/30" : "bg-red-50 dark:bg-red-900/20"
          )}>
            {tied ? <Handshake className="w-12 h-12 text-gray-500" /> : won ? <Trophy className="w-12 h-12 text-yellow-500" /> : <Frown className="w-12 h-12 text-red-500" />}
          </div>
          <div>
            <h1 className={cn("text-3xl font-display font-bold tracking-tight", tied ? "text-gray-700 dark:text-gray-300" : won ? "text-yellow-600" : "text-red-600 dark:text-red-400")}>
              {tied ? "It's a Tie!" : won ? "You Won!" : "You Lost!"}
            </h1>
            <p className="text-muted-foreground mt-1">
              {tied
                ? "No XP transferred — great match!"
                : won
                  ? `+${battleState?.xpTransferred ?? 0} XP earned`
                  : `-${battleState?.xpTransferred ?? 0} XP lost`}
            </p>
          </div>

          <Card className="border-2">
            <CardContent className="p-5">
              <div className="flex items-center justify-around">
                <div className="text-center">
                  <p className="text-3xl font-bold text-foreground">{myScore}%</p>
                  <p className="text-sm text-muted-foreground mt-1">Your Score</p>
                </div>
                <div className="text-2xl font-bold text-muted-foreground">vs</div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-foreground">{oppScore ?? 0}%</p>
                  <p className="text-sm text-muted-foreground mt-1">Opponent</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => { setView("lobby"); setBattleId(null); refetchMyBattles(); refetchOpen(); }}>
              Back to Lobby
            </Button>
            <Button className="flex-1 bg-violet-600 hover:bg-violet-700 text-white" onClick={() => {
              // Pre-fill topic and wager from the finished battle
              if (battleState?.topicId) setSelectedTopicId(battleState.topicId);
              if (battleState?.xpWager) setXpWager(battleState.xpWager);
              setBattleId(null);
              setView("create");
            }}>
              <Swords className="w-4 h-4 mr-2" /> Rematch
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  return null;
}

// ─── Topic Picker Sub-component ───────────────────────────────────────────────
function TopicPicker({ selectedTopicId, onSelect }: { selectedTopicId: number | null; onSelect: (id: number) => void }) {
  const { data: exams } = trpc.exams.list.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const [selectedExamSlug, setSelectedExamSlug] = useState<string>("");

  useEffect(() => {
    if (exams && exams.length > 0 && !selectedExamSlug) {
      setSelectedExamSlug(exams[0].slug);
    }
  }, [exams, selectedExamSlug]);

  const { data: subjects } = trpc.subjects.byExam.useQuery(
    { examSlug: selectedExamSlug },
    { enabled: !!selectedExamSlug }
  );
  const [selectedSubjectSlug, setSelectedSubjectSlug] = useState<string>("");

  const { data: topics } = trpc.topics.bySubject.useQuery(
    { subjectSlug: selectedSubjectSlug, examSlug: selectedExamSlug },
    { enabled: !!selectedSubjectSlug && !!selectedExamSlug }
  );

  return (
    <div className="space-y-3">
      {exams && (
        <div className="flex gap-2 flex-wrap">
          {exams.map((e) => (
            <button
              key={e.slug}
              onClick={() => { setSelectedExamSlug(e.slug); setSelectedSubjectSlug(""); }}
              className={cn(
                "px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                selectedExamSlug === e.slug ? "bg-violet-600 text-white border-violet-600" : "border-border text-foreground hover:border-violet-400"
              )}
            >
              {e.name}
            </button>
          ))}
        </div>
      )}
      {subjects && subjects.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {subjects.map((s) => (
            <button
              key={s.slug}
              onClick={() => setSelectedSubjectSlug(s.slug)}
              className={cn(
                "px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                selectedSubjectSlug === s.slug ? "bg-blue-600 text-white border-blue-600" : "border-border text-foreground hover:border-blue-400"
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      {topics && topics.length > 0 && (
        <div className="space-y-1 max-h-48 overflow-y-auto">
          {topics.map((t) => (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              className={cn(
                "w-full text-left px-3 py-2 rounded-lg border text-sm transition-all",
                selectedTopicId === t.id ? "bg-violet-50 dark:bg-violet-900/20 border-violet-400 text-violet-800 dark:text-violet-300 font-medium" : "border-border text-foreground hover:border-violet-300 dark:border-violet-700"
              )}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      {!selectedSubjectSlug && <p className="text-sm text-muted-foreground">Select an exam and subject to see topics</p>}
    </div>
  );
}

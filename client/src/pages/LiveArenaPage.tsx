import { useState, useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Trophy, Users, Zap, Clock, CheckCircle, XCircle, Crown, Play, Plus, LogIn, RotateCcw, Medal } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";
import { playQuizCorrect, playQuizWrong, playDeckComplete } from "@/lib/sounds";

// ── Types ────────────────────────────────────────────────────────────────────

type ArenaView = "home" | "lobby" | "question" | "answer" | "results";

interface PlayerEntry {
  userId: number;
  name: string;
  avatar: string | null;
  score?: number;
  rank?: number;
}

interface QuestionData {
  idx: number;
  total: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  timeLimitMs: number;
}

interface AnswerResult {
  correct: boolean;
  correctOption: string;
  pointsEarned: number;
  streak: number;
  totalScore: number;
}

// ── Component ────────────────────────────────────────────────────────────────

export default function LiveArenaPage() {
  usePageTitle("Live Arena");
  const { user } = useAuth();

  const [view, setView] = useState<ArenaView>("home");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [players, setPlayers] = useState<PlayerEntry[]>([]);
  const [topicId, setTopicId] = useState<number | null>(null);
  const [topicName, setTopicName] = useState<string | null>(null);
  const [topicSearch, setTopicSearch] = useState("");
  const [question, setQuestion] = useState<QuestionData | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [answerResult, setAnswerResult] = useState<AnswerResult | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [correctOption, setCorrectOption] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<PlayerEntry[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [myScore, setMyScore] = useState(0);
  const [myStreak, setMyStreak] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: allTopics = [] } = trpc.topics.listAll.useQuery();
  const filteredTopics = (allTopics as Array<{ id: number; name: string }>)
    .filter(t => t.name.toLowerCase().includes(topicSearch.toLowerCase()))
    .slice(0, 20);

  // ── Socket setup ───────────────────────────────────────────────────────────
  const connect = useCallback(() => {
    if (socketRef.current?.connected) return;
    const socket = io({ path: "/ws/arena", transports: ["websocket"] });
    socketRef.current = socket;

    socket.on("arena:created", ({ code }: { code: string }) => {
      setRoomCode(code);
    });

    socket.on("arena:joined", ({ code }: { code: string }) => {
      setRoomCode(code);
    });

    socket.on("arena:lobby", ({ players: ps, isHost: host }: { players: PlayerEntry[]; isHost: boolean; code: string }) => {
      setPlayers(ps);
      setIsHost(host);
      setView("lobby");
    });

    socket.on("arena:topicSet", ({ topicId: tid, topicName: tname }: { topicId: number; topicName: string }) => {
      setTopicId(tid);
      setTopicName(tname);
    });

    socket.on("arena:gameStart", () => {
      setMyScore(0);
      setMyStreak(0);
      setGameOver(false);
    });

    socket.on("arena:question", (q: QuestionData) => {
      setQuestion(q);
      setSelectedAnswer(null);
      setAnswerResult(null);
      setShowAnswer(false);
      setCorrectOption(null);
      setExplanation(null);
      setTimeLeft(Math.round(q.timeLimitMs / 1000));
      setView("question");

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    });

    socket.on("arena:answerResult", (result: AnswerResult) => {
      setAnswerResult(result);
      setMyScore(result.totalScore);
      setMyStreak(result.streak);
    });

    socket.on("arena:scoreUpdate", (lb: PlayerEntry[]) => {
      setLeaderboard(lb);
    });

    socket.on("arena:showAnswer", ({ correctOption: co, explanation: ex, leaderboard: lb }: { correctOption: string; explanation: string | null; leaderboard: PlayerEntry[] }) => {
      if (timerRef.current) clearInterval(timerRef.current);
      setCorrectOption(co);
      setExplanation(ex);
      setShowAnswer(true);
      setLeaderboard(lb);
      setView("answer");
      // Play sound based on whether user's answer was correct
      if (selectedAnswer === co) playQuizCorrect(); else playQuizWrong();
    });

    socket.on("arena:gameOver", ({ leaderboard: lb }: { leaderboard: PlayerEntry[] }) => {
      if (timerRef.current) clearInterval(timerRef.current);
      setLeaderboard(lb);
      setGameOver(true);
      setView("results");
      playDeckComplete();
    });

    socket.on("arena:playerLeft", ({ players: ps }: { players: PlayerEntry[] }) => {
      setPlayers(ps);
    });

    socket.on("arena:hostTransfer", () => {
      setIsHost(true);
      toast.info("You are now the host.");
    });

    socket.on("arena:error", ({ message }: { message: string }) => {
      toast.error(message);
    });

    socket.on("disconnect", () => {
      toast.error("Disconnected from arena.");
    });
  }, []);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // ── Actions ────────────────────────────────────────────────────────────────

  function handleCreate() {
    if (!user) return;
    connect();
    socketRef.current?.emit("arena:create", {
      userId: (user as any).id ?? 0,
      name: (user as any).name ?? "Player",
      avatar: (user as any).avatarUrl ?? null,
    });
  }

  function handleJoin() {
    if (!joinCode.trim()) { toast.error("Enter a room code."); return; }
    if (!user) return;
    connect();
    socketRef.current?.emit("arena:join", {
      code: joinCode.trim().toUpperCase(),
      userId: (user as any).id ?? 0,
      name: (user as any).name ?? "Player",
      avatar: (user as any).avatarUrl ?? null,
    });
  }

  function handleSetTopic(tid: number, tname: string) {
    setTopicId(tid);
    setTopicName(tname);
    socketRef.current?.emit("arena:setTopic", { code: roomCode, topicId: tid, topicName: tname });
    setTopicSearch("");
  }

  function handleStart() {
    if (!topicId) { toast.error("Select a topic first."); return; }
    socketRef.current?.emit("arena:start", { code: roomCode, questionTimerMs: 20000 });
  }

  function handleAnswer(letter: string) {
    if (selectedAnswer) return;
    setSelectedAnswer(letter);
    socketRef.current?.emit("arena:answer", { code: roomCode, answer: letter });
  }

  function handleLeave() {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setView("home");
    setRoomCode("");
    setJoinCode("");
    setPlayers([]);
    setTopicId(null);
    setTopicName(null);
    setQuestion(null);
    setLeaderboard([]);
    setMyScore(0);
    setMyStreak(0);
    setGameOver(false);
  }

  // ── HOME ───────────────────────────────────────────────────────────────────
  if (view === "home") {
    return (
      <AppLayout>
        <div className="max-w-md mx-auto px-4 py-10 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-pink-500 rounded-xl flex items-center justify-center mx-auto">
              <Zap className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Live Arena</h1>
            <p className="text-base text-muted-foreground">Real-time multiplayer MCAT quizzes. Race your friends to the top.</p>
          </div>

          <Card className="border-2 border-violet-200 dark:border-violet-700">
            <CardContent className="p-5 space-y-3">
              <Button onClick={handleCreate} className="w-full bg-violet-600 hover:bg-violet-700 text-white h-12 text-base font-semibold flex items-center gap-2">
                <Plus className="w-5 h-5" />Create a Room
              </Button>
              <div className="relative">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
                <div className="relative flex justify-center text-sm text-muted-foreground bg-card px-2">or join with a code</div>
              </div>
              <div className="flex gap-2">
                <input
                  className="flex-1 border rounded-lg px-3 py-2 text-sm font-mono uppercase tracking-widest focus:outline-none focus:ring-2 focus:ring-violet-400 bg-background"
                  placeholder="ABC123"
                  maxLength={6}
                  value={joinCode}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())}
                  onKeyDown={e => e.key === "Enter" && handleJoin()}
                />
                <Button onClick={handleJoin} variant="outline" className="flex items-center gap-1 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:bg-violet-900/20">
                  <LogIn className="w-4 h-4" />Join
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border bg-slate-50 dark:bg-slate-800/30">
            <CardContent className="p-4 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">How it works</p>
              <div className="space-y-1.5 text-base text-foreground">
                <p>1. Create a room and share the 6-letter code with friends</p>
                <p>2. Host picks a topic and starts the game</p>
                <p>3. Everyone sees the same question at the same time</p>
                <p>4. Faster correct answers = more points + streak bonuses</p>
                <p>5. Live leaderboard updates after every question</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }

  // ── LOBBY ──────────────────────────────────────────────────────────────────
  if (view === "lobby") {
    return (
      <AppLayout>
        <div className="max-w-md mx-auto px-4 py-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-display font-700 tracking-tight text-foreground">Waiting Room</h2>
              <p className="text-base text-muted-foreground">Share this code with friends</p>
            </div>
            <Button size="sm" variant="ghost" onClick={handleLeave} className="text-muted-foreground">Leave</Button>
          </div>

          {/* Room code */}
          <Card className="border-2 border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20">
            <CardContent className="p-4 text-center">
              <p className="text-xs text-violet-600 dark:text-violet-400 font-semibold uppercase tracking-widest mb-1">Room Code</p>
              <p className="text-4xl font-black tracking-[0.3em] text-violet-700 dark:text-violet-300 font-mono">{roomCode}</p>
              <Button
                size="sm"
                variant="ghost"
                className="mt-2 text-xs text-violet-600 dark:text-violet-400 hover:text-violet-800 dark:text-violet-300"
                onClick={() => { navigator.clipboard.writeText(roomCode); toast.success("Code copied!"); }}
              >
                Copy code
              </Button>
            </CardContent>
          </Card>

          {/* Players */}
          <Card className="border-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-500" />
                Players ({players.length}/8)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {players.map((p, i) => (
                <div key={p.userId} className="flex items-center gap-3 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/30">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-400 to-pink-400 flex items-center justify-center text-white text-xs font-bold">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-base font-medium text-foreground">{p.name}</span>
                  {i === 0 && <Badge className="ml-auto bg-yellow-500 text-white text-xs">Host</Badge>}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Topic selection (host only) */}
          {isHost && (
            <Card className="border-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Pick a Topic</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {topicName && (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700">
                    <CheckCircle className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                    <span className="text-sm font-medium text-violet-800 dark:text-violet-300">{topicName}</span>
                  </div>
                )}
                <input
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-background"
                  placeholder="Search topics..."
                  value={topicSearch}
                  onChange={e => setTopicSearch(e.target.value)}
                />
                {topicSearch && (
                  <div className="max-h-36 overflow-y-auto space-y-1">
                    {filteredTopics.map(t => (
                      <button
                        key={t.id}
                        onClick={() => handleSetTopic(t.id, t.name)}
                        className="w-full text-left px-3 py-2 rounded-lg text-base hover:bg-violet-50 dark:bg-violet-900/20 text-foreground transition-colors"
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {!isHost && topicName && (
            <div className="text-center text-base text-muted-foreground">
              Topic: <span className="font-semibold text-foreground">{topicName}</span>
            </div>
          )}

          {isHost && (
            <Button
              onClick={handleStart}
              disabled={!topicId || players.length < 1}
              className="w-full bg-violet-600 hover:bg-violet-700 text-white h-12 text-base font-semibold flex items-center gap-2"
            >
              <Play className="w-5 h-5" />Start Game ({players.length} player{players.length !== 1 ? "s" : ""})
            </Button>
          )}

          {!isHost && (
            <div className="text-center text-sm text-muted-foreground animate-pulse">
              Waiting for host to start the game...
            </div>
          )}
        </div>
      </AppLayout>
    );
  }

  // ── QUESTION ───────────────────────────────────────────────────────────────
  if (view === "question" && question) {
    const timerPct = (timeLeft / (question.timeLimitMs / 1000)) * 100;
    const optKey = (l: string) => `option${l}` as "optionA" | "optionB" | "optionC" | "optionD";

    return (
      <AppLayout>
        <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-xs">Q{question.idx + 1}/{question.total}</Badge>
              {myStreak >= 2 && <Badge className="bg-orange-500 text-white text-xs">{myStreak}x Streak</Badge>}
            </div>
            <div className={cn("flex items-center gap-1 font-mono font-bold text-lg", timeLeft <= 5 ? "text-red-500" : "text-foreground")}>
              <Clock className="w-4 h-4" />{timeLeft}s
            </div>
          </div>

          <Progress value={timerPct} className={cn("h-2", timeLeft <= 5 ? "[&>div]:bg-red-500" : "[&>div]:bg-violet-500")} />

          {/* Score */}
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Your score</span>
            <span className="font-bold text-violet-600 dark:text-violet-400">{myScore.toLocaleString()} pts</span>
          </div>

          {/* Question */}
          <Card className="border-2">
            <CardContent className="p-5">
              <p className="text-base font-semibold text-foreground leading-relaxed">{question.question}</p>
            </CardContent>
          </Card>

          {/* Options */}
          <div className="grid grid-cols-1 gap-2">
            {(["A", "B", "C", "D"] as const).map(letter => {
              const isSelected = selectedAnswer === letter;
              return (
                <button
                  key={letter}
                  onClick={() => handleAnswer(letter)}
                  disabled={!!selectedAnswer}
                  className={cn(
                    "w-full text-left flex items-start gap-3 px-4 py-3 rounded-xl studola-card border-2 text-sm transition-all font-medium",
                    isSelected
                      ? "border-violet-500 bg-violet-100 dark:bg-violet-900/30 text-violet-900 dark:text-violet-100"
                      : selectedAnswer
                      ? "border-border bg-slate-50 dark:bg-slate-800/30 text-muted-foreground opacity-60"
                      : "border-border hover:border-violet-400 hover:bg-violet-50 dark:bg-violet-900/20 text-foreground active:scale-[0.98]"
                  )}
                >
                  <span className={cn("font-black w-6 shrink-0", isSelected ? "text-violet-600 dark:text-violet-400" : "text-muted-foreground")}>{letter}</span>
                  <span>{question[optKey(letter)]}</span>
                </button>
              );
            })}
          </div>

          {selectedAnswer && !showAnswer && (
            <p className="text-center text-sm text-muted-foreground animate-pulse">Waiting for others...</p>
          )}

          {/* Mini leaderboard */}
          {leaderboard.length > 0 && (
            <Card className="border bg-slate-50 dark:bg-slate-800/30">
              <CardContent className="p-3">
                <p className="text-sm font-semibold text-muted-foreground mb-2">Live Standings</p>
                <div className="space-y-1">
                  {leaderboard.slice(0, 4).map((p, i) => (
                    <div key={p.userId} className="flex items-center gap-2 text-xs">
                      <span className="w-4 font-bold text-muted-foreground">{i + 1}</span>
                      <span className="flex-1 font-medium text-foreground truncate">{p.name}</span>
                      <span className="font-bold text-violet-600 dark:text-violet-400">{(p.score ?? 0).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </AppLayout>
    );
  }

  // ── ANSWER REVEAL ──────────────────────────────────────────────────────────
  if (view === "answer") {
    const optKey = (l: string) => `option${l}` as "optionA" | "optionB" | "optionC" | "optionD";
    return (
      <AppLayout>
        <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
          {/* Result banner */}
          {answerResult && (
            <div className={cn(
              "rounded-xl studola-card p-6 text-center border-2",
              answerResult.correct ? "bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700" : "bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700"
            )}>
              {answerResult.correct ? (
                <>
                  <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-1" />
                  <p className="font-bold text-green-700 dark:text-green-400">Correct! +{answerResult.pointsEarned.toLocaleString()} pts</p>
                  {answerResult.streak >= 2 && <p className="text-sm text-green-600 dark:text-green-400">{answerResult.streak}x streak bonus!</p>}
                </>
              ) : (
                <>
                  <XCircle className="w-8 h-8 text-red-500 mx-auto mb-1" />
                  <p className="font-bold text-red-700 dark:text-red-400">Incorrect</p>
                </>
              )}
            </div>
          )}

          {/* Answer options */}
          {question && (
            <Card className="border-2">
              <CardContent className="p-4 space-y-2">
                {(["A", "B", "C", "D"] as const).map(letter => {
                  const isCorrect = correctOption === letter;
                  const isUserWrong = selectedAnswer === letter && !isCorrect;
                  return (
                    <div key={letter} className={cn(
                      "flex items-start gap-3 px-3 py-2 rounded-lg border text-sm",
                      isCorrect ? "bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700 text-green-800 dark:text-green-300 font-semibold" :
                      isUserWrong ? "bg-red-100 dark:bg-red-900/30 border-red-300 dark:border-red-700 text-red-700 dark:text-red-400" :
                      "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    )}>
                      <span className="font-bold w-5 shrink-0">{letter}.</span>
                      <span>{question[optKey(letter)]}</span>
                      {isCorrect && <CheckCircle className="w-4 h-4 ml-auto shrink-0 text-green-600 dark:text-green-400" />}
                    </div>
                  );
                })}
                {explanation && (
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-3 mt-2">
                    <p className="text-sm font-semibold text-blue-700 dark:text-blue-400 mb-1">Explanation</p>
                    <p className="text-base text-blue-800 dark:text-blue-300">{explanation}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Leaderboard */}
          <Card className="border-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-500" />Standings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {leaderboard.map((p, i) => (
                <div key={p.userId} className={cn(
                  "flex items-center gap-3 p-2 rounded-lg",
                  i === 0 ? "bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200" : "bg-slate-50 dark:bg-slate-800/30"
                )}>
                  <span className={cn("w-6 h-6 rounded-full flex items-center justify-center text-xs font-black",
                    i === 0 ? "bg-yellow-400 text-white" : i === 1 ? "bg-slate-300 text-slate-700 dark:text-slate-300" : i === 2 ? "bg-amber-600 text-white" : "bg-slate-100 dark:bg-slate-800/50 text-slate-500"
                  )}>
                    {i === 0 ? <Crown className="w-3 h-3" /> : i + 1}
                  </span>
                  <span className="flex-1 text-base font-medium text-foreground truncate">{p.name}</span>
                  <span className="font-bold text-violet-600 dark:text-violet-400 text-sm">{(p.score ?? 0).toLocaleString()}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <p className="text-center text-sm text-muted-foreground animate-pulse">Next question coming up...</p>
        </div>
      </AppLayout>
    );
  }

  // ── RESULTS ────────────────────────────────────────────────────────────────
  if (view === "results") {
    const myRank = leaderboard.findIndex(p => p.userId === (user as any)?.id) + 1;
    return (
      <AppLayout>
        <div className="max-w-md mx-auto px-4 py-6 space-y-5">
          <div className="text-center space-y-2">
            <Trophy className="w-14 h-14 text-yellow-500 mx-auto" />
            <h2 className="text-3xl font-display font-800 tracking-tight text-foreground">Game Over!</h2>
            {myRank > 0 && (
              <p className="text-base text-muted-foreground">
                You finished <span className="font-bold text-foreground">#{myRank}</span> with <span className="font-bold text-violet-600 dark:text-violet-400">{myScore.toLocaleString()} pts</span>
              </p>
            )}
          </div>

          <Card className="border-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-500" />Final Leaderboard
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {leaderboard.map((p, i) => (
                <div key={p.userId} className={cn(
                  "flex items-center gap-3 p-4 rounded-xl studola-card border-2",
                  i === 0 ? "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-300" :
                  i === 1 ? "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700" :
                  i === 2 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700" :
                  "bg-card border-slate-100"
                )}>
                  <span className={cn("w-8 h-8 rounded-full flex items-center justify-center text-sm font-black",
                    i === 0 ? "bg-yellow-400 text-white" : i === 1 ? "bg-slate-300 text-slate-700 dark:text-slate-300" : i === 2 ? "bg-amber-600 text-white" : "bg-slate-100 dark:bg-slate-800/50 text-slate-500"
                  )}>
                    {i === 0 ? <Medal className="w-5 h-5 text-yellow-400" /> : i === 1 ? <Medal className="w-5 h-5 text-slate-400" /> : i === 2 ? <Medal className="w-5 h-5 text-amber-600 dark:text-amber-400" /> : i + 1}
                  </span>
                  <span className="flex-1 font-semibold text-foreground truncate">{p.name}</span>
                  <span className="font-bold text-violet-600 dark:text-violet-400">{(p.score ?? 0).toLocaleString()} pts</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={handleLeave} variant="outline" className="flex-1 flex items-center gap-2">
              <RotateCcw className="w-4 h-4" />New Game
            </Button>
            {isHost && (
              <Button
                onClick={() => {
                  setView("lobby");
                  setMyScore(0);
                  setMyStreak(0);
                  setLeaderboard([]);
                }}
                className="flex-1 bg-violet-600 hover:bg-violet-700 text-white flex items-center gap-2"
              >
                <Play className="w-4 h-4" />Play Again
              </Button>
            )}
          </div>
        </div>
      </AppLayout>
    );
  }

  return null;
}

import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Users, Plus, Timer, Zap, Play, X, Crown, CheckCircle2, Coffee, Copy, Link, Pause, PartyPopper } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

// ─── Server-synced Pomodoro Timer ─────────────────────────────────────────────
function PomodoroTimer({
  pomodoroEndsAt,
  currentPhase,
  pomodoroMinutes,
  breakMinutes,
  pomodoroRound,
}: {
  pomodoroEndsAt: number | null | undefined;
  currentPhase: "idle" | "work" | "break";
  pomodoroMinutes: number;
  breakMinutes: number;
  pomodoroRound: number;
}) {
  const [timeLeft, setTimeLeft] = useState<number>(pomodoroMinutes * 60);

  useEffect(() => {
    const computeLeft = () => {
      if (!pomodoroEndsAt || currentPhase === "idle") {
        setTimeLeft(pomodoroMinutes * 60);
        return;
      }
      const nowSec = Math.floor(Date.now() / 1000);
      setTimeLeft(Math.max(0, pomodoroEndsAt - nowSec));
    };
    computeLeft();
    const interval = setInterval(computeLeft, 1000);
    return () => clearInterval(interval);
  }, [pomodoroEndsAt, currentPhase, pomodoroMinutes]);

  const totalSeconds = currentPhase === "break" ? breakMinutes * 60 : pomodoroMinutes * 60;
  const pct = totalSeconds > 0 ? ((totalSeconds - timeLeft) / totalSeconds) * 100 : 0;
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const isLow = timeLeft < 60 && currentPhase !== "idle";
  const isWork = currentPhase === "work";
  const isBreak = currentPhase === "break";

  const strokeColor = isLow ? "#ef4444" : isWork ? "#a78bfa" : isBreak ? "#f59e0b" : "#6b7280";
  const phaseLabel = isWork
    ? `Round ${pomodoroRound} · focus`
    : isBreak
    ? "break"
    : "ready";

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-32 h-32">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
          <circle
            cx="50" cy="50" r="45" fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeDasharray={`${2 * Math.PI * 45}`}
            strokeDashoffset={`${2 * Math.PI * 45 * (1 - pct / 100)}`}
            strokeLinecap="round"
            className="transition-all duration-1000"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-2xl font-black font-mono ${isLow ? "text-red-400 animate-pulse" : "text-foreground"}`}>
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </span>
          <span className={`text-sm ${isBreak ? "text-amber-400" : "text-muted-foreground"}`}>{phaseLabel}</span>
        </div>
      </div>
      {isBreak && (
        <div className="flex items-center gap-1.5 text-xs text-amber-400 font-medium">
          <Coffee className="w-3.5 h-3.5" />
          Break time!
        </div>
      )}
    </div>
  );
}

export default function StudyRoomsPage() {
  usePageTitle("Study Rooms");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [pomodoroMins, setPomodoroMins] = useState(25);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const prevPhaseRef = useRef<string>("idle");

  const utils = trpc.useUtils();

  // Room list — refresh every 10s
  const { data: rooms, isLoading } = trpc.studyRooms.list.useQuery(undefined, {
    refetchInterval: 10000,
  });

  // Active room basic info — refresh every 5s
  const { data: activeRoom } = trpc.studyRooms.get.useQuery(
    { roomId: activeRoomId! },
    { enabled: !!activeRoomId, refetchInterval: 5000 }
  );

  // Server-side timer state — polls every 3s for real-time sync across all members
  const { data: timerState } = trpc.studyRooms.syncTimer.useQuery(
    { roomId: activeRoomId! },
    {
      enabled: !!activeRoomId,
      refetchInterval: 3000,
      refetchIntervalInBackground: true,
    }
  );

  // Notify when phase changes (work→break, break→idle)
  useEffect(() => {
    if (!timerState) return;
    const prev = prevPhaseRef.current;
    const curr = timerState.currentPhase;
    if (prev === "work" && curr === "break") {
      toast.success("Pomodoro complete! Take a break.", { duration: 8000 });
    } else if (prev === "break" && curr === "idle") {
      toast.success("Break over! Ready for the next round.", { duration: 6000 });
    }
    prevPhaseRef.current = curr;
  }, [timerState?.currentPhase]);

  const createRoom = trpc.studyRooms.create.useMutation({
    onSuccess: (room) => {
      utils.studyRooms.list.invalidate();
      setShowCreate(false);
      setActiveRoomId(room.id);
      toast.success("Study room created! Invite friends to join.");
    },
    onError: () => toast.error("Failed to create room"),
  });

  const joinRoom = trpc.studyRooms.join.useMutation({
    onSuccess: (_, vars) => {
      utils.studyRooms.list.invalidate();
      setActiveRoomId(vars.roomId);
      toast.success("Joined the study room!");
    },
    onError: () => toast.error("Failed to join room"),
  });

  const startPomodoro = trpc.studyRooms.startPomodoro.useMutation({
    onSuccess: () => {
      utils.studyRooms.syncTimer.invalidate({ roomId: activeRoomId! });
      toast.success("Pomodoro started! Focus time");
    },
    onError: (e) => toast.error(e.message),
  });

  const startBreak = trpc.studyRooms.startBreak.useMutation({
    onSuccess: () => {
      utils.studyRooms.syncTimer.invalidate({ roomId: activeRoomId! });
      toast.success("Break started!");
    },
    onError: (e) => toast.error(e.message),
  });

  const joinByCode = trpc.studyRooms.joinByCode.useMutation({
    onSuccess: (data) => {
      utils.studyRooms.list.invalidate();
      setActiveRoomId(data.roomId);
      setJoinCode("");
      toast.success(`Joined "${data.roomName}"!`);
    },
    onError: (e) => toast.error(e.message || "Invalid invite code"),
  });
  const closeRoom = trpc.studyRooms.close.useMutation({
    onSuccess: () => {
      utils.studyRooms.list.invalidate();
      setActiveRoomId(null);
      toast.success("+25 XP for completing a study session!");
    },
    onError: () => toast.error("Failed to close room"),
  });

  const isHost = activeRoom && user && (activeRoom as any).hostUserId === (user as any).id;
  const phase = timerState?.currentPhase ?? "idle";

  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-8 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground">Loading study rooms...</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground flex items-center gap-2">
              <Users className="w-6 h-6 text-violet-400" />
              Peer Study Rooms
            </h1>
            <p className="text-muted-foreground text-base mt-1">
              Study together with Pomodoro timers. Earn +25 XP per session.
            </p>
          </div>
          {user && (
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <div className="flex items-center gap-1.5">
                <Input
                  placeholder="Room code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-28 h-9 text-sm bg-muted/30 uppercase tracking-widest font-mono"
                  maxLength={8}
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 border-violet-500/40 text-violet-400 hover:bg-violet-500/10"
                  onClick={() => joinByCode.mutate({ code: joinCode })}
                  disabled={joinCode.length < 4 || joinByCode.isPending}
                >
                  <Link className="w-3.5 h-3.5 mr-1" />
                  Join
                </Button>
              </div>
              <Button
                className="bg-violet-600 hover:bg-violet-700 text-white gap-2"
                onClick={() => setShowCreate(true)}
              >
                <Plus className="w-4 h-4" />
                Create Room
              </Button>
            </div>
          )}
        </div>

        {/* Active room panel */}
        {activeRoom && (
          <Card className="mb-8 border-violet-500/30 bg-violet-950/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  {(activeRoom as any).name}
                  <Badge className="bg-violet-500/20 text-violet-400 border-violet-500/30 text-xs">
                    You're in this room
                  </Badge>
                  {timerState && (
                    <Badge className={`text-xs ${
                      phase === "work" ? "bg-violet-500/20 text-violet-400 border-violet-500/30" :
                      phase === "break" ? "bg-amber-500/20 text-amber-400 border-amber-500/30" :
                      "bg-gray-500/20 text-gray-400 border-gray-500/30"
                    }`}>
                      {phase === "work" ? <><Timer className="w-3 h-3 inline mr-1" /> Round ${timerState.pomodoroRound}</> :
                       phase === "break" ? <><Coffee className="w-3 h-3 inline mr-1" /> Break</> : <><Pause className="w-3 h-3 inline mr-1" /> Idle</>}
                    </Badge>
                  )}
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs border-red-500/30 text-red-400 hover:bg-red-500/10"
                  onClick={() => closeRoom.mutate({ roomId: (activeRoom as any).id })}
                  disabled={closeRoom.isPending}
                >
                  <X className="w-3 h-3 mr-1" />
                  End Session
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* Pomodoro timer */}
                <div className="flex flex-col items-center gap-3">
                  <PomodoroTimer
                    pomodoroEndsAt={timerState?.pomodoroEndsAt}
                    currentPhase={phase as "idle" | "work" | "break"}
                    pomodoroMinutes={timerState?.pomodoroMinutes ?? (activeRoom as any).pomodoroMinutes ?? 25}
                    breakMinutes={timerState?.breakMinutes ?? 5}
                    pomodoroRound={timerState?.pomodoroRound ?? 0}
                  />

                  {/* Invite code */}
                {(activeRoom as any).inviteCode && (
                  <div className="flex flex-col items-center gap-1">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium">Invite Code</p>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText((activeRoom as any).inviteCode);
                        toast.success("Invite code copied!");
                      }}
                      className="flex items-center gap-2 bg-muted/30 border border-border/50 rounded-lg px-3 py-2 hover:bg-muted/50 transition-colors"
                    >
                      <span className="font-mono font-bold text-xl tracking-[0.25em] text-violet-400">
                        {(activeRoom as any).inviteCode}
                      </span>
                      <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>
                    <p className="text-[10px] text-muted-foreground">Share to invite friends</p>
                  </div>
                )}
                {/* Timer controls — host only */}
                  {isHost && (
                    <div className="flex gap-2">
                      {phase === "idle" && (
                        <Button
                          size="sm"
                          className="bg-violet-600 hover:bg-violet-700 text-white gap-1.5"
                          onClick={() => startPomodoro.mutate({ roomId: (activeRoom as any).id })}
                          disabled={startPomodoro.isPending}
                        >
                          <Play className="w-3.5 h-3.5" />
                          Start Timer
                        </Button>
                      )}
                      {phase === "work" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs border-amber-500/30 text-amber-400 hover:bg-amber-500/10 gap-1.5"
                          onClick={() => startBreak.mutate({ roomId: (activeRoom as any).id })}
                          disabled={startBreak.isPending}
                        >
                          <Coffee className="w-3.5 h-3.5" />
                          Start Break
                        </Button>
                      )}
                      {phase === "break" && (
                        <Button
                          size="sm"
                          className="bg-violet-600 hover:bg-violet-700 text-white gap-1.5"
                          onClick={() => startPomodoro.mutate({ roomId: (activeRoom as any).id })}
                          disabled={startPomodoro.isPending}
                        >
                          <Play className="w-3.5 h-3.5" />
                          Next Round
                        </Button>
                      )}
                    </div>
                  )}
                  {!isHost && phase === "idle" && (
                    <p className="text-sm text-muted-foreground">Waiting for host to start…</p>
                  )}
                </div>

                {/* Members */}
                <div className="flex-1">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                    {timerState?.memberCount ?? (activeRoom as any).members?.length ?? 0} members studying
                  </p>
                  <div className="space-y-2">
                    {(timerState?.members ?? (activeRoom as any).members ?? []).map((m: any) => (
                      <div key={m.id ?? m.member?.id} className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-xs font-bold text-violet-400">
                          {((m.name ?? m.user?.name ?? "?")[0]).toUpperCase()}
                        </div>
                        <span className="text-base text-foreground">{m.name ?? m.user?.name ?? "Unknown"}</span>
                        {(m.id ?? m.member?.userId) === (activeRoom as any).hostUserId && (
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Room list */}
        {rooms && rooms.length > 0 ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {rooms.map((room: any) => (
              <Card key={room.id} className="border-border/50 bg-card/50 hover:bg-card/80 transition-all">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-foreground text-base">{room.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className="text-[10px] bg-green-500/20 text-green-400 border-green-500/30">
                          <div className="w-1.5 h-1.5 rounded-full bg-green-400 mr-1 animate-pulse" />
                          Active
                        </Badge>
                        <span className="text-sm text-muted-foreground flex items-center gap-2">
                          <Timer className="w-3 h-3" />
                          {room.pomodoroMinutes}min
                        </span>
                      </div>
                    </div>
                    <span className="text-sm text-muted-foreground flex items-center gap-2">
                      <Zap className="w-3 h-3 text-amber-400" />
                      +25 XP
                    </span>
                  </div>
                  {activeRoomId === room.id ? (
                    <Button size="sm" className="w-full bg-violet-600/20 text-violet-400 border border-violet-500/30" disabled>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                      You're in this room
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="w-full bg-violet-600 hover:bg-violet-700 text-white"
                      onClick={() => joinRoom.mutate({ roomId: room.id })}
                      disabled={joinRoom.isPending}
                    >
                      <Users className="w-3.5 h-3.5 mr-1.5" />
                      Join Room
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 rounded-xl studola-card border border-dashed border-border/50">
            <div className="text-4xl mb-4"><Timer className="w-10 h-10 mx-auto text-muted-foreground" /></div>
            <h3 className="text-lg font-display font-semibold text-foreground mb-2">No active study rooms</h3>
            <p className="text-muted-foreground text-base mb-6 max-w-sm mx-auto">
              Be the first to create a study room. Invite friends to join and study together with Pomodoro timers.
            </p>
            {user && (
              <Button
                className="bg-violet-600 hover:bg-violet-700 text-white gap-2"
                onClick={() => setShowCreate(true)}
              >
                <Plus className="w-4 h-4" />
                Create the First Room
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Create room modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-sm bg-card border-border/50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-violet-400" />
              Create Study Room
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Room Name</label>
              <Input
                placeholder="e.g. Cardiology Deep Dive"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="bg-muted/30"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Pomodoro Duration</label>
              <div className="flex gap-2">
                {[15, 25, 45, 60].map((m) => (
                  <button
                    key={m}
                    onClick={() => setPomodoroMins(m)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-all ${
                      pomodoroMins === m
                        ? "bg-violet-500/20 border-violet-500/50 text-violet-400"
                        : "border-border/50 text-muted-foreground hover:border-violet-500/30"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-violet-600 hover:bg-violet-700 text-white"
                onClick={() => createRoom.mutate({ name: roomName, pomodoroMinutes: pomodoroMins })}
                disabled={!roomName.trim() || createRoom.isPending}
              >
                {createRoom.isPending ? "Creating..." : "Create Room"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

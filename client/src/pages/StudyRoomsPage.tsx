import { useState, useEffect, useRef } from "react";
import { useLocation, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Users, Plus, Timer, Zap, Play, X, Crown, CheckCircle2 } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

function PomodoroTimer({ minutes, startedAt, onComplete }: { minutes: number; startedAt: Date | null; onComplete: () => void }) {
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!startedAt) {
      setTimeLeft(minutes * 60);
      return;
    }
    const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    const remaining = Math.max(0, minutes * 60 - elapsed);
    setTimeLeft(remaining);
    if (remaining === 0 && !completedRef.current) {
      completedRef.current = true;
      onComplete();
      return;
    }
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt, minutes]);

  if (timeLeft === null) return null;

  const totalSeconds = minutes * 60;
  const pct = ((totalSeconds - timeLeft) / totalSeconds) * 100;
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const isLow = timeLeft < 60;
  const isRunning = !!startedAt && timeLeft > 0;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-32 h-32">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
          <circle
            cx="50" cy="50" r="45" fill="none"
            stroke={isLow ? "#ef4444" : isRunning ? "#14b8a6" : "#6b7280"}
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
          <span className="text-xs text-muted-foreground">{isRunning ? "focus" : "ready"}</span>
        </div>
      </div>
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

  const utils = trpc.useUtils();
  const { data: rooms, isLoading } = trpc.studyRooms.list.useQuery(undefined, { refetchInterval: 10000 });
  const { data: activeRoom } = trpc.studyRooms.get.useQuery(
    { roomId: activeRoomId! },
    { enabled: !!activeRoomId, refetchInterval: 5000 }
  );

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
      utils.studyRooms.get.invalidate({ roomId: activeRoomId! });
      toast.success("Pomodoro started! Focus time 🍅");
    },
    onError: (e) => toast.error(e.message),
  });

  const closeRoom = trpc.studyRooms.close.useMutation({
    onSuccess: () => {
      utils.studyRooms.list.invalidate();
      setActiveRoomId(null);
      toast.success("+25 XP for completing a study session! 🎉");
    },
    onError: () => toast.error("Failed to close room"),
  });

  const handlePomodoroComplete = () => {
    toast.success("🍅 Pomodoro complete! Take a 5-minute break.", { duration: 8000 });
  };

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
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Users className="w-6 h-6 text-teal-400" />
              Peer Study Rooms
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Study together with Pomodoro timers. Earn +25 XP per session.
            </p>
          </div>
          {user && (
            <Button
              className="bg-teal-600 hover:bg-teal-700 text-white gap-2"
              onClick={() => setShowCreate(true)}
            >
              <Plus className="w-4 h-4" />
              Create Room
            </Button>
          )}
        </div>

        {/* Active room panel */}
        {activeRoom && (
          <Card className="mb-8 border-teal-500/30 bg-teal-950/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  {activeRoom.name}
                  <Badge className="bg-teal-500/20 text-teal-400 border-teal-500/30 text-xs">You're in this room</Badge>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs border-red-500/30 text-red-400 hover:bg-red-500/10"
                  onClick={() => closeRoom.mutate({ roomId: activeRoom.id })}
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
                    minutes={activeRoom.pomodoroMinutes}
                    startedAt={activeRoom.startedAt}
                    onComplete={handlePomodoroComplete}
                  />
                  {!activeRoom.startedAt && (
                    <Button
                      size="sm"
                      className="bg-teal-600 hover:bg-teal-700 text-white gap-1.5"
                      onClick={() => startPomodoro.mutate({ roomId: activeRoom.id })}
                      disabled={startPomodoro.isPending}
                    >
                      <Play className="w-3.5 h-3.5" />
                      Start Timer
                    </Button>
                  )}
                </div>

                {/* Members */}
                <div className="flex-1">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                    {activeRoom.members?.length ?? 0} members studying
                  </p>
                  <div className="space-y-2">
                    {activeRoom.members?.map((m: any) => (
                      <div key={m.member?.id} className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-xs font-bold text-teal-400">
                          {(m.user?.name ?? "?")[0].toUpperCase()}
                        </div>
                        <span className="text-sm text-foreground">{m.user?.name ?? "Unknown"}</span>
                        {m.member?.userId === activeRoom.hostUserId && (
                          <Crown className="w-3.5 h-3.5 text-amber-400" />
                        )}
                        <span className="ml-auto text-xs text-muted-foreground flex items-center gap-1">
                          <Zap className="w-3 h-3 text-amber-400" />
                          {m.member?.xpAtJoin ?? 0} XP
                        </span>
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
                      <h3 className="font-semibold text-foreground text-sm">{room.name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className="text-[10px] bg-green-500/20 text-green-400 border-green-500/30">
                          <div className="w-1.5 h-1.5 rounded-full bg-green-400 mr-1 animate-pulse" />
                          Active
                        </Badge>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Timer className="w-3 h-3" />
                          {room.pomodoroMinutes}min
                        </span>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Zap className="w-3 h-3 text-amber-400" />
                      +25 XP
                    </span>
                  </div>
                  {activeRoomId === room.id ? (
                    <Button size="sm" className="w-full bg-teal-600/20 text-teal-400 border border-teal-500/30" disabled>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                      You're in this room
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="w-full bg-teal-600 hover:bg-teal-700 text-white"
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
          <div className="text-center py-16 rounded-2xl border border-dashed border-border/50">
            <div className="text-4xl mb-4">🍅</div>
            <h3 className="text-lg font-semibold text-foreground mb-2">No active study rooms</h3>
            <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto">
              Be the first to create a study room. Invite friends to join and study together with Pomodoro timers.
            </p>
            {user && (
              <Button
                className="bg-teal-600 hover:bg-teal-700 text-white gap-2"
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
              <Users className="w-5 h-5 text-teal-400" />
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
                        ? "bg-teal-500/20 border-teal-500/50 text-teal-400"
                        : "border-border/50 text-muted-foreground hover:border-teal-500/30"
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
                className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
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

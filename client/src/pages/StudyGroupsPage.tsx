import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useState, useRef, useEffect } from "react";
import { Users, Plus, MessageCircle, Trophy, ArrowLeft, Send, Crown, LogOut, Flame, Zap, Link2, Globe, Lock, Settings, Copy, Check, Pin, PinOff, Timer, TimerOff, Swords, ChevronRight, Share2, BookOpen, X, Target, Brain, Repeat, Medal, ThumbsUp, Heart } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";

type GroupView = "list" | "browse" | "chat" | "leaderboard" | "settings" | "challenge";

export default function StudyGroupsPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [view, setView] = useState<GroupView>("list");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newIsPublic, setNewIsPublic] = useState(false);
  const [newMaxMembers, setNewMaxMembers] = useState(10);
  const [messageInput, setMessageInput] = useState("");
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [settingsPublic, setSettingsPublic] = useState(false);
  const [settingsMax, setSettingsMax] = useState(10);
  const [pinInput, setPinInput] = useState("");
  const [pinEditing, setPinEditing] = useState(false);
  const [sessionDuration, setSessionDuration] = useState(25);
  const [now, setNow] = useState(Date.now());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const utils = trpc.useUtils();

  usePageTitle("Study Groups");
  // Tick every second for Pomodoro countdown
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { data: groups, isLoading: loadingGroups } = trpc.studyGroups.list.useQuery(undefined, { enabled: !!user });
  const { data: publicGroups, isLoading: loadingPublic } = trpc.studyGroups.browse.useQuery(undefined, { enabled: view === "browse" });
  const { data: detail } = trpc.studyGroups.detail.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && !!user }
  );
  const { data: messages, refetch: refetchMessages } = trpc.studyGroups.messages.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && view === "chat" && !!user, refetchInterval: 3000 }
  );
  const { data: activeSession, refetch: refetchSession } = trpc.studyGroups.activeSession.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && !!user, refetchInterval: 5000 }
  );

  // Sync settings state when detail loads
  useEffect(() => {
    if (detail) {
      setSettingsPublic(detail.isPublic ?? false);
      setSettingsMax(detail.maxMembers ?? 10);
      if (detail.pinnedMessage) setPinInput(detail.pinnedMessage);
    }
  }, [detail]);

  // Compute Pomodoro countdown
  const pomodoroSecondsLeft = (() => {
    if (!activeSession) return null;
    const elapsed = Math.floor((now - new Date(activeSession.startedAt).getTime()) / 1000);
    const total = activeSession.durationMinutes * 60;
    return Math.max(0, total - elapsed);
  })();
  const pomodoroFinished = pomodoroSecondsLeft === 0;
  const pomodoroDisplay = pomodoroSecondsLeft != null
    ? `${String(Math.floor(pomodoroSecondsLeft / 60)).padStart(2, "0")}:${String(pomodoroSecondsLeft % 60).padStart(2, "0")}`
    : null;

  const createGroup = trpc.studyGroups.create.useMutation({
    onSuccess: () => {
      utils.studyGroups.list.invalidate();
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      setNewIsPublic(false);
      setNewMaxMembers(10);
      toast.success("Group created!");
    },
  });

  const leaveGroup = trpc.studyGroups.leave.useMutation({
    onSuccess: () => {
      utils.studyGroups.list.invalidate();
      setSelectedGroupId(null);
      setView("list");
      toast.success("Left group");
    },
  });

  const sendMessage = trpc.studyGroups.sendMessage.useMutation({
    onSuccess: () => {
      setMessageInput("");
      refetchMessages();
    },
  });

  const generateInvite = trpc.studyGroups.generateInvite.useMutation({
    onSuccess: (data) => {
      const url = `${window.location.origin}/groups/join?token=${data.token}`;
      navigator.clipboard.writeText(url).then(() => {
        setCopiedInvite(true);
        toast.success("Invite link copied to clipboard!");
        setTimeout(() => setCopiedInvite(false), 3000);
      });
    },
    onError: (e) => toast.error(e.message),
  });

  const joinByToken = trpc.studyGroups.joinByToken.useMutation({
    onSuccess: (data) => {
      utils.studyGroups.list.invalidate();
      if (data.groupId != null) setSelectedGroupId(data.groupId);
      setView("chat");
      toast.success("Joined group!");
    },
    onError: (e) => toast.error(e.message),
  });

  const joinPublicGroup = trpc.studyGroups.join.useMutation({
    onSuccess: (_, vars) => {
      utils.studyGroups.list.invalidate();
      setSelectedGroupId(vars.groupId);
      setView("chat");
      toast.success("Joined group!");
    },
    onError: (e) => toast.error(e.message),
  });

  const pinAnnouncement = trpc.studyGroups.pinAnnouncement.useMutation({
    onSuccess: () => {
      utils.studyGroups.detail.invalidate({ groupId: selectedGroupId! });
      setPinEditing(false);
      setPinInput("");
      toast.success("Announcement pinned!");
    },
    onError: (e) => toast.error(e.message),
  });

  const unpinAnnouncement = trpc.studyGroups.unpinAnnouncement.useMutation({
    onSuccess: () => {
      utils.studyGroups.detail.invalidate({ groupId: selectedGroupId! });
      toast.success("Announcement unpinned");
    },
    onError: (e) => toast.error(e.message),
  });

  const startSession = trpc.studyGroups.startSession.useMutation({
    onSuccess: () => {
      refetchSession();
      toast.success(`${sessionDuration}-min study session started!`);
    },
    onError: (e) => toast.error(e.message),
  });

  const endSession = trpc.studyGroups.endSession.useMutation({
    onSuccess: () => {
      refetchSession();
      toast.success("Session ended");
    },
    onError: (e) => toast.error(e.message),
  });

  const { data: weeklyCount } = trpc.studyGroups.weeklySessionCount.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && view === "leaderboard" && !!user }
  );
  const { data: reactions, refetch: refetchReactions } = trpc.studyGroups.announcementReactions.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && !!detail?.pinnedMessage && !!user, refetchInterval: 5000 }
  );
  const { data: allTopics } = trpc.topics.listAll.useQuery(undefined, { enabled: view === "settings" });
  const [topicSearch, setTopicSearch] = useState("");
  const [challengeTopicId, setChallengeTopicId] = useState<number | null>(null);
  const [challengeHours, setChallengeHours] = useState(24);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [challengeAnswers, setChallengeAnswers] = useState<number[]>([]);
  const [challengeSubmitted, setChallengeSubmitted] = useState(false);
  const [challengeResult, setChallengeResult] = useState<{ score: number; total: number; xpEarned: number; newGroupTotal: number | null | undefined } | null>(null);
  const [challengeTab, setChallengeTab] = useState<"active" | "history">("active");

  const toggleReaction = trpc.studyGroups.toggleReaction.useMutation({
    onSuccess: () => refetchReactions(),
    onError: (e) => toast.error(e.message),
  });
  const setTopicOfWeek = trpc.studyGroups.setTopicOfWeek.useMutation({
    onSuccess: () => {
      utils.studyGroups.detail.invalidate({ groupId: selectedGroupId! });
      utils.studyGroups.list.invalidate();
      toast.success("Topic of the week updated!");
    },
    onError: (e) => toast.error(e.message),
  });

  const updateSettings = trpc.studyGroups.updateSettings.useMutation({
    onSuccess: () => {
      utils.studyGroups.detail.invalidate({ groupId: selectedGroupId! });
      utils.studyGroups.list.invalidate();
      toast.success("Settings saved");
    },
    onError: (e) => toast.error(e.message),
  });

  // Challenge queries & mutations
  const { data: activeChallenge, refetch: refetchChallenge } = trpc.studyGroups.activeChallenge.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && !!user }
  );
  const { data: challengeQuestions } = trpc.studyGroups.challengeQuestions.useQuery(
    { challengeId: activeChallenge?.id! },
    { enabled: !!activeChallenge?.id && view === "challenge" && !activeChallenge?.submitted }
  );
  const { data: challengeResults } = trpc.studyGroups.challengeResults.useQuery(
    { challengeId: activeChallenge?.id! },
    { enabled: !!activeChallenge?.id && (view === "challenge" || challengeSubmitted) }
  );
  const { data: groupXP } = trpc.studyGroups.groupXP.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && view === "leaderboard" && !!user }
  );
  const { data: challengeTopics } = trpc.topics.listAll.useQuery(undefined, { enabled: challengeOpen });
  const { data: challengeHistory } = trpc.groupChallengeHistory.list.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && view === "challenge" && challengeTab === "history" }
  );
  // Group leaderboard sub-tab
  const [lbTab, setLbTab] = useState<"xp" | "challenges">("xp");
  // New SRS study challenge form
  const [newChallengeOpen, setNewChallengeOpen] = useState(false);
  const [newChallengeTitle, setNewChallengeTitle] = useState("");
  const [newChallengeDesc, setNewChallengeDesc] = useState("");
  const [newChallengeType, setNewChallengeType] = useState<"cards" | "quizzes" | "xp">("cards");
  const [newChallengeTarget, setNewChallengeTarget] = useState(20);
  const [newChallengeHours, setNewChallengeHours] = useState(24);
  const { data: groupStudyChallenges } = trpc.studyGroups.listStudyChallenges.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && view === "leaderboard" && lbTab === "challenges" && !!user }
  );
  const createStudyChallenge = trpc.studyGroups.createStudyChallenge.useMutation({
    onSuccess: () => {
      utils.studyGroups.listStudyChallenges.invalidate({ groupId: selectedGroupId! });
      setNewChallengeOpen(false);
      setNewChallengeTitle("");
      setNewChallengeDesc("");
      toast.success("Study challenge created!");
    },
    onError: (e) => toast.error(e.message),
  });
  // Share deck to group
  const [shareDeckOpen, setShareDeckOpen] = useState(false);
  const [shareDeckSearch, setShareDeckSearch] = useState("");
  const [shareDeckShared, setShareDeckShared] = useState(false);
  const { data: allTopicsForShare } = trpc.topics.listAll.useQuery(undefined, { enabled: shareDeckOpen });
  const shareDeckToGroup = trpc.sharedDecks.shareToGroup.useMutation({
    onSuccess: () => {
      setShareDeckOpen(false);
      setShareDeckSearch("");
      setShareDeckShared(true);
      setTimeout(() => setShareDeckShared(false), 2000);
      refetchMessages();
      toast.success("Deck shared to group chat!");
    },
    onError: (e) => toast.error(e.message),
  });
  const rematchChallenge = trpc.groupChallengeHistory.rematch.useMutation({
    onSuccess: () => {
      refetchChallenge();
      setChallengeTab("active");
      toast.success("Rematch launched!");
    },
    onError: (e) => toast.error(e.message),
  });

  const createChallenge = trpc.studyGroups.createChallenge.useMutation({
    onSuccess: () => {
      setChallengeOpen(false);
      refetchChallenge();
      toast.success("Challenge launched!");
    },
    onError: (e) => toast.error(e.message),
  });
  const submitChallenge = trpc.studyGroups.submitChallenge.useMutation({
    onSuccess: (data) => {
      setChallengeSubmitted(true);
      setChallengeResult(data);
      refetchChallenge();
      toast.success(`Challenge complete! ${data.score}/${data.total} correct`);
    },
    onError: (e) => toast.error(e.message),
  });

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Handle /groups/join?token=... on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (token && user) {
      joinByToken.mutate({ token });
      // Clean up URL
      window.history.replaceState({}, "", "/groups");
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSend = () => {
    if (!messageInput.trim() || !selectedGroupId) return;
    sendMessage.mutate({ groupId: selectedGroupId, content: messageInput.trim() });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const selectedGroup = groups?.find((g) => g.id === selectedGroupId);
  const isOwner = detail?.members.some((m) => m.userId === detail.creatorId && m.role === "owner" && m.name === user?.name);
  const myGroupIds = new Set(groups?.map((g) => g.id) ?? []);

  // ── Group List / Browse ──────────────────────────────────────────────────────
  if (view === "list" || view === "browse" || !selectedGroupId) {
    return (
      <AppLayout>
        <div className="container py-8 max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 border-2 border-violet-300 dark:border-violet-700 flex items-center justify-center">
                  <Users className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Study Groups</h1>
              </div>
              <p className="text-base text-muted-foreground ml-13 pl-0.5">Study together, compete together.</p>
            </div>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl gap-2 shrink-0">
                  <Plus className="w-4 h-4" /> New Group
                </Button>
              </DialogTrigger>
              <DialogContent className="rounded-xl studola-card">
                <DialogHeader>
                  <DialogTitle>Create a Study Group</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <Input
                    placeholder="Group name (e.g. Step 2 Grind Squad)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={64}
                    className="rounded-xl studola-card"
                  />
                  <Textarea
                    placeholder="Description (optional)"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    maxLength={256}
                    rows={3}
                    className="rounded-xl studola-card resize-none"
                  />
                  <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800/30 rounded-xl studola-card">
                    <div>
                      <Label className="text-sm font-semibold">Public group</Label>
                      <p className="text-sm text-muted-foreground">Anyone can find and join</p>
                    </div>
                    <Switch checked={newIsPublic} onCheckedChange={setNewIsPublic} />
                  </div>
                  <div className="flex items-center gap-3">
                    <Label className="text-sm font-semibold whitespace-nowrap">Max members</Label>
                    <Input
                      type="number"
                      min={2}
                      max={50}
                      value={newMaxMembers}
                      onChange={(e) => setNewMaxMembers(Math.min(50, Math.max(2, Number(e.target.value))))}
                      className="rounded-xl studola-card w-24"
                    />
                  </div>
                  <Button
                    className="w-full bg-violet-600 hover:bg-violet-700 text-white rounded-xl studola-card"
                    disabled={newName.trim().length < 2 || createGroup.isPending}
                    onClick={() => createGroup.mutate({ name: newName.trim(), description: newDesc.trim() || undefined, isPublic: newIsPublic, maxMembers: newMaxMembers })}
                  >
                    {createGroup.isPending ? "Creating…" : "Create Group"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* My Groups / Browse Tabs */}
          <div className="flex bg-slate-100 dark:bg-slate-800/50 rounded-xl studola-card p-1 mb-6">
            <button
              onClick={() => setView("list")}
              className={cn("flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
                view === "list" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              My Groups
            </button>
            <button
              onClick={() => setView("browse")}
              className={cn("flex-1 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-1.5",
                view === "browse" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              <Globe className="w-3.5 h-3.5" /> Browse
            </button>
          </div>

          {/* My Groups */}
          {view === "list" && (
            loadingGroups ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => <div key={i} className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />)}
              </div>
            ) : !groups || groups.length === 0 ? (
              <div className="text-center py-16 px-6 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card">
                <Users className="w-10 h-10 text-violet-400 mx-auto mb-3" />
                <p className="text-base font-semibold text-violet-700 dark:text-violet-300 mb-1">No groups yet</p>
                <p className="text-sm text-violet-500 mb-4">Create one or browse public groups.</p>
                <div className="flex gap-2 justify-center">
                  <Button className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl gap-2" onClick={() => setCreateOpen(true)}>
                    <Plus className="w-4 h-4" /> Create
                  </Button>
                  <Button variant="outline" className="studola-card rounded-xl gap-2 bg-card" onClick={() => setView("browse")}>
                    <Globe className="w-4 h-4" /> Browse
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {groups.map((group) => (
                  <button
                    key={group.id}
                    onClick={() => { setSelectedGroupId(group.id); setView("chat"); }}
                    className="studola-card w-full text-left bg-card border border-border rounded-xl p-6 hover:border-violet-300 dark:border-violet-700 hover:shadow-sm transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
                          {group.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-base text-foreground group-hover:text-violet-700 dark:text-violet-300 transition-colors">{group.name}</p>
                            {group.isPublic ? <Globe className="w-3 h-3 text-violet-500" /> : <Lock className="w-3 h-3 text-slate-400" />}
                          </div>
                          {group.description && <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">{group.description}</p>}
                          {(group as any).topicOfWeekId && <p className="text-[10px] text-violet-600 dark:text-violet-400 font-medium mt-0.5 flex items-center gap-0.5"><BookOpen className="w-3 h-3" /> Topic of the week set</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Users className="w-3.5 h-3.5" />
                        <span>{group.memberCount}/{group.maxMembers}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}

          {/* Browse Public Groups */}
          {view === "browse" && (
            loadingPublic ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => <div key={i} className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />)}
              </div>
            ) : !publicGroups || publicGroups.length === 0 ? (
              <div className="text-center py-16 px-6 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card">
                <Globe className="w-10 h-10 text-violet-400 mx-auto mb-3" />
                <p className="text-base font-semibold text-violet-700 dark:text-violet-300 mb-1">No public groups yet</p>
                <p className="text-sm text-violet-500 mb-4">Create the first public group and let others find you!</p>
                <Button className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl gap-2" onClick={() => { setNewIsPublic(true); setCreateOpen(true); }}>
                  <Plus className="w-4 h-4" /> Create Public Group
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {publicGroups.map((group) => {
                  const alreadyMember = myGroupIds.has(group.id);
                  const isFull = group.memberCount >= group.maxMembers;
                  return (
                    <div key={group.id} className="studola-card bg-card border border-border rounded-xl p-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-400 to-violet-400 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                        {group.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-base text-foreground truncate">{group.name}</p>
                          <Globe className="w-3 h-3 text-violet-500 flex-shrink-0" />
                        </div>
                        {group.description && <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">{group.description}</p>}
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {group.memberCount}/{group.maxMembers} members{isFull ? " · Full" : ""}
                        </p>
                      </div>
                      {alreadyMember ? (
                        <Button size="sm" variant="outline" className="studola-card rounded-xl bg-card text-xs" onClick={() => { setSelectedGroupId(group.id); setView("chat"); }}>
                          Open
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          className="rounded-xl studola-card bg-violet-600 hover:bg-violet-700 text-white text-xs"
                          disabled={isFull || joinPublicGroup.isPending}
                          onClick={() => joinPublicGroup.mutate({ groupId: group.id })}
                        >
                          {isFull ? "Full" : "Join"}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      </AppLayout>
    );
  }

  // ── Group Detail (Chat / Leaderboard / Settings) ─────────────────────────────
  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto flex flex-col" style={{ height: "calc(100vh - 64px)" }}>
        {/* Group Header */}
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <button
            onClick={() => { setSelectedGroupId(null); setView("list"); }}
            className="p-2 rounded-xl studola-card hover:bg-slate-100 dark:bg-slate-800/50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
          </button>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
            {selectedGroup?.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-base text-foreground truncate">{selectedGroup?.name}</p>
              {selectedGroup?.isPublic ? <Globe className="w-3 h-3 text-violet-500" /> : <Lock className="w-3 h-3 text-slate-400" />}
            </div>
            <div className="flex items-center gap-2">
              <p className="text-sm text-muted-foreground">{detail?.members.length ?? "…"}/{selectedGroup?.maxMembers ?? "…"} members</p>
              {detail?.topicOfWeekId && (
                <p className="text-[10px] text-violet-600 dark:text-violet-400 font-medium"><BookOpen className="w-3 h-3 inline mr-1" /> {allTopics?.find((t) => t.id === detail.topicOfWeekId)?.name ?? "Topic set"}</p>
              )}
            </div>
          </div>
          {/* Invite link button (all members) */}
          <button
            onClick={() => generateInvite.mutate({ groupId: selectedGroupId! })}
            className="p-2 rounded-xl studola-card hover:bg-violet-50 dark:bg-violet-900/20 text-muted-foreground hover:text-violet-600 dark:text-violet-400 transition-colors"
            title="Copy invite link"
            disabled={generateInvite.isPending}
          >
            {copiedInvite ? <Check className="w-4 h-4 text-violet-500" /> : <Link2 className="w-4 h-4" />}
          </button>
          {/* Settings (owner only) */}
          {isOwner && (
            <button
              onClick={() => setView(view === "settings" ? "chat" : "settings")}
              className={cn("p-2 rounded-xl studola-card transition-colors", view === "settings" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400" : "hover:bg-slate-100 dark:bg-slate-800/50 text-muted-foreground hover:text-foreground")}
              title="Group settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => leaveGroup.mutate({ groupId: selectedGroupId! })}
            className="p-2 rounded-xl studola-card hover:bg-red-50 dark:bg-red-900/20 text-muted-foreground hover:text-red-500 transition-colors"
            title="Leave group"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Toggle */}
        {view !== "settings" && (
          <div className="flex bg-slate-100 dark:bg-slate-800/50 rounded-xl studola-card p-1 mb-4 flex-shrink-0">
            <button
              onClick={() => setView("chat")}
              className={cn("flex-1 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-1.5",
                view === "chat" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              <MessageCircle className="w-3.5 h-3.5" /> Chat
            </button>
            <button
              onClick={() => setView("leaderboard")}
              className={cn("flex-1 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-1.5",
                view === "leaderboard" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              <Trophy className="w-3.5 h-3.5" /> Leaderboard
            </button>
            <button
              onClick={() => { setView("challenge"); setChallengeSubmitted(false); setChallengeResult(null); setChallengeAnswers([]); }}
              className={cn("flex-1 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-1.5",
                view === "challenge" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              <Swords className="w-3.5 h-3.5" /> Challenge
              {activeChallenge && !activeChallenge.submitted && (
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" />
              )}
            </button>
          </div>
        )}

        {/* Pomodoro Timer Banner */}
        {view === "chat" && pomodoroDisplay && (
          <div className={cn(
            "flex items-center gap-3 px-4 py-2.5 rounded-xl studola-card mb-3 flex-shrink-0 border",
            pomodoroFinished
              ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700 text-green-700 dark:text-green-400"
              : "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700 text-violet-700 dark:text-violet-300"
          )}>
            <Timer className="w-4 h-4 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold">
                {pomodoroFinished ? <><Timer className="w-4 h-4 inline mr-1.5" /> Session complete!</> : `Study session · ${activeSession?.durationMinutes}min`}
              </p>
              {!pomodoroFinished && (
                <p className="text-xl font-mono font-bold tracking-widest">{pomodoroDisplay}</p>
              )}
            </div>
            {isOwner && (
              <button
                onClick={() => endSession.mutate({ groupId: selectedGroupId! })}
                className="text-xs font-semibold underline opacity-70 hover:opacity-100"
                disabled={endSession.isPending}
              >
                End
              </button>
            )}
          </div>
        )}

        {/* Pinned Announcement Banner */}
        {view === "chat" && detail?.pinnedMessage && (
          <div className="px-4 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card mb-3 flex-shrink-0">
            <div className="flex items-start gap-2.5">
              <Pin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800 dark:text-amber-300 flex-1 leading-relaxed">{detail.pinnedMessage}</p>
              {isOwner && (
                <button
                  onClick={() => unpinAnnouncement.mutate({ groupId: selectedGroupId! })}
                  className="text-amber-400 hover:text-amber-600 dark:text-amber-400 flex-shrink-0"
                  title="Unpin"
                >
                  <PinOff className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {/* Emoji reactions */}
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {["👍", "🔥", "💯", "🧠", "❤️"].map((emoji) => {
                const r = reactions?.find((x) => x.emoji === emoji);
                const count = r?.count ?? 0;
                return (
                  <button
                    key={emoji}
                    onClick={() => toggleReaction.mutate({ groupId: selectedGroupId!, emoji })}
                    className={cn(
                      "flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-all",
                      count > 0 ? "bg-amber-100 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300" : "bg-card border-amber-200 dark:border-amber-700 text-amber-500 hover:bg-amber-50 dark:bg-amber-900/20"
                    )}
                  >
                    {emoji === '🧠' ? <Brain className="w-4 h-4" /> : <span>{emoji}</span>}
                    {count > 0 && <span className="font-semibold">{count}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Chat View */}
        {view === "chat" && (
          <>
            <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1">
              {!messages || messages.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-base">
                  <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No messages yet. Say hi!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.name === user?.name;
                  // Detect deck share messages
                  const isDeckShare = msg.content.startsWith("DECK_SHARE::");
                  if (isDeckShare) {
                    const [, token, title, cardCountStr] = msg.content.split("::");
                    const cardCount = parseInt(cardCountStr ?? "0");
                    return (
                      <div key={msg.id} className="flex justify-center">
                        <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card p-5 max-w-[85%] w-full">
                          <div className="flex items-center gap-2 mb-2">
                            <div className="w-8 h-8 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                              <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-violet-700 dark:text-violet-300 truncate">{title}</p>
                              <p className="text-[10px] text-violet-500">{cardCount} cards · shared by {msg.username ? `@${msg.username}` : msg.name}</p>
                            </div>
                          </div>
                          <a
                            href={`/deck/${token}`}
                            className="block w-full text-center text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl py-1.5 transition-colors"
                          >
                            View &amp; Import Deck
                          </a>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div key={msg.id} className={cn("flex gap-2", isMe && "flex-row-reverse")}>
                      <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0",
                        isMe ? "bg-violet-500" : "bg-violet-500")}>
                        {(msg.name ?? "?").charAt(0).toUpperCase()}
                      </div>
                      <div className={cn("max-w-[75%]", isMe && "items-end flex flex-col")}>
                        <p className={cn("text-[10px] text-muted-foreground mb-0.5", isMe && "text-right")}>
                          {msg.username ? `@${msg.username}` : msg.name}
                        </p>
                        <div className={cn("px-3 py-2 rounded-xl studola-card text-sm",
                          isMe ? "bg-violet-500 text-white rounded-tr-sm" : "bg-slate-100 dark:bg-slate-800/50 text-foreground rounded-tl-sm")}>
                          {msg.content}
                        </div>
                        <p className={cn("text-[10px] text-muted-foreground mt-0.5", isMe && "text-right")}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>
            {/* Share Deck topic picker */}
            {shareDeckOpen && (
              <div className="mb-2 p-5 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card flex-shrink-0">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-violet-700 dark:text-violet-300">Share a Flashcard Deck</p>
                  <button onClick={() => { setShareDeckOpen(false); setShareDeckSearch(""); }} className="text-violet-400 hover:text-violet-600 dark:text-violet-400">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Search topics…"
                  value={shareDeckSearch}
                  onChange={(e) => setShareDeckSearch(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-violet-200 dark:border-violet-700 bg-card text-xs focus:outline-none focus:ring-1 focus:ring-violet-400 mb-2"
                />
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {(allTopicsForShare ?? []).filter((t) => t.name.toLowerCase().includes(shareDeckSearch.toLowerCase())).slice(0, 8).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => shareDeckToGroup.mutate({ groupId: selectedGroupId!, topicId: t.id })}
                      disabled={shareDeckToGroup.isPending}
                      className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-violet-100 dark:bg-violet-900/30 text-sm text-foreground transition-colors disabled:opacity-50"
                    >
                      {t.name}
                    </button>
                  ))}
                  {(allTopicsForShare ?? []).filter((t) => t.name.toLowerCase().includes(shareDeckSearch.toLowerCase())).length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-2">No topics found</p>
                  )}
                </div>
              </div>
            )}
            <div className="flex gap-2 flex-shrink-0">
              <button
                onClick={() => setShareDeckOpen((o) => !o)}
                className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-colors flex-shrink-0",
                  shareDeckOpen ? "bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400" : "bg-slate-100 dark:bg-slate-800/50 hover:bg-violet-50 dark:bg-violet-900/20 text-muted-foreground hover:text-violet-600 dark:text-violet-400")}
                title="Share a flashcard deck"
              >
                {shareDeckShared ? <Check className="w-4 h-4 text-violet-500" /> : <Share2 className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message…"
                className="studola-card flex-1 px-4 py-2.5 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                maxLength={1000}
              />
              <button
                onClick={handleSend}
                disabled={!messageInput.trim() || sendMessage.isPending}
                className="w-10 h-10 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white flex items-center justify-center transition-colors flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </>
        )}

        {/* Leaderboard View */}
        {view === "leaderboard" && (
          <div className="flex-1 overflow-y-auto space-y-2">
            {/* Leaderboard sub-tabs */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/50 rounded-xl studola-card p-1 mb-2">
              <button onClick={() => setLbTab("xp")} className={cn("flex-1 text-xs font-semibold py-1.5 rounded-lg transition-all", lbTab === "xp" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}>XP Rankings</button>
              <button onClick={() => setLbTab("challenges")} className={cn("flex-1 text-xs font-semibold py-1.5 rounded-lg transition-all", lbTab === "challenges" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}>Study Challenges</button>
            </div>
            {/* Study Challenges tab */}
            {lbTab === "challenges" && (
              <div className="space-y-3 pb-4">
                {isOwner && (
                  <Button size="sm" className="w-full rounded-xl text-xs gap-1.5" onClick={() => setNewChallengeOpen(true)}>
                    <Plus className="w-3.5 h-3.5" /> New Challenge
                  </Button>
                )}
                {newChallengeOpen && (
                  <div className="studola-card bg-card border border-border rounded-xl p-6 space-y-3">
                    <p className="text-base font-bold">Create Study Challenge</p>
                    <Input placeholder="Title (e.g. 20 Cards Today!)" value={newChallengeTitle} onChange={e => setNewChallengeTitle(e.target.value)} className="rounded-xl text-xs" />
                    <Input placeholder="Description (optional)" value={newChallengeDesc} onChange={e => setNewChallengeDesc(e.target.value)} className="rounded-xl text-xs" />
                    <div className="flex gap-2">
                      {(["cards", "quizzes", "xp"] as const).map(t => (
                        <button key={t} onClick={() => setNewChallengeType(t)} className={cn("flex-1 text-xs py-1.5 rounded-lg border font-semibold transition-all", newChallengeType === t ? "bg-violet-600 text-white border-violet-600" : "border-border text-muted-foreground hover:border-violet-400")}>{t}</button>
                      ))}
                    </div>
                    <div className="flex gap-2 items-center">
                      <span className="text-sm text-muted-foreground">Target:</span>
                      <Input type="number" min={1} max={1000} value={newChallengeTarget} onChange={e => setNewChallengeTarget(Number(e.target.value))} className="rounded-xl text-xs w-20" />
                      <span className="text-sm text-muted-foreground">Deadline (hrs):</span>
                      <Input type="number" min={1} max={168} value={newChallengeHours} onChange={e => setNewChallengeHours(Number(e.target.value))} className="rounded-xl text-xs w-20" />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1 rounded-xl text-xs" onClick={() => setNewChallengeOpen(false)}>Cancel</Button>
                      <Button size="sm" className="flex-1 rounded-xl text-xs" disabled={!newChallengeTitle.trim() || createStudyChallenge.isPending} onClick={() => createStudyChallenge.mutate({ groupId: selectedGroupId!, title: newChallengeTitle, description: newChallengeDesc || undefined, targetType: newChallengeType, targetCount: newChallengeTarget, deadlineHours: newChallengeHours })}>Create</Button>
                    </div>
                  </div>
                )}
                {(!groupStudyChallenges || groupStudyChallenges.length === 0) ? (
                  <div className="flex flex-col items-center justify-center py-10 gap-2">
                    <Trophy className="w-8 h-8 text-muted-foreground" />
                    <p className="text-base text-muted-foreground">No study challenges yet</p>
                    {isOwner && <p className="text-sm text-muted-foreground">Create one above to motivate the group!</p>}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {groupStudyChallenges.map((ch) => (
                      <ChallengeQuestCard key={ch.id} ch={ch} groupId={selectedGroupId!} />
                    ))}
                  </div>
                )}
              </div>
            )}
            {lbTab === "xp" && (
              <div className="space-y-2">
            {/* Group XP Pool */}
            {groupXP && (
              <div className="px-4 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card mb-1">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">Group XP Pool</p>
                  </div>
                  <p className="text-sm font-bold text-amber-700 dark:text-amber-400">{groupXP.totalXp.toLocaleString()} XP</p>
                </div>
                <div className="w-full h-2 bg-amber-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, groupXP.current)}%` }}
                  />
                </div>
                <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                  {groupXP.next ? `${groupXP.totalXp.toLocaleString()} / ${groupXP.next.toLocaleString()} XP to next milestone` : "All milestones reached!"}
                </p>
                {groupXP.reached.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {groupXP.reached.map((m) => (
                      <span key={m} className="text-[10px] bg-amber-200 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-full font-semibold flex items-center gap-0.5"><Medal className="w-3 h-3" /> {m.toLocaleString()} XP</span>
                    ))}
                  </div>
                )}
              </div>
            )}
            {/* Weekly session stat */}
            {weeklyCount !== undefined && (
              <div className="flex items-center gap-2 px-4 py-2.5 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card mb-1">
                <Timer className="w-4 h-4 text-violet-500 flex-shrink-0" />
                <p className="text-sm text-violet-700 dark:text-violet-300">
                  <span className="font-bold">{weeklyCount.count}</span> study session{weeklyCount.count === 1 ? "" : "s"} this week
                </p>
              </div>
            )}
            {!detail?.members || detail.members.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-base">No members yet.</div>
            ) : (
              detail.members.map((member, idx) => (
                <div key={member.userId}
                  className={cn("flex items-center gap-3 p-4 rounded-xl studola-card border transition-all",
                    idx === 0 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700" : idx === 1 ? "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700" : idx === 2 ? "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-700" : "bg-card border-border"
                  )}>
                  <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold",
                    idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-slate-400 text-white" : idx === 2 ? "bg-orange-400 text-white" : "bg-slate-100 dark:bg-slate-800/50 text-muted-foreground")}>
                    {idx + 1}
                  </div>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                    {(member.name ?? "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-base font-semibold text-foreground truncate">{member.name ?? "Unknown"}</p>
                      {member.role === "owner" && <Crown className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                    </div>
                    {member.username && <p className="text-sm text-muted-foreground">@{member.username}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-0.5">
                    <div className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                      <Zap className="w-3 h-3" />{member.xp.toLocaleString()} XP
                    </div>
                    {member.streakDays > 0 && (
                      <div className="flex items-center gap-0.5 text-[10px] text-orange-500">
                        <Flame className="w-2.5 h-2.5" />{member.streakDays}d
                      </div>
                    )}
                  </div>
                </div>
               ))
            )}
              </div>
            )}
          </div>
        )}
        {/* Challenge View */}
        {view === "challenge" && (
          <>
          {/* Challenge sub-tabs */}
          <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/50 rounded-xl studola-card p-1 mb-3">
            <button onClick={() => setChallengeTab("active")} className={cn("flex-1 text-xs font-semibold py-1.5 rounded-lg transition-all", challengeTab === "active" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}>Active</button>
            <button onClick={() => setChallengeTab("history")} className={cn("flex-1 text-xs font-semibold py-1.5 rounded-lg transition-all", challengeTab === "history" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground")}>History</button>
          </div>

          {/* History tab */}
          {challengeTab === "history" && (
            <div className="flex-1 overflow-y-auto space-y-3 pb-4">
              {(!challengeHistory || challengeHistory.length === 0) ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <Swords className="w-8 h-8 text-muted-foreground" />
                  <p className="text-base text-muted-foreground">No past challenges yet</p>
                </div>
              ) : challengeHistory.map((ch) => (
                <div key={ch.id} className="studola-card bg-card border border-border rounded-xl p-6 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-base font-bold text-foreground">{ch.topicName}</p>
                      <p className="text-sm text-muted-foreground">{new Date(ch.createdAt).toLocaleDateString()} · {ch.participantCount} participant{ch.participantCount !== 1 ? "s" : ""}</p>
                    </div>
                    {ch.topScorer && (
                      <div className="text-right">
                        <p className="text-sm text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-0.5"><Trophy className="w-3 h-3" /> {ch.topScorer.name}</p>
                        <p className="text-sm text-muted-foreground">{ch.topScorer.score} pts</p>
                      </div>
                    )}
                  </div>
                  {isOwner && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full rounded-xl text-xs gap-1.5 border-rose-200 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:bg-rose-900/20"
                      disabled={rematchChallenge.isPending}
                      onClick={() => rematchChallenge.mutate({ challengeId: ch.id, deadlineHours: 24 })}
                    >
                      <Swords className="w-3.5 h-3.5" /> Rematch
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {challengeTab === "active" && (
          <div className="flex-1 overflow-y-auto space-y-4 pb-4">
            {/* No active challenge */}
            {!activeChallenge && (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-rose-400 to-orange-500 flex items-center justify-center">
                  <Swords className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-foreground">No active challenge</p>
                  <p className="text-sm text-muted-foreground mt-1">Challenges are 10-question quizzes all members race to complete.</p>
                </div>
                {isOwner && (
                  <Dialog open={challengeOpen} onOpenChange={setChallengeOpen}>
                    <DialogTrigger asChild>
                      <Button className="bg-gradient-to-r from-rose-500 to-orange-500 text-white rounded-xl gap-2">
                        <Swords className="w-4 h-4" /> Launch Challenge
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="rounded-xl studola-card max-w-sm">
                      <DialogHeader><DialogTitle>Launch Group Challenge</DialogTitle></DialogHeader>
                      <div className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                          <Label className="text-sm font-semibold">Topic</Label>
                          <select
                            className="w-full px-3 py-2 rounded-xl studola-card border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
                            value={challengeTopicId ?? ""}
                            onChange={(e) => setChallengeTopicId(Number(e.target.value) || null)}
                          >
                            <option value="">Pick a topic…</option>
                            {(challengeTopics ?? []).map((t) => (
                              <option key={t.id} value={t.id}>{t.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm font-semibold">Deadline (hours from now)</Label>
                          <Input
                            type="number" min={1} max={168}
                            value={challengeHours}
                            onChange={(e) => setChallengeHours(Math.min(168, Math.max(1, Number(e.target.value))))}
                            className="rounded-xl studola-card"
                          />
                        </div>
                        <Button
                          className="w-full bg-gradient-to-r from-rose-500 to-orange-500 text-white rounded-xl studola-card"
                          disabled={!challengeTopicId || createChallenge.isPending}
                          onClick={() => createChallenge.mutate({ groupId: selectedGroupId!, topicId: challengeTopicId!, deadlineHours: challengeHours })}
                        >
                          {createChallenge.isPending ? "Launching…" : "Launch!"}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            )}

            {/* Active challenge — quiz */}
            {activeChallenge && !challengeSubmitted && !activeChallenge.submitted && challengeQuestions && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wide">Active Challenge</p>
                    <p className="text-base font-bold text-foreground">Topic #{activeChallenge.topicId}</p>
                  </div>
                  <p className="text-sm text-muted-foreground">Deadline: {new Date(activeChallenge.deadline).toLocaleDateString()}</p>
                </div>
                {challengeQuestions.map((q, qi) => {
                  const opts = [q.optionA, q.optionB, q.optionC, q.optionD];
                  return (
                    <div key={q.id} className="studola-card bg-card border border-border rounded-xl p-6 space-y-3">
                      <p className="text-base font-semibold text-foreground">{qi + 1}. {q.question}</p>
                      <div className="space-y-2">
                        {opts.map((opt, oi) => (
                          <button
                            key={oi}
                            onClick={() => {
                              const updated = [...challengeAnswers];
                              updated[qi] = oi;
                              setChallengeAnswers(updated);
                            }}
                            className={cn(
                              "w-full text-left px-4 py-2.5 rounded-xl studola-card border text-sm transition-all",
                              challengeAnswers[qi] === oi
                                ? "bg-rose-50 dark:bg-rose-900/20 border-rose-400 text-rose-700 dark:text-rose-300 font-semibold"
                                : "bg-card border-border hover:bg-slate-50 dark:bg-slate-800/30"
                            )}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <Button
                  className="w-full bg-gradient-to-r from-rose-500 to-orange-500 text-white rounded-xl studola-card"
                  disabled={challengeAnswers.length < challengeQuestions.length || challengeAnswers.some((a) => a === undefined) || submitChallenge.isPending}
                  onClick={() => submitChallenge.mutate({ challengeId: activeChallenge.id, answers: challengeAnswers })}
                >
                  {submitChallenge.isPending ? "Submitting…" : "Submit Answers"}
                </Button>
              </div>
            )}

            {/* Challenge results */}
            {(challengeSubmitted || activeChallenge?.submitted) && (
              <div className="space-y-4">
                {challengeResult && (
                  <div className="bg-gradient-to-br from-rose-50 to-orange-50 border border-rose-200 rounded-xl studola-card p-5 text-center">
                    <p className="text-3xl font-black text-rose-600 dark:text-rose-400">{challengeResult.score}/{challengeResult.total}</p>
                    <p className="text-base text-rose-700 dark:text-rose-300 mt-1">+{challengeResult.xpEarned} XP earned</p>
                    {challengeResult.newGroupTotal != null && (
                      <p className="text-sm text-orange-600 dark:text-orange-400 mt-1">Group XP pool: {challengeResult.newGroupTotal.toLocaleString()} XP</p>
                    )}
                  </div>
                )}
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Leaderboard</p>
                {(challengeResults ?? []).map((r, idx) => (
                  <div key={r.userId} className={cn(
                    "flex items-center gap-3 p-4 rounded-xl studola-card border",
                    idx === 0 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700" : "bg-card border-border"
                  )}>
                    <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold",
                      idx === 0 ? "bg-amber-400 text-white" : "bg-slate-100 dark:bg-slate-800/50 text-muted-foreground")}>{idx + 1}</div>
                    <p className="flex-1 text-base font-semibold text-foreground truncate">{r.name}</p>
                    <p className="text-base font-bold text-rose-600 dark:text-rose-400">{r.score} pts</p>
                  </div>
                ))}
              </div>
            )}

            {/* Active but not yet answered */}
            {activeChallenge && !challengeSubmitted && !activeChallenge.submitted && !challengeQuestions && (
              <div className="flex items-center justify-center py-12">
                <p className="text-base text-muted-foreground">Loading challenge…</p>
              </div>
            )}
          </div>
          )}
          </>)
        }

        {/* Settings View (owner only) */}
        {view === "settings" && isOwner && (
          <div className="flex-1 overflow-y-auto space-y-5 pb-4">
            <div className="studola-card bg-card border border-border rounded-xl p-5 space-y-4">
              <h3 className="font-display font-semibold text-base tracking-tight text-foreground">Group Settings</h3>

              {/* Invite link */}
              <div className="p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card">
                <p className="text-sm font-semibold text-violet-700 dark:text-violet-300 mb-1">Invite Link</p>
                <p className="text-sm text-violet-600 dark:text-violet-400 mb-3">Share this link to invite anyone directly to the group.</p>
                <Button
                  size="sm"
                  className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl studola-card gap-2 text-xs"
                  onClick={() => generateInvite.mutate({ groupId: selectedGroupId! })}
                  disabled={generateInvite.isPending}
                >
                  {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedInvite ? "Copied!" : "Copy Invite Link"}
                </Button>
              </div>

              {/* Pinned Announcement */}
              <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card space-y-2">
                <div className="flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5 text-amber-500" />
                  <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">Pinned Announcement</p>
                </div>
                {!pinEditing && detail?.pinnedMessage ? (
                  <div className="space-y-2">
                    <p className="text-sm text-amber-800 dark:text-amber-300 leading-relaxed">{detail.pinnedMessage}</p>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="studola-card text-xs rounded-xl bg-card" onClick={() => setPinEditing(true)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" className="studola-card text-xs rounded-xl bg-card text-red-500 border-red-200 dark:border-red-700" onClick={() => unpinAnnouncement.mutate({ groupId: selectedGroupId! })} disabled={unpinAnnouncement.isPending}>
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <textarea
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Write an announcement for the group…"
                      maxLength={500}
                      rows={3}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-amber-300 dark:border-amber-700 bg-card resize-none focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs gap-1.5"
                        disabled={!pinInput.trim() || pinAnnouncement.isPending}
                        onClick={() => pinAnnouncement.mutate({ groupId: selectedGroupId!, message: pinInput.trim() })}
                      >
                        <Pin className="w-3 h-3" /> Pin
                      </Button>
                      {pinEditing && (
                        <Button size="sm" variant="outline" className="studola-card text-xs rounded-xl bg-card" onClick={() => setPinEditing(false)}>Cancel</Button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Pomodoro Session */}
              <div className="p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card space-y-2">
                <div className="flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-violet-500" />
                  <p className="text-sm font-semibold text-violet-700 dark:text-violet-300">Study Session Timer</p>
                </div>
                {activeSession && pomodoroSecondsLeft !== null && pomodoroSecondsLeft > 0 ? (
                  <div className="space-y-2">
                    <p className="text-2xl font-mono font-bold text-violet-700 dark:text-violet-300 tracking-widest">{pomodoroDisplay}</p>
                    <p className="text-sm text-violet-600 dark:text-violet-400">{activeSession.durationMinutes}-min session in progress</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="studola-card text-xs rounded-xl bg-card text-red-500 border-red-200 dark:border-red-700 gap-1.5"
                      onClick={() => endSession.mutate({ groupId: selectedGroupId! })}
                      disabled={endSession.isPending}
                    >
                      <TimerOff className="w-3 h-3" /> End Session
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Label className="text-xs font-semibold text-violet-700 dark:text-violet-300 whitespace-nowrap">Duration (min)</Label>
                      <Input
                        type="number"
                        min={5}
                        max={60}
                        value={sessionDuration}
                        onChange={(e) => setSessionDuration(Math.min(60, Math.max(5, Number(e.target.value))))}
                        className="rounded-xl w-20 text-xs h-8"
                      />
                    </div>
                    <Button
                      size="sm"
                      className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs gap-1.5"
                      onClick={() => startSession.mutate({ groupId: selectedGroupId!, durationMinutes: sessionDuration })}
                      disabled={startSession.isPending}
                    >
                      <Timer className="w-3 h-3" /> Start Session
                    </Button>
                  </div>
                )}
              </div>

              {/* Topic of the Week (optional) */}
              <div className="p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card space-y-2">
                <div className="flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <p className="text-sm font-semibold text-violet-700 dark:text-violet-300">Topic of the Week <span className="font-normal text-violet-500">(optional)</span></p>
                </div>
                {detail?.topicOfWeekId ? (
                  <div className="space-y-1.5">
                    <p className="text-sm text-violet-800 dark:text-violet-300">
                      Current: <span className="font-semibold">{allTopics?.find((t) => t.id === detail.topicOfWeekId)?.name ?? `Topic #${detail.topicOfWeekId}`}</span>
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="studola-card text-xs rounded-xl bg-card text-red-500 border-red-200 dark:border-red-700"
                        onClick={() => setTopicOfWeek.mutate({ groupId: selectedGroupId!, topicId: null })}
                        disabled={setTopicOfWeek.isPending}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-violet-600 dark:text-violet-400">No topic set. Pick one to nudge your group to study together.</p>
                )}
                <Input
                  placeholder="Search topics…"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  className="rounded-xl text-xs h-8"
                />
                {topicSearch.trim().length > 1 && (
                  <div className="studola-card max-h-36 overflow-y-auto space-y-1 border border-violet-200 dark:border-violet-700 rounded-xl bg-card p-1">
                    {(allTopics ?? []).filter((t) => t.name.toLowerCase().includes(topicSearch.toLowerCase())).slice(0, 8).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => { setTopicOfWeek.mutate({ groupId: selectedGroupId!, topicId: t.id }); setTopicSearch(""); }}
                        className="w-full text-left px-3 py-1.5 text-xs rounded-lg hover:bg-violet-50 dark:bg-violet-900/20 transition-colors"
                      >
                        {t.name}
                      </button>
                    ))}
                    {(allTopics ?? []).filter((t) => t.name.toLowerCase().includes(topicSearch.toLowerCase())).length === 0 && (
                      <p className="text-sm text-muted-foreground px-3 py-2">No topics found</p>
                    )}
                  </div>
                )}
              </div>

              {/* Public toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-semibold">Public group</Label>
                  <p className="text-sm text-muted-foreground">Visible in Browse tab for anyone to join</p>
                </div>
                <Switch checked={settingsPublic} onCheckedChange={setSettingsPublic} />
              </div>

              {/* Max members */}
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <Label className="text-sm font-semibold">Max members</Label>
                  <p className="text-sm text-muted-foreground">2–50 members allowed</p>
                </div>
                <Input
                  type="number"
                  min={2}
                  max={50}
                  value={settingsMax}
                  onChange={(e) => setSettingsMax(Math.min(50, Math.max(2, Number(e.target.value))))}
                  className="rounded-xl studola-card w-24"
                />
              </div>

              <Button
                className="w-full bg-violet-600 hover:bg-violet-700 text-white rounded-xl studola-card"
                disabled={updateSettings.isPending}
                onClick={() => updateSettings.mutate({ groupId: selectedGroupId!, isPublic: settingsPublic, maxMembers: settingsMax })}
              >
                {updateSettings.isPending ? "Saving…" : "Save Settings"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

// ── ChallengeQuestCard ────────────────────────────────────────────────────────
// Renders a single group study challenge with real progress tracking.

interface GroupStudyChallengeRow {
  id: number;
  groupId: number;
  createdBy: number;
  title: string;
  description: string | null;
  targetType: "cards" | "quizzes" | "xp";
  targetCount: number;
  deadline: Date | string;
  createdAt: Date | string;
}

function ChallengeQuestCard({ ch, groupId }: { ch: GroupStudyChallengeRow; groupId: number }) {
  const { data: progressRows } = trpc.studyGroups.challengeProgress.useQuery(
    { challengeId: ch.id },
    { enabled: !!ch.id, refetchInterval: 15000 }
  );

  const deadline = new Date(ch.deadline);
  const expired = deadline < new Date();
  const totalProgress = (progressRows ?? []).reduce((sum: number, r: { progress: number }) => sum + r.progress, 0);
  const pct = Math.min(100, Math.round((totalProgress / ch.targetCount) * 100));
  const completed = pct >= 100;

  return (
    <div className={cn(
      "bg-card border-2 rounded-xl studola-card p-6 space-y-3",
      completed ? "border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-900/20" :
      expired ? "border-slate-200 dark:border-slate-700 opacity-60" :
      "border-violet-200 dark:border-violet-700"
    )}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <Target className={cn("w-4 h-4 mt-0.5 shrink-0", completed ? "text-green-500" : expired ? "text-slate-400" : "text-violet-500")} />
          <div>
            <p className="text-base font-bold text-foreground">{ch.title}</p>
            {ch.description && <p className="text-sm text-muted-foreground">{ch.description}</p>}
          </div>
        </div>
        <span className={cn(
          "text-[10px] px-2 py-0.5 rounded-full font-semibold flex-shrink-0",
          completed ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" :
          expired ? "bg-slate-100 dark:bg-slate-800/50 text-slate-500" :
          "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300"
        )}>
          {completed ? "Done ✓" : expired ? "Ended" : "Active"}
        </span>
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Group progress</span>
          <span className={cn("font-bold", completed ? "text-green-600 dark:text-green-400" : "text-violet-600 dark:text-violet-400")}>
            {totalProgress.toLocaleString()} / {ch.targetCount.toLocaleString()} {ch.targetType}
          </span>
        </div>
        <Progress
          value={pct}
          className={cn("h-2", completed ? "[&>div]:bg-green-500" : "[&>div]:bg-violet-500")}
        />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{expired ? `Ended ${deadline.toLocaleDateString()}` : `Due ${deadline.toLocaleDateString()}`}</span>
        {(progressRows ?? []).length > 0 && (
          <span>{(progressRows ?? []).length} contributor{(progressRows ?? []).length !== 1 ? "s" : ""}</span>
        )}
      </div>

      {/* Top contributors */}
      {(progressRows ?? []).length > 0 && (
        <div className="flex items-center gap-1 flex-wrap">
          {(progressRows as Array<{ userId: number; name: string | null; progress: number }>).slice(0, 5).map((r) => (
            <div key={r.userId} className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/50 rounded-full px-2 py-0.5 text-xs">
              <span className="font-medium text-foreground">{r.name ?? "User"}</span>
              <span className="text-muted-foreground">{r.progress}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

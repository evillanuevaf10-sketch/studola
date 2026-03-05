import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useState, useRef, useEffect } from "react";
import { Users, Plus, MessageCircle, Trophy, ArrowLeft, Send, Crown, LogOut, Flame, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

type GroupView = "list" | "chat" | "leaderboard";

export default function StudyGroupsPage() {
  const { user } = useAuth();
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [view, setView] = useState<GroupView>("list");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const utils = trpc.useUtils();

  const { data: groups, isLoading: loadingGroups } = trpc.studyGroups.list.useQuery(undefined, { enabled: !!user });
  const { data: detail } = trpc.studyGroups.detail.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && !!user }
  );
  const { data: messages, refetch: refetchMessages } = trpc.studyGroups.messages.useQuery(
    { groupId: selectedGroupId! },
    { enabled: !!selectedGroupId && view === "chat" && !!user, refetchInterval: 3000 }
  );

  const createGroup = trpc.studyGroups.create.useMutation({
    onSuccess: () => {
      utils.studyGroups.list.invalidate();
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      toast.success("Group created! Invite friends from their public profiles.");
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

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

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

  // ── Group List ──────────────────────────────────────────────────────────────
  if (view === "list" || !selectedGroupId) {
    return (
      <AppLayout>
        <div className="container py-8 max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-full bg-violet-100 border-2 border-violet-300 flex items-center justify-center">
                  <Users className="w-5 h-5 text-violet-600" />
                </div>
                <h1 className="text-2xl font-display font-800 text-foreground">Study Groups</h1>
              </div>
              <p className="text-sm text-muted-foreground ml-13 pl-0.5">Study together, compete together.</p>
            </div>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl gap-2">
                  <Plus className="w-4 h-4" /> New Group
                </Button>
              </DialogTrigger>
              <DialogContent className="rounded-2xl">
                <DialogHeader>
                  <DialogTitle>Create a Study Group</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <Input
                    placeholder="Group name (e.g. Step 2 Grind Squad)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={64}
                    className="rounded-xl"
                  />
                  <Textarea
                    placeholder="Description (optional)"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    maxLength={256}
                    rows={3}
                    className="rounded-xl resize-none"
                  />
                  <Button
                    className="w-full bg-violet-600 hover:bg-violet-700 text-white rounded-xl"
                    disabled={newName.trim().length < 2 || createGroup.isPending}
                    onClick={() => createGroup.mutate({ name: newName.trim(), description: newDesc.trim() || undefined })}
                  >
                    {createGroup.isPending ? "Creating…" : "Create Group"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Group Cards */}
          {loadingGroups ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => <div key={i} className="h-20 rounded-2xl bg-slate-100 animate-pulse" />)}
            </div>
          ) : !groups || groups.length === 0 ? (
            <div className="text-center py-16 px-6 bg-violet-50 border border-violet-200 rounded-2xl">
              <Users className="w-10 h-10 text-violet-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-violet-700 mb-1">No groups yet</p>
              <p className="text-xs text-violet-500 mb-4">Create one and invite your study buddies.</p>
              <Button
                className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl gap-2"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="w-4 h-4" /> Create your first group
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => (
                <button
                  key={group.id}
                  onClick={() => { setSelectedGroupId(group.id); setView("chat"); }}
                  className="w-full text-left bg-white border border-border rounded-2xl p-4 hover:border-violet-300 hover:shadow-sm transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
                        {group.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-foreground group-hover:text-violet-700 transition-colors">{group.name}</p>
                        {group.description && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{group.description}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Users className="w-3.5 h-3.5" />
                      <span>{group.memberCount}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </AppLayout>
    );
  }

  // ── Group Detail (Chat / Leaderboard) ───────────────────────────────────────
  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto flex flex-col" style={{ height: "calc(100vh - 64px)" }}>
        {/* Group Header */}
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <button
            onClick={() => { setSelectedGroupId(null); setView("list"); }}
            className="p-2 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
          </button>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
            {selectedGroup?.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">{selectedGroup?.name}</p>
            <p className="text-xs text-muted-foreground">{detail?.members.length ?? "…"} members</p>
          </div>
          <button
            onClick={() => leaveGroup.mutate({ groupId: selectedGroupId! })}
            className="p-2 rounded-xl hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
            title="Leave group"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Toggle */}
        <div className="flex bg-slate-100 rounded-xl p-1 mb-4 flex-shrink-0">
          <button
            onClick={() => setView("chat")}
            className={cn("flex-1 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-1.5",
              view === "chat" ? "bg-white shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            <MessageCircle className="w-3.5 h-3.5" /> Chat
          </button>
          <button
            onClick={() => setView("leaderboard")}
            className={cn("flex-1 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-1.5",
              view === "leaderboard" ? "bg-white shadow text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            <Trophy className="w-3.5 h-3.5" /> Leaderboard
          </button>
        </div>

        {/* Chat View */}
        {view === "chat" && (
          <>
            <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1">
              {!messages || messages.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No messages yet. Say hi!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.name === user?.name;
                  return (
                    <div key={msg.id} className={cn("flex gap-2", isMe && "flex-row-reverse")}>
                      <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0",
                        isMe ? "bg-teal-500" : "bg-violet-500")}>
                        {(msg.name ?? "?").charAt(0).toUpperCase()}
                      </div>
                      <div className={cn("max-w-[75%]", isMe && "items-end flex flex-col")}>
                        <p className={cn("text-[10px] text-muted-foreground mb-0.5", isMe && "text-right")}>
                          {msg.username ? `@${msg.username}` : msg.name}
                        </p>
                        <div className={cn("px-3 py-2 rounded-2xl text-sm",
                          isMe ? "bg-teal-500 text-white rounded-tr-sm" : "bg-slate-100 text-foreground rounded-tl-sm")}>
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
            <div className="flex gap-2 flex-shrink-0">
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message…"
                className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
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
            {!detail?.members || detail.members.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">No members yet.</div>
            ) : (
              detail.members.map((member, idx) => (
                <div key={member.userId}
                  className={cn("flex items-center gap-3 p-3 rounded-2xl border transition-all",
                    idx === 0 ? "bg-amber-50 border-amber-200" : idx === 1 ? "bg-slate-50 border-slate-200" : idx === 2 ? "bg-orange-50 border-orange-200" : "bg-white border-border"
                  )}>
                  <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold",
                    idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-slate-400 text-white" : idx === 2 ? "bg-orange-400 text-white" : "bg-slate-100 text-muted-foreground")}>
                    {idx + 1}
                  </div>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                    {(member.name ?? "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-foreground truncate">{member.name ?? "Unknown"}</p>
                      {member.role === "owner" && <Crown className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                    </div>
                    {member.username && <p className="text-xs text-muted-foreground">@{member.username}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-0.5">
                    <div className="flex items-center gap-1 text-xs font-semibold text-amber-600">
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
    </AppLayout>
  );
}

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageTitle } from "@/hooks/usePageTitle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import {
  Users,
  Copy,
  LogOut,
  Plus,
  Building2,
  Flame,
  Zap,
  Target,
  Clock,
  CheckCircle,
} from "lucide-react";

export default function CohortPage() {
  const { user } = useAuth();
  usePageTitle("Study Cohort");
  const utils = trpc.useUtils();

  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [cohortName, setCohortName] = useState("");
  const [institution, setInstitution] = useState("");
  const [joinCode, setJoinCode] = useState("");

  const { data: myCohort, isLoading: cohortLoading } = trpc.cohort.mine.useQuery();
  const { data: members } = trpc.cohort.members.useQuery(
    { code: myCohort?.code ?? "" },
    { enabled: !!myCohort?.code }
  );

  const createMutation = trpc.cohort.create.useMutation({
    onSuccess: () => {
      utils.cohort.mine.invalidate();
      setShowCreate(false);
      setCohortName("");
      setInstitution("");
      toast.success("Cohort created! Share the join code with your students.");
    },
    onError: (e) => toast.error(e.message),
  });

  const joinMutation = trpc.cohort.join.useMutation({
    onSuccess: () => {
      utils.cohort.mine.invalidate();
      setShowJoin(false);
      setJoinCode("");
      toast.success("Joined cohort! You're now part of this cohort.");
    },
    onError: (e) => toast.error(e.message),
  });

  const leaveMutation = trpc.cohort.leave.useMutation({
    onSuccess: () => {
      utils.cohort.mine.invalidate();
      utils.cohort.members.invalidate();
      toast.success("You've left the cohort.");
    },
  });

  const copyCode = () => {
    if (!myCohort) return;
    navigator.clipboard.writeText(myCohort.code);
    toast.success(`Join code ${myCohort.code} copied to clipboard.`);
  };

  const formatLastActive = (date: Date | null | undefined) => {
    if (!date) return "Never";
    const d = new Date(date);
    const diff = Date.now() - d.getTime();
    if (diff < 3600000) return "< 1h ago";
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  };

  if (cohortLoading) {
    return (
      <AppLayout>
      <div className="container py-8">
        <div className="h-8 w-48 bg-muted animate-pulse rounded mb-4" />
        <div className="h-32 bg-muted animate-pulse rounded" />
      </div>
      </AppLayout>
    );
  }

  // No cohort yet — show options to create or join
  if (!myCohort) {
    return (
      <AppLayout>
      <div className="container py-8 max-w-2xl">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-800 tracking-tight flex items-center gap-2">
            <Building2 className="h-8 w-8 text-violet-500" />
            Cohort / Institutional Mode
          </h1>
          <p className="text-muted-foreground mt-2">
            Create a cohort for your class or institution, or join an existing one with a code.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Create a cohort */}
          <Card className="border-2 hover:border-violet-500/50 transition-colors cursor-pointer" onClick={() => { setShowCreate(true); setShowJoin(false); }}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Plus className="h-5 w-5 text-violet-500" />
                Create a Cohort
              </CardTitle>
            </CardHeader>
            <CardContent className="text-base text-muted-foreground">
              For instructors and study group leaders. Generate a join code and track all your students' progress in one dashboard.
            </CardContent>
          </Card>

          {/* Join a cohort */}
          <Card className="border-2 hover:border-violet-500/50 transition-colors cursor-pointer" onClick={() => { setShowJoin(true); setShowCreate(false); }}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-violet-500" />
                Join a Cohort
              </CardTitle>
            </CardHeader>
            <CardContent className="text-base text-muted-foreground">
              Have a join code from your instructor? Enter it here to connect your progress to their dashboard.
            </CardContent>
          </Card>
        </div>

        {/* Create form */}
        {showCreate && (
          <Card className="mt-6 border-violet-500/30">
            <CardHeader>
              <CardTitle>Create New Cohort</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Cohort Name *</label>
                <Input
                  placeholder="e.g. MCAT Spring 2026 Class"
                  value={cohortName}
                  onChange={(e) => setCohortName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Institution (optional)</label>
                <Input
                  placeholder="e.g. Johns Hopkins Pre-Med"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  className="bg-violet-500 hover:bg-violet-600 text-white"
                  disabled={!cohortName.trim() || createMutation.isPending}
                  onClick={() => createMutation.mutate({ name: cohortName.trim(), institution: institution.trim() || undefined })}
                >
                  {createMutation.isPending ? "Creating..." : "Create Cohort"}
                </Button>
                <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Join form */}
        {showJoin && (
          <Card className="mt-6 border-violet-500/30">
            <CardHeader>
              <CardTitle>Join a Cohort</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Join Code *</label>
                <Input
                  placeholder="e.g. ABC123XY"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="font-mono tracking-widest uppercase"
                  maxLength={12}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  className="bg-violet-500 hover:bg-violet-600 text-white"
                  disabled={joinCode.length < 4 || joinMutation.isPending}
                  onClick={() => joinMutation.mutate({ code: joinCode })}
                >
                  {joinMutation.isPending ? "Joining..." : "Join Cohort"}
                </Button>
                <Button variant="outline" onClick={() => setShowJoin(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
      </AppLayout>
    );
  }
  // Has a cohortt — show the dashboard
  const isAdmin = myCohort.adminId === (user as any)?.id;
  const sortedMembers = [...(members ?? [])].sort((a, b) => (b.xp ?? 0) - (a.xp ?? 0));

  return (
    <AppLayout>
    <div className="container py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="h-6 w-6 text-violet-500" />
            <h1 className="text-3xl font-display font-bold tracking-tight">{myCohort.name}</h1>
            {isAdmin && <Badge className="bg-violet-500 text-white text-xs">Admin</Badge>}
          </div>
          {myCohort.institution && (
            <p className="text-muted-foreground text-base">{myCohort.institution}</p>
          )}
          <p className="text-muted-foreground text-base mt-1">
            {sortedMembers.length} member{sortedMembers.length !== 1 ? "s" : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Join code badge */}
          <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2">
            <span className="text-sm text-muted-foreground">Join code</span>
            <span className="font-mono font-bold tracking-widest text-sm">{myCohort.code}</span>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={copyCode}>
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="text-red-500 hover:text-red-600 dark:text-red-400 hover:border-red-300 dark:border-red-700"
            onClick={() => leaveMutation.mutate()}
          >
            <LogOut className="h-4 w-4 mr-1" />
            Leave
          </Button>
        </div>
      </div>

      {/* Stats overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Users className="h-3.5 w-3.5" /> Members
            </div>
            <p className="text-2xl font-bold">{sortedMembers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Zap className="h-3.5 w-3.5 text-yellow-500" /> Avg XP
            </div>
            <p className="text-2xl font-bold">
              {sortedMembers.length > 0
                ? Math.round(sortedMembers.reduce((s, m) => s + (m.xp ?? 0), 0) / sortedMembers.length).toLocaleString()
                : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Flame className="h-3.5 w-3.5 text-orange-500" /> Avg Streak
            </div>
            <p className="text-2xl font-bold">
              {sortedMembers.length > 0
                ? Math.round(sortedMembers.reduce((s, m) => s + (m.streakDays ?? 0), 0) / sortedMembers.length)
                : "—"}
              <span className="text-base font-normal text-muted-foreground"> days</span>
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Clock className="h-3.5 w-3.5 text-blue-500" /> Active Today
            </div>
            <p className="text-2xl font-bold">
              {sortedMembers.filter((m) => {
                if (!m.lastActiveAt) return false;
                return Date.now() - new Date(m.lastActiveAt).getTime() < 86400000;
              }).length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Member leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5 text-violet-500" />
            Member Progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sortedMembers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No members yet</p>
              <p className="text-sm mt-1">Share the join code <span className="font-mono font-bold">{myCohort.code}</span> with your students.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {sortedMembers.map((member, idx) => (
                <div
                  key={member.id}
                  className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                >
                  {/* Rank */}
                  <span className={`w-6 text-center text-base font-bold ${idx === 0 ? "text-yellow-500" : idx === 1 ? "text-slate-400" : idx === 2 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}`}>
                    {idx + 1}
                  </span>

                  {/* Avatar */}
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={member.avatarUrl ?? undefined} />
                    <AvatarFallback className="text-xs bg-violet-500/20 text-violet-700 dark:text-violet-300">
                      {(member.name ?? "?").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  {/* Name + last active */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-base truncate">{member.name ?? "Anonymous"}</p>
                    <p className="text-sm text-muted-foreground">
                      Active {formatLastActive(member.lastActiveAt)}
                    </p>
                  </div>

                  {/* Stats */}
                  <div className="hidden sm:flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-orange-500">
                      <Flame className="h-3.5 w-3.5" />
                      <span className="font-medium">{member.streakDays ?? 0}</span>
                    </div>
                    <div className="flex items-center gap-1 text-yellow-500">
                      <Zap className="h-3.5 w-3.5" />
                      <span className="font-medium">{(member.xp ?? 0).toLocaleString()}</span>
                    </div>
                    {member.goalScore && (
                      <div className="flex items-center gap-1 text-violet-500">
                        <Target className="h-3.5 w-3.5" />
                        <span className="font-medium">Goal: {member.goalScore}</span>
                      </div>
                    )}
                    {member.examDate && (
                      <div className="flex items-center gap-1 text-blue-500">
                        <CheckCircle className="h-3.5 w-3.5" />
                        <span className="font-medium">{member.examDate}</span>
                      </div>
                    )}
                  </div>

                  {/* Mobile stats */}
                  <div className="flex sm:hidden items-center gap-2 text-xs">
                    <span className="flex items-center gap-1 text-orange-500 font-medium"><Flame className="h-3 w-3" />{member.streakDays ?? 0}</span>
                    <span className="flex items-center gap-1 text-yellow-500 font-medium"><Zap className="h-3 w-3" />{(member.xp ?? 0).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
    </AppLayout>
  );
}

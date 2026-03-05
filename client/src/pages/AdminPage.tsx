import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw, Calendar, TrendingDown, CheckCircle, AlertTriangle, BookOpen, Zap, ShieldOff, Pencil, Trash2, ChevronDown, ChevronUp, X, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

export default function AdminPage() {
  const { user, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const isAdmin = isAuthenticated && user?.role === "admin";

  // All hooks must be called unconditionally
  const { data: todaySeed, isLoading: seedLoading } = trpc.admin.todaySeed.useQuery(undefined, { enabled: isAdmin });
  const { data: seedHistory } = trpc.admin.seedHistory.useQuery(undefined, { enabled: isAdmin });
  const { data: decayLogs } = trpc.admin.decayLogs.useQuery(undefined, { enabled: isAdmin });

  const reseed = trpc.admin.reseedToday.useMutation({
    onSuccess: (res) => {
      toast.success(`Reseeded! Topic: ${res.topicName}`);
      utils.admin.todaySeed.invalidate();
      utils.admin.seedHistory.invalidate();
    },
    onError: (err) => toast.error(`Reseed failed: ${err.message}`),
  });

  const triggerDecay = trpc.admin.runDecay.useMutation({
    onSuccess: (res) => {
      if (res.topicsDecayed > 0) {
        toast.success(`Decay ran: ${res.topicsDecayed} topics decayed across ${res.usersAffected} users`);
      } else {
        toast.info("Decay already ran today — nothing to do");
      }
      utils.admin.decayLogs.invalidate();
    },
    onError: (err) => toast.error(`Decay failed: ${err.message}`),
  });

  const today = new Date().toISOString().split("T")[0];

  // ── Bulk Question Editor state ──────────────────────────────────────────────
  const [qEditorOpen, setQEditorOpen] = useState(false);
  const [qTopicFilter, setQTopicFilter] = useState("");
  const [editingQuestion, setEditingQuestion] = useState<{
    id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string;
    correctOption: string; explanation: string | null;
  } | null>(null);
  const [editForm, setEditForm] = useState({ question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", explanation: "" });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const { data: allTopics } = trpc.topics.listAll.useQuery(undefined, { enabled: isAdmin && qEditorOpen });
  const selectedTopicId = allTopics?.find((t: { id: number; name: string }) => t.name.toLowerCase().includes(qTopicFilter.toLowerCase()))?.id;
  const { data: topicQuestions, isLoading: qLoading } = trpc.adminQuestions.list.useQuery(
    { topicId: selectedTopicId! },
    { enabled: isAdmin && qEditorOpen && !!selectedTopicId }
  );

  const updateQuestion = trpc.adminQuestions.update.useMutation({
    onSuccess: () => {
      toast.success("Question updated!");
      utils.adminQuestions.list.invalidate();
      setEditingQuestion(null);
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteQuestion = trpc.adminQuestions.delete.useMutation({
    onSuccess: () => {
      toast.success("Question deleted!");
      utils.adminQuestions.list.invalidate();
      setConfirmDeleteId(null);
    },
    onError: (err) => toast.error(err.message),
  });

  const startEdit = (q: NonNullable<typeof topicQuestions>[number]) => {
    setEditingQuestion(q);
    setEditForm({
      question: q.question, optionA: q.optionA, optionB: q.optionB,
      optionC: q.optionC, optionD: q.optionD, correctOption: q.correctOption,
      explanation: q.explanation ?? "",
    });
  };

  // Role guard — render access-denied screen for non-admins
  if (isAuthenticated && user && !isAdmin) {
    return (
      <AppLayout>
        <div className="container py-24 max-w-md mx-auto text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto">
            <ShieldOff className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="text-2xl font-display font-bold text-foreground">Access Denied</h1>
          <p className="text-muted-foreground">You need admin privileges to view this page.</p>
          <Button onClick={() => navigate("/dashboard")} variant="outline">Back to Dashboard</Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-8 max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Admin Panel</h1>
          <p className="text-muted-foreground mt-1">Manage daily challenge seeding and mastery decay jobs</p>
        </div>

        {/* Daily Challenge Seed Status */}
        <Card className="border-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="w-5 h-5 text-teal-500" />
                Daily Challenge — {today}
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={() => reseed.mutate()}
                disabled={reseed.isPending}
                className="gap-2"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", reseed.isPending && "animate-spin")} />
                {reseed.isPending ? "Reseeding…" : "Reseed Today"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {seedLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground py-4">
                <div className="animate-spin w-4 h-4 border-2 border-teal-500 border-t-transparent rounded-full" />
                Loading seed status…
              </div>
            ) : todaySeed ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 rounded-xl px-4 py-3">
                  <CheckCircle className="w-5 h-5 text-teal-500 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-teal-800">Seeded successfully</p>
                    <p className="text-sm text-teal-700">Topic: <span className="font-bold">{todaySeed.topicName}</span> · {todaySeed.questionIds.length} questions</p>
                  </div>
                </div>
                {/* Question list */}
                <div>
                  <p className="text-sm font-semibold text-muted-foreground mb-2">Today's 10 Questions</p>
                  <div className="space-y-1.5">
                    {(todaySeed.questions as Array<{ id: number; question: string; correctOption: string }>).map((q, i) => (
                      <div key={q.id} className="flex items-start gap-2 bg-white border border-border rounded-lg px-3 py-2">
                        <span className="text-xs font-bold text-muted-foreground bg-slate-100 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">Q{i + 1}</span>
                        <p className="text-sm text-foreground leading-relaxed flex-1">{q.question}</p>
                        <span className="text-xs font-bold text-teal-600 bg-teal-50 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">✓ {q.correctOption}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-amber-800">Not seeded yet</p>
                  <p className="text-sm text-amber-700">Click "Reseed Today" to manually trigger, or wait for the scheduler to run.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Seed History */}
        {seedHistory && seedHistory.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookOpen className="w-5 h-5 text-violet-500" />
                Seed History (Last 7 Days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {seedHistory.map((s) => (
                  <div key={s.id} className="flex items-center justify-between bg-white border border-border rounded-xl px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "text-xs font-bold px-2 py-0.5 rounded-full",
                        s.challengeDate === today ? "bg-teal-100 text-teal-700" : "bg-slate-100 text-slate-600"
                      )}>
                        {s.challengeDate === today ? "TODAY" : s.challengeDate}
                      </span>
                      <span className="text-sm font-medium text-foreground">{(s as { topicName?: string }).topicName ?? "Unknown"}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{s.questionIds.length} questions</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Mastery Decay */}
        <Card className="border-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <TrendingDown className="w-5 h-5 text-orange-500" />
                Mastery Decay Job
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                onClick={() => triggerDecay.mutate()}
                disabled={triggerDecay.isPending}
                className="gap-2"
              >
                <Zap className={cn("w-3.5 h-3.5", triggerDecay.isPending && "animate-pulse")} />
                {triggerDecay.isPending ? "Running…" : "Run Now"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 mb-4">
              <p className="text-sm text-orange-800">
                <span className="font-semibold">How it works:</span> Every day at midnight UTC, topics not reviewed in 7+ days have their best score reduced by 5 points (floor 0). This keeps mastery ratings honest and encourages regular review.
              </p>
            </div>
            {decayLogs && decayLogs.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-muted-foreground mb-2">Recent Decay Runs</p>
                {decayLogs.map((log) => (
                  <div key={log.id} className="flex items-center justify-between bg-white border border-border rounded-xl px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "text-xs font-bold px-2 py-0.5 rounded-full",
                        log.runDate === today ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-600"
                      )}>
                        {log.runDate === today ? "TODAY" : log.runDate}
                      </span>
                      <span className="text-sm text-foreground">
                        {log.topicsDecayed > 0
                          ? `${log.topicsDecayed} topics decayed`
                          : "Nothing to decay"}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {log.usersAffected} user{log.usersAffected !== 1 ? "s" : ""} affected
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No decay runs yet. The job runs automatically at midnight UTC.</p>
            )}
          </CardContent>
        </Card>

        {/* Info box */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-600">
          <p className="font-semibold mb-1">Automatic scheduling</p>
          <p>Both jobs run automatically on server start (idempotent — won't re-run if already done today) and then again every midnight UTC. You only need to use the manual triggers here if you want to force a refresh.</p>
        </div>

        {/* ── Bulk Question Editor ── */}
        <Card className="border-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookOpen className="w-5 h-5 text-violet-500" />
                Bulk Question Editor
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => setQEditorOpen(!qEditorOpen)}>
                {qEditorOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {qEditorOpen ? "Collapse" : "Expand"}
              </Button>
            </div>
          </CardHeader>
          {qEditorOpen && (
            <CardContent>
              <div className="mb-4">
                <label className="text-sm font-semibold text-foreground block mb-1">Filter by topic name</label>
                <input
                  type="text" value={qTopicFilter} onChange={(e) => setQTopicFilter(e.target.value)}
                  placeholder="e.g. Biochemistry" className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300"
                />
                {allTopics && qTopicFilter && (
                  <div className="mt-1 max-h-40 overflow-y-auto border border-border rounded-xl bg-white shadow-sm">
                    {allTopics
                      .filter((t: { id: number; name: string }) => t.name.toLowerCase().includes(qTopicFilter.toLowerCase()))
                      .slice(0, 10)
                      .map((t: { id: number; name: string }) => (
                        <button key={t.id} onClick={() => setQTopicFilter(t.name)}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 transition-colors">
                          {t.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {qLoading && <p className="text-sm text-muted-foreground">Loading questions…</p>}

              {topicQuestions && topicQuestions.length === 0 && (
                <p className="text-sm text-muted-foreground">No questions found for this topic.</p>
              )}

              {topicQuestions && topicQuestions.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">{topicQuestions.length} questions</p>
                  {topicQuestions.map((q: { id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string; correctOption: "A"|"B"|"C"|"D"; explanation: string | null }) => (
                    <div key={q.id} className="border border-border rounded-xl p-4 bg-slate-50">
                      {editingQuestion?.id === q.id ? (
                        <div className="space-y-3">
                          <textarea value={editForm.question} onChange={(e) => setEditForm({ ...editForm, question: e.target.value })}
                            rows={3} className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white resize-none" placeholder="Question text" />
                          {(["A", "B", "C", "D"] as const).map((opt) => (
                            <div key={opt} className="flex items-center gap-2">
                              <span className={cn("w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0",
                                editForm.correctOption === opt ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600"
                              )}>{opt}</span>
                              <input type="text" value={editForm[`option${opt}` as keyof typeof editForm]}
                                onChange={(e) => setEditForm({ ...editForm, [`option${opt}`]: e.target.value })}
                                className="flex-1 px-3 py-1.5 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white"
                                placeholder={`Option ${opt}`} />
                              <button onClick={() => setEditForm({ ...editForm, correctOption: opt })}
                                className={cn("text-xs px-2 py-1 rounded-lg border transition-colors",
                                  editForm.correctOption === opt ? "bg-emerald-500 text-white border-emerald-500" : "border-border text-muted-foreground hover:bg-slate-100"
                                )}>Correct</button>
                            </div>
                          ))}
                          <textarea value={editForm.explanation} onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
                            rows={2} className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-white resize-none" placeholder="Explanation (optional)" />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => updateQuestion.mutate({ id: q.id, ...editForm, correctOption: editForm.correctOption as "A"|"B"|"C"|"D" })} disabled={updateQuestion.isPending}>
                              <Save className="w-3.5 h-3.5 mr-1" />{updateQuestion.isPending ? "Saving..." : "Save"}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingQuestion(null)}>
                              <X className="w-3.5 h-3.5 mr-1" />Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="text-sm font-medium text-foreground mb-2">{q.question}</p>
                          <div className="grid grid-cols-2 gap-1 mb-2">
                            {(["A", "B", "C", "D"] as const).map((opt) => (
                              <div key={opt} className={cn("text-xs px-2 py-1 rounded-lg",
                                q.correctOption === opt ? "bg-emerald-100 text-emerald-700 font-semibold" : "bg-slate-100 text-slate-600"
                              )}>
                                {opt}: {q[`option${opt}` as keyof typeof q] as string}
                              </div>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button size="sm" variant="outline" onClick={() => startEdit(q)}>
                              <Pencil className="w-3.5 h-3.5 mr-1" />Edit
                            </Button>
                            {confirmDeleteId === q.id ? (
                              <>
                                <Button size="sm" variant="destructive" onClick={() => deleteQuestion.mutate({ id: q.id })} disabled={deleteQuestion.isPending}>
                                  {deleteQuestion.isPending ? "Deleting..." : "Confirm Delete"}
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
                              </>
                            ) : (
                              <Button size="sm" variant="outline" className="text-red-500 border-red-200 hover:bg-red-50" onClick={() => setConfirmDeleteId(q.id)}>
                                <Trash2 className="w-3.5 h-3.5 mr-1" />Delete
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}

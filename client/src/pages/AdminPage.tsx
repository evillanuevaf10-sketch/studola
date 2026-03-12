import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw, Calendar, TrendingDown, CheckCircle, AlertTriangle, BookOpen, Zap, ShieldOff, Pencil, Trash2, ChevronDown, ChevronUp, X, Save, Plus, Upload, FileText, Image, Flag, MessageSquare, Bell, Trash, ThumbsUp, ThumbsDown, Tag } from "lucide-react";
import { useState, useRef } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function AdminPage() {
  const { user, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const isAdmin = isAuthenticated && user?.role === "admin";

  // ── Daily Challenge / Decay ──────────────────────────────────────────────────
  const { data: todaySeed, isLoading: seedLoading } = trpc.admin.todaySeed.useQuery(undefined, { enabled: isAdmin });
  const { data: seedHistory } = trpc.admin.seedHistory.useQuery(undefined, { enabled: isAdmin });
  const { data: decayLogs } = trpc.admin.decayLogs.useQuery(undefined, { enabled: isAdmin });

  const reseed = trpc.admin.reseedToday.useMutation({
    onSuccess: (res) => { toast.success(`Reseeded! Topic: ${res.topicName}`); utils.admin.todaySeed.invalidate(); utils.admin.seedHistory.invalidate(); },
    onError: (err) => toast.error(`Reseed failed: ${err.message}`),
  });
  const triggerDecay = trpc.admin.runDecay.useMutation({
    onSuccess: (res) => {
      if (res.topicsDecayed > 0) toast.success(`Decay ran: ${res.topicsDecayed} topics decayed across ${res.usersAffected} users`);
      else toast.info("Decay already ran today — nothing to do");
      utils.admin.decayLogs.invalidate();
    },
    onError: (err) => toast.error(`Decay failed: ${err.message}`),
  });

  const today = new Date().toISOString().split("T")[0];

  // ── Admin panel tabs ─────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<"system" | "questions" | "flashcards" | "csv" | "flags" | "feedback" | "changelog" | "community">("system");
  const { data: openFlags, isLoading: flagsLoading } = trpc.contentFlags.getOpen.useQuery(undefined, { enabled: isAdmin && activeTab === "flags" });
  const resolveFlag = trpc.contentFlags.resolve.useMutation({
    onSuccess: () => { toast.success("Flag resolved!"); utils.contentFlags.getOpen.invalidate(); },
    onError: (err) => toast.error(err.message),
  });
  // ── Question Editor ──────────────────────────────────────────────────────────
  const [qTopicFilter, setQTopicFilter] = useState("");
  const [editingQuestion, setEditingQuestion] = useState<{ id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string; correctOption: string; explanation: string | null } | null>(null);
  const [editForm, setEditForm] = useState({ question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", explanation: "" });
  const [confirmDeleteQId, setConfirmDeleteQId] = useState<number | null>(null);
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [addQForm, setAddQForm] = useState({ question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A" as "A"|"B"|"C"|"D", explanation: "", difficulty: "medium" as "easy"|"medium"|"hard" });

  const { data: allTopics } = trpc.topics.listAll.useQuery(undefined, { enabled: isAdmin });
  const selectedQTopicId = allTopics?.find((t: { id: number; name: string }) => t.name.toLowerCase().includes(qTopicFilter.toLowerCase()))?.id;
  const { data: topicQuestions, isLoading: qLoading } = trpc.adminQuestions.list.useQuery(
    { topicId: selectedQTopicId! },
    { enabled: isAdmin && activeTab === "questions" && !!selectedQTopicId }
  );

  const updateQuestion = trpc.adminQuestions.update.useMutation({
    onSuccess: () => { toast.success("Question updated!"); utils.adminQuestions.list.invalidate(); setEditingQuestion(null); },
    onError: (err) => toast.error(err.message),
  });
  const deleteQuestion = trpc.adminQuestions.delete.useMutation({
    onSuccess: () => { toast.success("Question deleted!"); utils.adminQuestions.list.invalidate(); setConfirmDeleteQId(null); },
    onError: (err) => toast.error(err.message),
  });
  const addQuestion = trpc.adminQuestions.addQuestion.useMutation({
    onSuccess: () => { toast.success("Question added!"); utils.adminQuestions.list.invalidate(); setShowAddQuestion(false); setAddQForm({ question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", explanation: "", difficulty: "medium" }); },
    onError: (err) => toast.error(err.message),
  });

  const [isTagging, setIsTagging] = useState(false);
  const autoTagDifficulty = trpc.adminQuestions.autoTagDifficulty.useMutation({
    onSuccess: (res) => {
      toast.success(`Auto-tagged ${res.tagged} of ${res.total} questions with AI difficulty`);
      utils.adminQuestions.list.invalidate();
      setIsTagging(false);
    },
    onError: (err) => { toast.error(err.message); setIsTagging(false); },
  });

  const startEditQ = (q: NonNullable<typeof topicQuestions>[number]) => {
    setEditingQuestion(q);
    setEditForm({ question: q.question, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD, correctOption: q.correctOption, explanation: q.explanation ?? "" });
  };

  // ── Flashcard Editor ─────────────────────────────────────────────────────────
  const [fcTopicFilter, setFcTopicFilter] = useState("");
  const [editingFc, setEditingFc] = useState<{ id: number; topicId: number; front: string; back: string; hint: string | null; frontImageUrl: string | null; backImageUrl: string | null } | null>(null);
  const [fcEditForm, setFcEditForm] = useState({ front: "", back: "", hint: "", frontImageUrl: "", backImageUrl: "" });
  const [confirmDeleteFcId, setConfirmDeleteFcId] = useState<number | null>(null);
  const [showAddFc, setShowAddFc] = useState(false);
  const [addFcForm, setAddFcForm] = useState({ front: "", back: "", hint: "", frontImageUrl: "", backImageUrl: "" });

  const selectedFcTopicId = allTopics?.find((t: { id: number; name: string }) => t.name.toLowerCase().includes(fcTopicFilter.toLowerCase()))?.id;
  const { data: topicFlashcards, isLoading: fcLoading } = trpc.adminQuestions.listFlashcards.useQuery(
    { topicId: selectedFcTopicId! },
    { enabled: isAdmin && activeTab === "flashcards" && !!selectedFcTopicId }
  );

  const updateFc = trpc.adminQuestions.updateFlashcard.useMutation({
    onSuccess: () => { toast.success("Flashcard updated!"); utils.adminQuestions.listFlashcards.invalidate(); setEditingFc(null); },
    onError: (err) => toast.error(err.message),
  });
  const deleteFc = trpc.adminQuestions.deleteFlashcard.useMutation({
    onSuccess: () => { toast.success("Flashcard deleted!"); utils.adminQuestions.listFlashcards.invalidate(); setConfirmDeleteFcId(null); },
    onError: (err) => toast.error(err.message),
  });
  const addFc = trpc.adminQuestions.addFlashcard.useMutation({
    onSuccess: () => { toast.success("Flashcard added!"); utils.adminQuestions.listFlashcards.invalidate(); setShowAddFc(false); setAddFcForm({ front: "", back: "", hint: "", frontImageUrl: "", backImageUrl: "" }); },
    onError: (err) => toast.error(err.message),
  });

  const startEditFc = (fc: NonNullable<typeof topicFlashcards>[number]) => {
    setEditingFc({ ...fc, topicId: selectedFcTopicId! });
    setFcEditForm({ front: fc.front, back: fc.back, hint: fc.hint ?? "", frontImageUrl: fc.frontImageUrl ?? "", backImageUrl: fc.backImageUrl ?? "" });
  };

  // ── CSV Import ───────────────────────────────────────────────────────────────
  const [csvText, setCsvText] = useState("");
  const [csvPreview, setCsvPreview] = useState<{ type: string; topicName: string; preview: string }[]>([]);
  const [csvTopicMap, setCsvTopicMap] = useState<Record<string, number>>({});
  const csvFileRef = useRef<HTMLInputElement>(null);

  const importCSV = trpc.adminQuestions.importCSV.useMutation({
    onSuccess: (res) => {
      toast.success(`Imported: ${res.questions} questions, ${res.flashcards} flashcards${res.errors.length > 0 ? ` (${res.errors.length} errors)` : ""}`);
      if (res.errors.length > 0) toast.warning(res.errors.slice(0, 3).join("\n"));
      setCsvText(""); setCsvPreview([]);
    },
    onError: (err) => toast.error(err.message),
  });

  function parseCSV(text: string) {
    const lines = text.trim().split("\n");
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map(h => h.trim().toLowerCase().replace(/"/g, ""));
    return lines.slice(1).map(line => {
      const vals = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = vals[i] ?? ""; });
      return row;
    });
  }

  function handleCSVChange(text: string) {
    setCsvText(text);
    const rows = parseCSV(text);
    setCsvPreview(rows.slice(0, 5).map(r => ({
      type: r.type || "question",
      topicName: r.topic || r.topicname || "",
      preview: r.question || r.front || "(empty)",
    })));
  }

  function handleCSVFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => handleCSVChange(ev.target?.result as string);
    reader.readAsText(file);
  }

  function submitCSV() {
    const rows = parseCSV(csvText);
    if (rows.length === 0) { toast.error("No rows found in CSV"); return; }
    const mapped = rows.map(r => {
      const topicName = r.topic || r.topicname || "";
      const topicId = csvTopicMap[topicName] || allTopics?.find((t: { id: number; name: string }) => t.name.toLowerCase() === topicName.toLowerCase())?.id;
      if (!topicId) return null;
      return {
        type: (r.type === "flashcard" ? "flashcard" : "question") as "question" | "flashcard",
        topicId,
        question: r.question,
        optionA: r.optiona || r.option_a,
        optionB: r.optionb || r.option_b,
        optionC: r.optionc || r.option_c,
        optionD: r.optiond || r.option_d,
        correctOption: (r.correctoption || r.correct_option || "A").toUpperCase() as "A"|"B"|"C"|"D",
        explanation: r.explanation,
        difficulty: (r.difficulty as "easy"|"medium"|"hard") || undefined,
        front: r.front,
        back: r.back,
        hint: r.hint,
      };
    }).filter(Boolean) as Parameters<typeof importCSV.mutate>[0]["rows"];
    if (mapped.length === 0) { toast.error("No rows could be matched to topics. Check your topic names."); return; }
    importCSV.mutate({ rows: mapped });
  }

  // ── Role guard ───────────────────────────────────────────────────────────────
  usePageTitle("Admin Panel");

  if (isAuthenticated && user && !isAdmin) {
    return (
      <AppLayout>
        <div className="container py-24 max-w-md mx-auto text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mx-auto">
            <ShieldOff className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">Access Denied</h1>
          <p className="text-muted-foreground">You need admin privileges to view this page.</p>
          <Button onClick={() => navigate("/dashboard")} variant="outline">Back to Dashboard</Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-8 max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">Admin Panel</h1>
          <p className="text-muted-foreground mt-1">Manage content, jobs, and imports</p>
        </div>

        {/* Tab navigation */}
        <div className="overflow-x-auto -mx-4 px-4">
          <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/50 rounded-xl studola-card p-1 min-w-[420px]">
            {(["system", "questions", "flashcards", "csv", "flags", "feedback", "changelog", "community"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab as typeof activeTab)}
                className={cn("flex-1 text-xs sm:text-sm font-semibold py-2 rounded-xl transition-all capitalize whitespace-nowrap",
                  activeTab === tab ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
                )}>
                {tab === "csv" ? "CSV" : tab === "questions" ? "Questions" : tab === "flashcards" ? "Flashcards" : tab === "flags" ? "Flags" : tab === "feedback" ? "Feedback" : tab === "changelog" ? "Changelog" : tab === "community" ? "Community Q" : "System"}
              </button>
            ))}
          </div>
        </div>

        {/* ── SYSTEM TAB ── */}
        {activeTab === "system" && (
          <div className="space-y-6">
            {/* Daily Challenge Seed Status */}
            <Card className="border-2">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Calendar className="w-5 h-5 text-violet-500" />
                    Daily Challenge — {today}
                  </CardTitle>
                  <Button size="sm" variant="outline" onClick={() => reseed.mutate()} disabled={reseed.isPending} className="gap-2">
                    <RefreshCw className={cn("w-3.5 h-3.5", reseed.isPending && "animate-spin")} />
                    {reseed.isPending ? "Reseeding…" : "Reseed Today"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {seedLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground py-4">
                    <div className="animate-spin w-4 h-4 border-2 border-violet-500 border-t-transparent rounded-full" />
                    Loading seed status…
                  </div>
                ) : todaySeed ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card px-4 py-3">
                      <CheckCircle className="w-5 h-5 text-violet-500 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-violet-800 dark:text-violet-300">Seeded successfully</p>
                        <p className="text-base text-violet-700 dark:text-violet-300">Topic: <span className="font-bold">{todaySeed.topicName}</span> · {todaySeed.questionIds.length} questions</p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-base font-semibold text-muted-foreground">Today's 10 Questions</p>
                      {(todaySeed.questions as Array<{ id: number; question: string; correctOption: string }>).map((q, i) => (
                        <div key={q.id} className="flex items-start gap-2 bg-card border border-border rounded-lg px-3 py-2">
                          <span className="text-sm font-bold text-muted-foreground bg-slate-100 dark:bg-slate-800/50 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">Q{i + 1}</span>
                          <p className="text-base text-foreground leading-relaxed flex-1">{q.question}</p>
                          <span className="text-sm font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">✓ {q.correctOption}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card px-4 py-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                    <div>
                      <p className="font-semibold text-amber-800 dark:text-amber-300">Not seeded yet</p>
                      <p className="text-base text-amber-700 dark:text-amber-400">Click "Reseed Today" to manually trigger.</p>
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
                      <div key={s.id} className="studola-card flex items-center justify-between bg-card border border-border rounded-xl px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", s.challengeDate === today ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300" : "bg-slate-100 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400")}>
                            {s.challengeDate === today ? "TODAY" : s.challengeDate}
                          </span>
                          <span className="text-base font-medium text-foreground">{(s as { topicName?: string }).topicName ?? "Unknown"}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">{s.questionIds.length} questions</span>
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
                  <Button size="sm" variant="outline" onClick={() => triggerDecay.mutate()} disabled={triggerDecay.isPending} className="gap-2">
                    <Zap className={cn("w-3.5 h-3.5", triggerDecay.isPending && "animate-pulse")} />
                    {triggerDecay.isPending ? "Running…" : "Run Now"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 rounded-xl studola-card px-4 py-3 mb-4">
                  <p className="text-base text-orange-800 dark:text-orange-300"><span className="font-semibold">How it works:</span> Topics not reviewed in 7+ days have their best score reduced by 5 points (floor 0) every midnight UTC.</p>
                </div>
                {decayLogs && decayLogs.length > 0 ? (
                  <div className="space-y-2">
                    {decayLogs.map((log) => (
                      <div key={log.id} className="studola-card flex items-center justify-between bg-card border border-border rounded-xl px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", log.runDate === today ? "bg-orange-100 dark:bg-orange-900/30 text-orange-700" : "bg-slate-100 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400")}>
                            {log.runDate === today ? "TODAY" : log.runDate}
                          </span>
                          <span className="text-base text-foreground">{log.topicsDecayed > 0 ? `${log.topicsDecayed} topics decayed` : "Nothing to decay"}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">{log.usersAffected} user{log.usersAffected !== 1 ? "s" : ""} affected</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-base text-muted-foreground">No decay runs yet. Runs automatically at midnight UTC.</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── QUESTIONS TAB ── */}
        {activeTab === "questions" && (
          <div className="space-y-4">
            {/* Topic filter */}
            <div>
              <label className="text-sm font-semibold text-foreground block mb-1">Filter by topic name</label>
              <input type="text" value={qTopicFilter} onChange={(e) => setQTopicFilter(e.target.value)}
                placeholder="e.g. Biochemistry" className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
              {allTopics && qTopicFilter && (
                <div className="studola-card mt-1 max-h-40 overflow-y-auto border border-border rounded-xl bg-card shadow-sm">
                  {allTopics.filter((t: { id: number; name: string }) => t.name.toLowerCase().includes(qTopicFilter.toLowerCase())).slice(0, 10).map((t: { id: number; name: string }) => (
                    <button key={t.id} onClick={() => setQTopicFilter(t.name)} className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors">{t.name}</button>
                  ))}
                </div>
              )}
            </div>

            {/* Add Question form */}
            {selectedQTopicId && (
              <div>
                <Button size="sm" variant="outline" onClick={() => setShowAddQuestion(!showAddQuestion)} className="gap-2 mb-3">
                  <Plus className="w-3.5 h-3.5" />{showAddQuestion ? "Cancel" : "Add Question"}
                </Button>
                {showAddQuestion && (
                  <Card className="border-2 border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20">
                    <CardContent className="pt-4 space-y-3">
                      <p className="text-base font-semibold text-violet-800 dark:text-violet-300">New Question</p>
                      <textarea value={addQForm.question} onChange={(e) => setAddQForm({ ...addQForm, question: e.target.value })}
                        rows={3} className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" placeholder="Question text" />
                      {(["A", "B", "C", "D"] as const).map((opt) => (
                        <div key={opt} className="flex items-center gap-2">
                          <span className={cn("w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0",
                            addQForm.correctOption === opt ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600 dark:text-slate-400")}>{opt}</span>
                          <input type="text" value={addQForm[`option${opt}` as keyof typeof addQForm] as string}
                            onChange={(e) => setAddQForm({ ...addQForm, [`option${opt}`]: e.target.value })}
                            className="flex-1 px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card" placeholder={`Option ${opt}`} />
                          <button onClick={() => setAddQForm({ ...addQForm, correctOption: opt })}
                            className={cn("text-xs px-2 py-1 rounded-lg border transition-colors",
                              addQForm.correctOption === opt ? "bg-emerald-500 text-white border-emerald-500" : "border-border text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50")}>Correct</button>
                        </div>
                      ))}
                      <textarea value={addQForm.explanation} onChange={(e) => setAddQForm({ ...addQForm, explanation: e.target.value })}
                        rows={2} className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" placeholder="Explanation (optional)" />
                      <div className="flex items-center gap-2">
                        <select value={addQForm.difficulty} onChange={(e) => setAddQForm({ ...addQForm, difficulty: e.target.value as "easy"|"medium"|"hard" })}
                          className="px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none bg-card">
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                        <Button size="sm" onClick={() => addQuestion.mutate({ topicId: selectedQTopicId, ...addQForm })} disabled={addQuestion.isPending || !addQForm.question}>
                          <Save className="w-3.5 h-3.5 mr-1" />{addQuestion.isPending ? "Saving..." : "Save Question"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {qLoading && <p className="text-base text-muted-foreground">Loading questions…</p>}
            {topicQuestions && topicQuestions.length === 0 && <p className="text-base text-muted-foreground">No questions found for this topic.</p>}
            {topicQuestions && topicQuestions.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">{topicQuestions.length} questions</p>
                  <button
                    onClick={() => { setIsTagging(true); autoTagDifficulty.mutate({ topicId: selectedQTopicId }); }}
                    disabled={isTagging || autoTagDifficulty.isPending}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isTagging ? (
                      <><span className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />Tagging…</>
                    ) : (
                      <><Zap className="w-3 h-3" />AI Auto-Tag Difficulty</>
                    )}
                  </button>
                </div>
                {topicQuestions.map((q: { id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string; correctOption: "A"|"B"|"C"|"D"; explanation: string | null }) => (
                  <div key={q.id} className="border border-border rounded-xl studola-card p-6 bg-muted/30">
                    {editingQuestion?.id === q.id ? (
                      <div className="space-y-3">
                        <textarea value={editForm.question} onChange={(e) => setEditForm({ ...editForm, question: e.target.value })}
                          rows={3} className="w-full px-3 py-2 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" />
                        {(["A", "B", "C", "D"] as const).map((opt) => (
                          <div key={opt} className="flex items-center gap-2">
                            <span className={cn("w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0",
                              editForm.correctOption === opt ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600 dark:text-slate-400")}>{opt}</span>
                            <input type="text" value={editForm[`option${opt}` as keyof typeof editForm]}
                              onChange={(e) => setEditForm({ ...editForm, [`option${opt}`]: e.target.value })}
                              className="flex-1 px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card" />
                            <button onClick={() => setEditForm({ ...editForm, correctOption: opt })}
                              className={cn("text-xs px-2 py-1 rounded-lg border transition-colors",
                                editForm.correctOption === opt ? "bg-emerald-500 text-white border-emerald-500" : "border-border text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50")}>Correct</button>
                          </div>
                        ))}
                        <textarea value={editForm.explanation} onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
                          rows={2} className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" placeholder="Explanation" />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => updateQuestion.mutate({ id: q.id, ...editForm, correctOption: editForm.correctOption as "A"|"B"|"C"|"D" })} disabled={updateQuestion.isPending}>
                            <Save className="w-3.5 h-3.5 mr-1" />{updateQuestion.isPending ? "Saving..." : "Save"}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingQuestion(null)}><X className="w-3.5 h-3.5 mr-1" />Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <p className="text-base font-medium text-foreground mb-2">{q.question}</p>
                        <div className="grid grid-cols-2 gap-1 mb-2">
                          {(["A", "B", "C", "D"] as const).map((opt) => (
                            <div key={opt} className={cn("text-xs px-2 py-1 rounded-lg", q.correctOption === opt ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-semibold" : "bg-slate-100 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400")}>
                              {opt}: {q[`option${opt}` as keyof typeof q] as string}
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => startEditQ(q)}><Pencil className="w-3.5 h-3.5 mr-1" />Edit</Button>
                          {confirmDeleteQId === q.id ? (
                            <>
                              <Button size="sm" variant="destructive" onClick={() => deleteQuestion.mutate({ id: q.id })} disabled={deleteQuestion.isPending}>
                                {deleteQuestion.isPending ? "Deleting..." : "Confirm Delete"}
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setConfirmDeleteQId(null)}>Cancel</Button>
                            </>
                          ) : (
                            <Button size="sm" variant="outline" className="text-red-500 border-red-200 dark:border-red-700 hover:bg-red-50 dark:bg-red-900/20" onClick={() => setConfirmDeleteQId(q.id)}>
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
          </div>
        )}

        {/* ── FLASHCARDS TAB ── */}
        {activeTab === "flashcards" && (
          <div className="space-y-4">
            <div>
              <label className="text-sm font-semibold text-foreground block mb-1">Filter by topic name</label>
              <input type="text" value={fcTopicFilter} onChange={(e) => setFcTopicFilter(e.target.value)}
                placeholder="e.g. Biochemistry" className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300" />
              {allTopics && fcTopicFilter && (
                <div className="studola-card mt-1 max-h-40 overflow-y-auto border border-border rounded-xl bg-card shadow-sm">
                  {allTopics.filter((t: { id: number; name: string }) => t.name.toLowerCase().includes(fcTopicFilter.toLowerCase())).slice(0, 10).map((t: { id: number; name: string }) => (
                    <button key={t.id} onClick={() => setFcTopicFilter(t.name)} className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors">{t.name}</button>
                  ))}
                </div>
              )}
            </div>

            {selectedFcTopicId && (
              <div>
                <Button size="sm" variant="outline" onClick={() => setShowAddFc(!showAddFc)} className="gap-2 mb-3">
                  <Plus className="w-3.5 h-3.5" />{showAddFc ? "Cancel" : "Add Flashcard"}
                </Button>
                {showAddFc && (
                  <Card className="border-2 border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20">
                    <CardContent className="pt-4 space-y-3">
                      <p className="text-base font-semibold text-violet-800 dark:text-violet-300">New Flashcard</p>
                      <textarea value={addFcForm.front} onChange={(e) => setAddFcForm({ ...addFcForm, front: e.target.value })}
                        rows={2} className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" placeholder="Front (question/term)" />
                      <textarea value={addFcForm.back} onChange={(e) => setAddFcForm({ ...addFcForm, back: e.target.value })}
                        rows={2} className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" placeholder="Back (answer/definition)" />
                      <input type="text" value={addFcForm.hint} onChange={(e) => setAddFcForm({ ...addFcForm, hint: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card" placeholder="Hint (optional)" />
                      <div className="flex items-center gap-2">
                        <Image className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <input type="text" value={addFcForm.frontImageUrl} onChange={(e) => setAddFcForm({ ...addFcForm, frontImageUrl: e.target.value })}
                          className="flex-1 px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none bg-card" placeholder="Front image URL (optional)" />
                      </div>
                      <div className="flex items-center gap-2">
                        <Image className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <input type="text" value={addFcForm.backImageUrl} onChange={(e) => setAddFcForm({ ...addFcForm, backImageUrl: e.target.value })}
                          className="flex-1 px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none bg-card" placeholder="Back image URL (optional)" />
                      </div>
                      <Button size="sm" onClick={() => addFc.mutate({ topicId: selectedFcTopicId, ...addFcForm })} disabled={addFc.isPending || !addFcForm.front || !addFcForm.back}>
                        <Save className="w-3.5 h-3.5 mr-1" />{addFc.isPending ? "Saving..." : "Save Flashcard"}
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {fcLoading && <p className="text-base text-muted-foreground">Loading flashcards…</p>}
            {topicFlashcards && topicFlashcards.length === 0 && <p className="text-base text-muted-foreground">No flashcards found for this topic.</p>}
            {topicFlashcards && topicFlashcards.length > 0 && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">{topicFlashcards.length} flashcards</p>
                {topicFlashcards.map((fc: { id: number; topicId: number; front: string; back: string; hint: string | null; frontImageUrl: string | null; backImageUrl: string | null; topicName: string | null }) => (
                  <div key={fc.id} className="border border-border rounded-xl studola-card p-6 bg-muted/30">
                    {editingFc?.id === fc.id ? (
                      <div className="space-y-3">
                        <textarea value={fcEditForm.front} onChange={(e) => setFcEditForm({ ...fcEditForm, front: e.target.value })}
                          rows={2} className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" placeholder="Front" />
                        <textarea value={fcEditForm.back} onChange={(e) => setFcEditForm({ ...fcEditForm, back: e.target.value })}
                          rows={2} className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-card resize-none" placeholder="Back" />
                        <input type="text" value={fcEditForm.hint} onChange={(e) => setFcEditForm({ ...fcEditForm, hint: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none bg-card" placeholder="Hint" />
                        <input type="text" value={fcEditForm.frontImageUrl} onChange={(e) => setFcEditForm({ ...fcEditForm, frontImageUrl: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none bg-card" placeholder="Front image URL" />
                        <input type="text" value={fcEditForm.backImageUrl} onChange={(e) => setFcEditForm({ ...fcEditForm, backImageUrl: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-xl studola-card border border-border text-sm focus:outline-none bg-card" placeholder="Back image URL" />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => updateFc.mutate({ id: fc.id, ...fcEditForm })} disabled={updateFc.isPending}>
                            <Save className="w-3.5 h-3.5 mr-1" />{updateFc.isPending ? "Saving..." : "Save"}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingFc(null)}><X className="w-3.5 h-3.5 mr-1" />Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="grid grid-cols-2 gap-3 mb-2">
                          <div>
                            <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Front</p>
                            <p className="text-base text-foreground">{fc.front}</p>
                            {fc.frontImageUrl && <img src={fc.frontImageUrl} alt="front" className="mt-1 max-h-16 rounded-lg object-contain" />}
                          </div>
                          <div>
                            <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Back</p>
                            <p className="text-base text-foreground">{fc.back}</p>
                            {fc.backImageUrl && <img src={fc.backImageUrl} alt="back" className="mt-1 max-h-16 rounded-lg object-contain" />}
                          </div>
                        </div>
                        {fc.hint && <p className="text-sm text-muted-foreground mb-2">Hint: {fc.hint}</p>}
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => startEditFc(fc)}><Pencil className="w-3.5 h-3.5 mr-1" />Edit</Button>
                          {confirmDeleteFcId === fc.id ? (
                            <>
                              <Button size="sm" variant="destructive" onClick={() => deleteFc.mutate({ id: fc.id })} disabled={deleteFc.isPending}>
                                {deleteFc.isPending ? "Deleting..." : "Confirm Delete"}
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setConfirmDeleteFcId(null)}>Cancel</Button>
                            </>
                          ) : (
                            <Button size="sm" variant="outline" className="text-red-500 border-red-200 dark:border-red-700 hover:bg-red-50 dark:bg-red-900/20" onClick={() => setConfirmDeleteFcId(fc.id)}>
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
          </div>
        )}

        {/* ── CSV IMPORT TAB ── */}
        {activeTab === "csv" && (
          <div className="space-y-4">
            <Card className="border-2">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileText className="w-5 h-5 text-blue-500" />
                  CSV Import
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl studola-card px-4 py-3 text-base text-blue-800 dark:text-blue-300 space-y-1">
                  <p className="font-semibold">CSV Format</p>
                  <p>For questions: <code className="bg-blue-100 dark:bg-blue-900/30 px-1 rounded">type,topic,question,optionA,optionB,optionC,optionD,correctOption,explanation,difficulty</code></p>
                  <p>For flashcards: <code className="bg-blue-100 dark:bg-blue-900/30 px-1 rounded">type,topic,front,back,hint</code></p>
                  <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">Set <code className="bg-blue-100 dark:bg-blue-900/30 px-1 rounded">type</code> to <code>question</code> or <code>flashcard</code>. Topic name must match exactly.</p>
                </div>

                {/* File upload */}
                <div>
                  <input ref={csvFileRef} type="file" accept=".csv,.txt" onChange={handleCSVFile} className="hidden" />
                  <Button variant="outline" size="sm" onClick={() => csvFileRef.current?.click()} className="gap-2">
                    <Upload className="w-3.5 h-3.5" />Upload CSV File
                  </Button>
                </div>

                {/* Paste area */}
                <div>
                  <label className="text-sm font-semibold text-foreground block mb-1">Or paste CSV content</label>
                  <textarea value={csvText} onChange={(e) => handleCSVChange(e.target.value)}
                    rows={8} className="w-full px-3 py-2 rounded-xl studola-card border border-border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-300 bg-card resize-none"
                    placeholder={"type,topic,question,optionA,optionB,optionC,optionD,correctOption,explanation\nquestion,Biochemistry,What is ATP?,Energy currency,Protein,Lipid,DNA,A,ATP is the primary energy currency of the cell"} />
                </div>

                {/* Preview */}
                {csvPreview.length > 0 && (
                  <div>
                    <p className="text-base font-semibold text-foreground mb-2">Preview (first 5 rows)</p>
                    <div className="space-y-1.5">
                      {csvPreview.map((row, i) => (
                        <div key={i} className="flex items-center gap-3 bg-card border border-border rounded-lg px-3 py-2">
                          <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", row.type === "flashcard" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300" : "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300")}>
                            {row.type}
                          </span>
                          <span className="text-sm text-muted-foreground bg-slate-100 dark:bg-slate-800/50 px-2 py-0.5 rounded-full">{row.topicName || "no topic"}</span>
                          <p className="text-base text-foreground flex-1 truncate">{row.preview}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Button onClick={submitCSV} disabled={!csvText || importCSV.isPending} className="gap-2">
                  <Upload className="w-4 h-4" />
                  {importCSV.isPending ? "Importing…" : "Import All Rows"}
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── FLAGS TAB ── */}
        {activeTab === "flags" && (
          <div className="space-y-4">
            <Card className="border-2">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Flag className="w-5 h-5 text-red-500" />
                  Flagged Content
                  {openFlags && openFlags.length > 0 && (
                    <span className="ml-2 px-2 py-0.5 text-xs font-bold bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-700 rounded-full">
                      {openFlags.length} open
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {flagsLoading ? (
                  <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-red-400 border-t-transparent rounded-full animate-spin" /></div>
                ) : !openFlags || openFlags.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <CheckCircle className="w-10 h-10 mx-auto mb-3 text-green-400" />
                    <p className="font-semibold">No open flags</p>
                    <p className="text-base mt-1">All content has been reviewed.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(openFlags as Array<{ id: number; contentType: string; contentId: number; reason: string; createdAt: Date | number; reporterName?: string | null }>).map((flag) => (
                      <div key={flag.id} className="flex items-start gap-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl studola-card">
                        <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 flex items-center justify-center flex-shrink-0">
                          <Flag className="w-4 h-4 text-red-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full border",
                              flag.contentType === "flashcard" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700" : "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700"
                            )}>{flag.contentType}</span>
                            <span className="text-sm text-muted-foreground">ID #{flag.contentId}</span>
                            <span className="text-sm text-muted-foreground ml-auto">{new Date(flag.createdAt as number).toLocaleDateString()}</span>
                          </div>
                          <p className="text-base text-foreground font-medium">{flag.reason}</p>
                          {flag.reporterName && <p className="text-sm text-muted-foreground mt-0.5">Reported by {flag.reporterName}</p>}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => resolveFlag.mutate({ flagId: flag.id, action: "resolved" })}
                          disabled={resolveFlag.isPending}
                          className="flex-shrink-0 border-green-300 dark:border-green-700 text-green-700 dark:text-green-400 hover:bg-green-50 dark:bg-green-900/20"
                        >
                          <CheckCircle className="w-3.5 h-3.5 mr-1" /> Resolve
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── FEEDBACK TAB ── */}
        {activeTab === "feedback" && (
          <FeedbackAdminTab isAdmin={isAdmin} />
        )}

        {/* ── CHANGELOG TAB ── */}
        {activeTab === "changelog" && (
          <ChangelogAdminTab isAdmin={isAdmin} />
        )}

        {/* ── COMMUNITY QUESTIONS TAB ── */}
        {activeTab === "community" && (
          <CommunityQuestionsAdminTab isAdmin={isAdmin} />
        )}
      </div>
    </AppLayout>
  );
}

// ── Feedback Admin Tab ────────────────────────────────────────────────────────
function FeedbackAdminTab({ isAdmin }: { isAdmin: boolean }) {
  const utils = trpc.useUtils();
  const { data: feedbackList, isLoading } = trpc.feedback.list.useQuery(undefined, { enabled: isAdmin });
  const updateStatus = trpc.feedback.updateStatus.useMutation({
    onSuccess: () => { toast.success("Status updated!"); utils.feedback.list.invalidate(); },
    onError: (err) => toast.error(err.message),
  });
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [noteMap, setNoteMap] = useState<Record<number, string>>({});

  const ratingEmoji = (r: number) => ["1/5", "2/5", "3/5", "4/5", "5/5"][r - 1] ?? "";
  const statusColor = (s: string) =>
    s === "new" ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-700" :
    s === "reviewed" ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 border-yellow-200" :
    "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-700";

  return (
    <div className="space-y-4">
      <Card className="border-2">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageSquare className="w-5 h-5 text-violet-500" />
            Beta Feedback
            {feedbackList && feedbackList.length > 0 && (
              <span className="ml-2 px-2 py-0.5 text-xs font-bold bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 rounded-full">
                {feedbackList.filter((f: { status: string }) => f.status === "new").length} new
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" /></div>
          ) : !feedbackList || feedbackList.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <MessageSquare className="w-10 h-10 mx-auto mb-3 text-violet-300" />
              <p className="font-semibold">No feedback yet</p>
              <p className="text-base mt-1">Beta users haven't submitted any feedback.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(feedbackList as Array<{ id: number; rating: number; category: string; message: string; page: string | null; status: string; adminNote: string | null; createdAt: Date | number; userName?: string | null }>).map((fb) => (
                <div key={fb.id} className="border border-border rounded-xl studola-card overflow-hidden">
                  <div
                    className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => setExpandedId(expandedId === fb.id ? null : fb.id)}
                  >
                    <span className="text-xl">{ratingEmoji(fb.rating)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full border", statusColor(fb.status))}>{fb.status}</span>
                        <span className="text-sm text-muted-foreground capitalize">{fb.category}</span>
                        {fb.page && <span className="text-sm text-muted-foreground">on {fb.page}</span>}
                        <span className="text-sm text-muted-foreground ml-auto">{new Date(fb.createdAt as number).toLocaleDateString()}</span>
                      </div>
                      <p className="text-base text-foreground mt-1 truncate">{fb.message}</p>
                    </div>
                    {expandedId === fb.id ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                  </div>
                  {expandedId === fb.id && (
                    <div className="border-t border-border p-6 bg-muted/30 space-y-3">
                      <p className="text-base text-foreground whitespace-pre-wrap">{fb.message}</p>
                      {fb.userName && <p className="text-sm text-muted-foreground">From: {fb.userName}</p>}
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Admin Note</label>
                        <textarea
                          className="mt-1 w-full px-3 py-2 rounded-xl studola-card border border-border bg-background text-base text-foreground resize-none focus:outline-none focus:ring-2 focus:ring-primary/50"
                          rows={2}
                          placeholder="Internal note…"
                          value={noteMap[fb.id] ?? (fb.adminNote ?? "")}
                          onChange={(e) => setNoteMap((m) => ({ ...m, [fb.id]: e.target.value }))}
                        />
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {(["new", "reviewed", "resolved"] as const).map((s) => (
                          <Button
                            key={s}
                            size="sm"
                            variant={fb.status === s ? "default" : "outline"}
                            onClick={() => updateStatus.mutate({ id: fb.id, status: s, adminNote: noteMap[fb.id] ?? fb.adminNote })}
                            disabled={updateStatus.isPending}
                            className="capitalize"
                          >
                            {s}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Changelog Admin Tab ───────────────────────────────────────────────────────
function ChangelogAdminTab({ isAdmin }: { isAdmin: boolean }) {
  const utils = trpc.useUtils();
  const { data: entries, isLoading } = trpc.changelog.list.useQuery(undefined, { enabled: isAdmin });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", type: "feature" as "feature" | "improvement" | "fix" | "announcement" });

  const createEntry = trpc.changelog.create.useMutation({
    onSuccess: () => {
      toast.success("Changelog entry published!");
      utils.changelog.list.invalidate();
      setShowForm(false);
      setForm({ title: "", body: "", type: "feature" });
    },
    onError: (err) => toast.error(err.message),
  });

  const typeColor = (t: string) =>
    t === "feature" ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-700" :
    t === "improvement" ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700" :
    t === "fix" ? "bg-orange-100 dark:bg-orange-900/30 text-orange-700 border-orange-200 dark:border-orange-700" :
    "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700";

  return (
    <div className="space-y-4">
      <Card className="border-2">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bell className="w-5 h-5 text-blue-500" />
              Changelog Entries
            </CardTitle>
            <Button size="sm" onClick={() => setShowForm(!showForm)} className="gap-1.5">
              <Plus className="w-4 h-4" />
              New Entry
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Create form */}
          {showForm && (
            <div className="border border-border rounded-xl studola-card p-6 bg-muted/30 space-y-3">
              <h3 className="text-base font-bold text-foreground">New Changelog Entry</h3>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Type</label>
                <div className="flex gap-2 mt-1 flex-wrap">
                  {(["feature", "improvement", "fix", "announcement"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setForm((f) => ({ ...f, type: t }))}
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-semibold border capitalize transition-all",
                        form.type === t ? typeColor(t) : "bg-muted text-muted-foreground border-border"
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Title</label>
                <input
                  className="mt-1 w-full px-3 py-2 rounded-xl studola-card border border-border bg-background text-base text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  placeholder="What changed?"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Description</label>
                <textarea
                  className="mt-1 w-full px-3 py-2 rounded-xl studola-card border border-border bg-background text-base text-foreground resize-none focus:outline-none focus:ring-2 focus:ring-primary/50"
                  rows={3}
                  placeholder="Describe the change in detail…"
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button
                  size="sm"
                  onClick={() => createEntry.mutate(form)}
                  disabled={createEntry.isPending || !form.title.trim() || !form.body.trim()}
                >
                  {createEntry.isPending ? "Publishing…" : "Publish"}
                </Button>
              </div>
            </div>
          )}

          {/* Entry list */}
          {isLoading ? (
            <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" /></div>
          ) : !entries || entries.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Bell className="w-10 h-10 mx-auto mb-3 text-blue-300" />
              <p className="font-semibold">No changelog entries yet</p>
              <p className="text-base mt-1">Click "New Entry" to publish your first update.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(entries as Array<{ id: number; title: string; body: string; type: string; publishedAt: Date | number }>).map((entry) => (
                <div key={entry.id} className="border border-border rounded-xl studola-card p-6">
                  <div className="flex items-start gap-3">
                    <span className={cn("text-sm font-bold px-2 py-0.5 rounded-full border capitalize flex-shrink-0 mt-0.5", typeColor(entry.type))}>{entry.type}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-bold text-foreground">{entry.title}</p>
                      <p className="text-sm text-muted-foreground mt-0.5">{new Date(entry.publishedAt as number).toLocaleDateString()}</p>
                      <p className="text-base text-muted-foreground mt-1 line-clamp-2">{entry.body}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Community Questions Admin Tab ─────────────────────────────────────────────
function CommunityQuestionsAdminTab({ isAdmin }: { isAdmin: boolean }) {
  const utils = trpc.useUtils();
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A" as "A"|"B"|"C"|"D", explanation: "", tags: "" });

  const { data: questions = [], isLoading } = trpc.communityQuestions.adminList.useQuery(
    { status: statusFilter },
    { enabled: isAdmin }
  );

  const reviewMut = trpc.communityQuestions.review.useMutation({
    onSuccess: (_, vars) => {
      toast.success(vars.action === "approve" ? "Question approved!" : "Question rejected.");
      utils.communityQuestions.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const statusCounts = {
    pending: questions.length,
  };

  return (
    <div className="space-y-4">
      <Card className="border-2">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-violet-500" />
              Community Question Bank
            </CardTitle>
            <div className="flex gap-1">
              {(["pending", "approved", "rejected"] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors",
                    statusFilter === s
                      ? s === "pending" ? "bg-yellow-500 text-white" : s === "approved" ? "bg-green-500 text-white" : "bg-red-500 text-white"
                      : "bg-slate-100 dark:bg-slate-800/50 text-slate-500 hover:bg-slate-200"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-base text-muted-foreground text-center py-8">Loading questions...</p>
          ) : questions.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle className="w-10 h-10 text-green-400 mx-auto mb-3" />
              <p className="text-base font-medium text-muted-foreground">No {statusFilter} questions</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(questions as Array<{
                id: number;
                question: string;
                optionA: string;
                optionB: string;
                optionC: string;
                optionD: string;
                correctOption: string;
                explanation: string | null;
                status: string;
                upvotes: number;
                downvotes: number;
                submitterName: string | null;
                submitterUsername: string | null;
                topicName: string | null;
                createdAt: Date | number;
              }>).map((q) => {
                const isExpanded = expandedId === q.id;
                const isEditing = editingId === q.id;
                return (
                  <div key={q.id} className="border rounded-xl studola-card overflow-hidden">
                    {/* Question header */}
                    <div
                      className="flex items-start gap-3 p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => setExpandedId(isExpanded ? null : q.id)}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          {q.topicName && (
                            <span className="text-xs bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 px-2 py-0.5 rounded-full font-medium">{q.topicName}</span>
                          )}
                          <span className="text-sm text-muted-foreground">
                            by {q.submitterName ?? q.submitterUsername ?? "Unknown"}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {new Date(q.createdAt as number).toLocaleDateString()}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                            <ThumbsUp className="w-3 h-3" />{q.upvotes}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-red-500">
                            <ThumbsDown className="w-3 h-3" />{q.downvotes}
                          </span>
                        </div>
                        <p className="text-base font-medium text-foreground line-clamp-2">{q.question}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {statusFilter === "pending" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs border-green-300 dark:border-green-700 text-green-700 dark:text-green-400 hover:bg-green-50 dark:bg-green-900/20"
                              onClick={(e) => { e.stopPropagation(); reviewMut.mutate({ questionId: q.id, action: "approve" }); }}
                              disabled={reviewMut.isPending}
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-1" />Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20"
                              onClick={(e) => { e.stopPropagation(); reviewMut.mutate({ questionId: q.id, action: "reject" }); }}
                              disabled={reviewMut.isPending}
                            >
                              <X className="w-3.5 h-3.5 mr-1" />Reject
                            </Button>
                          </>
                        )}
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </div>

                    {/* Expanded detail */}
                    {isExpanded && (
                      <div className="border-t bg-muted/30 p-6 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(["A", "B", "C", "D"] as const).map((letter) => {
                            const optKey = `option${letter}` as "optionA" | "optionB" | "optionC" | "optionD";
                            const isCorrect = q.correctOption === letter;
                            return (
                              <div key={letter} className={cn(
                                "flex items-start gap-2 p-2 rounded-lg text-sm",
                                isCorrect ? "bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 text-green-800 dark:text-green-300 font-medium" : "bg-card border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                              )}>
                                <span className="font-bold shrink-0">{letter}.</span>
                                <span>{q[optKey]}</span>
                                {isCorrect && <CheckCircle className="w-3.5 h-3.5 ml-auto shrink-0 text-green-600 dark:text-green-400" />}
                              </div>
                            );
                          })}
                        </div>
                        {q.explanation && (
                          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-3">
                            <p className="text-sm font-semibold text-blue-700 dark:text-blue-400 mb-1">Explanation</p>
                            <p className="text-base text-blue-800 dark:text-blue-300">{q.explanation}</p>
                          </div>
                        )}
                        {statusFilter === "approved" && (
                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20"
                              onClick={() => reviewMut.mutate({ questionId: q.id, action: "reject" })}
                              disabled={reviewMut.isPending}
                            >
                              <X className="w-3.5 h-3.5 mr-1" />Revoke Approval
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

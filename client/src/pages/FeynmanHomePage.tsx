import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, ChevronRight, Loader2, Search, ChevronDown, ChevronUp, Brain, BookOpen } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/_core/hooks/useAuth";

// ─── Class-track Feynman: user's custom decks as topics ───────────────────────
function ClassFeynmanHome() {
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: decks, isLoading } = trpc.customDecks.list.useQuery();

  const filtered = useMemo(() => {
    if (!decks) return [];
    if (!searchQuery.trim()) return decks;
    const q = searchQuery.toLowerCase();
    return decks.filter((d) => d.title.toLowerCase().includes(q));
  }, [decks, searchQuery]);

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold tracking-tight flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-amber-400" />
              Feynman Mode
            </h1>
            <p className="text-muted-foreground text-base mt-1">
              Pick one of your study decks and explain it in plain English. The AI scores your understanding and reveals gaps.
            </p>
          </div>
        </div>

        <Card className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/40">
          <CardContent className="py-4 px-5">
            <p className="text-base font-semibold text-amber-800 dark:text-amber-300 mb-1">How Feynman Mode works</p>
            <ol className="text-base text-amber-700 dark:text-amber-400 space-y-0.5 list-decimal list-inside">
              <li>Choose one of your decks below</li>
              <li>Write a plain-English explanation of the topic as if teaching a 10-year-old</li>
              <li>The AI scores your explanation 0–100 and highlights knowledge gaps</li>
              <li>Earn up to +40 XP per attempt</li>
            </ol>
          </CardContent>
        </Card>

        {!isLoading && decks && decks.length > 0 && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search your decks…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl studola-card border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
            />
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : !decks || decks.length === 0 ? (
          <div className="studola-card rounded-xl border border-border bg-card p-8 text-center">
            <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Brain className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-display font-700 text-foreground mb-2">No decks yet</h3>
            <p className="text-base text-muted-foreground mb-5 max-w-sm mx-auto">
              Upload your class notes or materials to generate flashcard decks, then come back here to test your understanding with Feynman Mode.
            </p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => navigate("/ai-study-hub")}>
                <BookOpen className="w-4 h-4 mr-2" />Generate a Deck
              </Button>
              <Button variant="outline" onClick={() => navigate("/custom-decks")}>My Decks</Button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Search className="w-8 h-8 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No decks match "{searchQuery}"</p>
            <button onClick={() => setSearchQuery("")} className="text-sm text-primary hover:underline mt-1">Clear search</button>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((deck) => (
              <button
                key={deck.id}
                onClick={() => navigate(`/feynman/deck/${deck.id}`)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl studola-card border border-border hover:border-primary/30 hover:bg-primary/5 transition-colors text-left group"
              >
                <div>
                  <p className="font-medium text-base text-foreground group-hover:text-primary">{deck.title}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{deck.cardCount} cards</p>
                </div>
                <div className="flex items-center gap-2">
                  {deck.masteryPct > 0 && (
                    <Badge variant="outline" className="text-xs">{deck.masteryPct}% mastered</Badge>
                  )}
                  <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

// ─── Exam-track Feynman: system topics ────────────────────────────────────────
function ExamFeynmanHome() {
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());
  const { user } = useAuth();

  const { data: allTopicsRaw, isLoading } = trpc.topics.listAll.useQuery();
  const { data: feynmanHistoryData } = trpc.feynmanHistory.mine.useQuery();
  const feynmanHistory: Array<{ topicId: number; aiScore: number | null }> = feynmanHistoryData ?? [];

  const bestScoreByTopic = useMemo(() => {
    const map = new Map<number, number>();
    for (const attempt of feynmanHistory) {
      const existing = map.get(attempt.topicId);
      if (attempt.aiScore != null && (existing == null || attempt.aiScore > existing)) {
        map.set(attempt.topicId, attempt.aiScore);
      }
    }
    return map;
  }, [feynmanHistory]);

  const allTopics = useMemo(() => (allTopicsRaw ?? []).map((t) => ({
    ...t,
    bestScore: bestScoreByTopic.get(t.id) ?? null,
  })), [allTopicsRaw, bestScoreByTopic]);

  const filteredTopics = useMemo(() => {
    if (!searchQuery.trim()) return allTopics;
    const q = searchQuery.toLowerCase();
    return allTopics.filter((t) => t.name.toLowerCase().includes(q) || (t.subjectName ?? "").toLowerCase().includes(q));
  }, [allTopics, searchQuery]);

  type TopicWithScore = { id: number; name: string; subjectId: number; subjectName: string | null; bestScore: number | null };
  const groupedBySubject = useMemo((): [string, TopicWithScore[]][] => {
    const groups: Record<string, TopicWithScore[]> = {};
    for (const topic of filteredTopics) {
      const subject = topic.subjectName ?? "General";
      if (!groups[subject]) groups[subject] = [];
      groups[subject].push(topic);
    }
    for (const subject of Object.keys(groups)) {
      groups[subject].sort((a: TopicWithScore, b: TopicWithScore) => {
        if (a.bestScore == null && b.bestScore == null) return 0;
        if (a.bestScore == null) return -1;
        if (b.bestScore == null) return 1;
        return a.bestScore - b.bestScore;
      });
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredTopics]);

  const toggleSubject = (subject: string) => {
    setExpandedSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(subject)) next.delete(subject);
      else next.add(subject);
      return next;
    });
  };

  const getScoreBadge = (score: number | null) => {
    if (score == null) return <Badge variant="outline" className="text-xs text-muted-foreground">Not tried</Badge>;
    if (score >= 80) return <Badge className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-700 text-xs">{score}/100</Badge>;
    if (score >= 60) return <Badge className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-700 text-xs">{score}/100</Badge>;
    return <Badge className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-700 text-xs">{score}/100</Badge>;
  };

  const totalAttempted = feynmanHistory.length;
  const totalTopics = allTopics.length;

  // Determine exam slug for "Study a Topic First" CTA
  const studyGoal = (user as any)?.studyGoal as string | undefined;
  const examSlug = (studyGoal === "step2_prep" || studyGoal === "med_student_classes") ? "usmle-step-2-ck" : "mcat";

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold tracking-tight flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-amber-400" />
              Feynman Mode
            </h1>
            <p className="text-muted-foreground text-base mt-1">
              Pick a topic and explain it in plain English. The AI scores your explanation and reveals knowledge gaps.
            </p>
          </div>
          {totalAttempted > 0 && (
            <div className="text-right flex-shrink-0">
              <p className="text-2xl font-black text-primary">{totalAttempted}</p>
              <p className="text-sm text-muted-foreground">of {totalTopics} tried</p>
            </div>
          )}
        </div>

        <Card className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/40">
          <CardContent className="py-4 px-5">
            <p className="text-base font-semibold text-amber-800 dark:text-amber-300 mb-1">How Feynman Mode works</p>
            <ol className="text-base text-amber-700 dark:text-amber-400 space-y-0.5 list-decimal list-inside">
              <li>Choose a topic below</li>
              <li>Write a plain-English explanation as if teaching a 10-year-old</li>
              <li>The AI scores your explanation 0–100 and highlights knowledge gaps</li>
              <li>Earn up to +40 XP per attempt</li>
            </ol>
          </CardContent>
        </Card>

        {!isLoading && allTopics.length > 0 && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search topics or subjects…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl studola-card border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
            />
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : allTopics.length === 0 ? (
          <div className="studola-card rounded-xl border border-border bg-card p-8 text-center">
            <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Brain className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-display font-700 text-foreground mb-2">Feynman Mode unlocks after your first study session</h3>
            <p className="text-base text-muted-foreground mb-5 max-w-sm mx-auto">Study at least one topic to start teaching it back — the best way to find gaps in your knowledge.</p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => navigate(`/exam/${examSlug}`)}>Study a Topic First</Button>
              <Button variant="outline" onClick={() => navigate("/dashboard")}>Back to Dashboard</Button>
            </div>
          </div>
        ) : filteredTopics.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Search className="w-8 h-8 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No topics match "{searchQuery}"</p>
            <button onClick={() => setSearchQuery("")} className="text-sm text-primary hover:underline mt-1">Clear search</button>
          </div>
        ) : searchQuery ? (
          <div className="space-y-2">
            {filteredTopics.map((topic) => (
              <button
                key={topic.id}
                onClick={() => navigate(`/feynman/${topic.id}`)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl studola-card border border-border hover:border-primary/30 hover:bg-primary/5 transition-colors text-left group"
              >
                <div>
                  <p className="font-medium text-base text-foreground group-hover:text-primary">{topic.name}</p>
                  {topic.subjectName && <p className="text-sm text-muted-foreground mt-0.5">{topic.subjectName}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {getScoreBadge(topic.bestScore)}
                  <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary" />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {groupedBySubject.map(([subject, topics]) => {
              const isExpanded = expandedSubjects.has(subject);
              const attempted = topics.filter((t) => t.bestScore != null).length;
              const avgScore = attempted > 0
                ? Math.round(topics.filter((t) => t.bestScore != null).reduce((sum, t) => sum + (t.bestScore ?? 0), 0) / attempted)
                : null;
              return (
                <div key={subject} className="border border-border rounded-xl studola-card overflow-hidden">
                  <button
                    onClick={() => toggleSubject(subject)}
                    className={cn(
                      "w-full flex items-center justify-between px-4 py-3.5 text-left transition-colors",
                      isExpanded ? "bg-primary/5 border-b border-border" : "bg-card hover:bg-muted/30"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="font-semibold text-base text-foreground">{subject}</p>
                        <p className="text-sm text-muted-foreground">{topics.length} topics · {attempted} attempted</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {avgScore != null && (
                        <span className={cn(
                          "text-xs font-bold px-2 py-0.5 rounded-full",
                          avgScore >= 80 ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" : avgScore >= 60 ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400" : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
                        )}>{avgScore}% avg</span>
                      )}
                      {attempted > 0 && (
                        <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${(attempted / topics.length) * 100}%` }} />
                        </div>
                      )}
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="divide-y divide-border">
                      {topics.map((topic) => (
                        <button
                          key={topic.id}
                          onClick={() => navigate(`/feynman/${topic.id}`)}
                          className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors group"
                        >
                          <p className="font-medium text-base text-foreground group-hover:text-primary">{topic.name}</p>
                          <div className="flex items-center gap-2">
                            {getScoreBadge(topic.bestScore)}
                            <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

// ─── Main export: route to correct version based on studyGoal ─────────────────
export default function FeynmanHomePage() {
  usePageTitle("Feynman Mode");
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <AppLayout>
        <div className="flex justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  const studyGoal = (user as any)?.studyGoal as string | undefined;
  const isClassTrack = studyGoal === "premed_classes" || studyGoal === "med_student_classes";

  if (isClassTrack) return <ClassFeynmanHome />;
  return <ExamFeynmanHome />;
}

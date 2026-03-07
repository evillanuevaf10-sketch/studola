import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, ChevronRight, Loader2, Search, ChevronDown, ChevronUp, Brain } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";

export default function FeynmanHomePage() {
  usePageTitle("Feynman Mode");
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());

  // Get all topics
  const { data: allTopicsRaw, isLoading } = trpc.topics.listAll.useQuery();
  // Fetch user's full Feynman history to show scores on each topic
  const { data: feynmanHistoryData } = trpc.feynmanHistory.mine.useQuery();
  const feynmanHistory: Array<{ topicId: number; aiScore: number | null }> = feynmanHistoryData ?? [];

  // Build a map of topicId → best Feynman score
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

  // Filter by search query
  const filteredTopics = useMemo(() => {
    if (!searchQuery.trim()) return allTopics;
    const q = searchQuery.toLowerCase();
    return allTopics.filter((t) => t.name.toLowerCase().includes(q) || (t.subjectName ?? "").toLowerCase().includes(q));
  }, [allTopics, searchQuery]);

  // Group by subject
  type TopicWithScore = { id: number; name: string; subjectId: number; subjectName: string | null; bestScore: number | null };
  const groupedBySubject = useMemo((): [string, TopicWithScore[]][] => {
    const groups: Record<string, TopicWithScore[]> = {};
    for (const topic of filteredTopics) {
      const subject = topic.subjectName ?? "General";
      if (!groups[subject]) groups[subject] = [];
      groups[subject].push(topic);
    }
    // Sort within each group: low scores first, then never-attempted, then high scores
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
    if (score >= 80) return <Badge className="bg-green-100 text-green-700 border-green-200 text-xs">{score}/100</Badge>;
    if (score >= 60) return <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-xs">{score}/100</Badge>;
    return <Badge className="bg-red-100 text-red-700 border-red-200 text-xs">{score}/100</Badge>;
  };

  const totalAttempted = feynmanHistory.length;
  const totalTopics = allTopics.length;

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-amber-400" />
              Feynman Mode
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Pick a topic and explain it in plain English. The AI scores your explanation and reveals knowledge gaps.
            </p>
          </div>
          {totalAttempted > 0 && (
            <div className="text-right flex-shrink-0">
              <p className="text-2xl font-black text-teal-600">{totalAttempted}</p>
              <p className="text-xs text-muted-foreground">of {totalTopics} tried</p>
            </div>
          )}
        </div>

        {/* How it works */}
        <Card className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/40">
          <CardContent className="py-4 px-5">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">How Feynman Mode works</p>
            <ol className="text-sm text-amber-700 dark:text-amber-400 space-y-0.5 list-decimal list-inside">
              <li>Choose a topic below</li>
              <li>Write a plain-English explanation as if teaching a 10-year-old</li>
              <li>The AI scores your explanation 0–100 and highlights knowledge gaps</li>
              <li>Earn up to +40 XP per attempt</li>
            </ol>
          </CardContent>
        </Card>

        {/* Search */}
        {!isLoading && allTopics.length > 0 && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search topics or subjects…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-400 transition-colors"
            />
          </div>
        )}

        {/* Topic list */}
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
          </div>
        ) : allTopics.length === 0 ? (
          <div className="rounded-xl border border-teal-200 bg-gradient-to-br from-teal-50 to-cyan-50 dark:from-teal-900/20 dark:to-cyan-900/20 p-8 text-center">
            <div className="w-16 h-16 rounded-xl bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center mx-auto mb-4">
              <Brain className="w-8 h-8 text-teal-600" />
            </div>
            <h3 className="text-lg font-bold text-teal-900 dark:text-teal-100 mb-2">Feynman Mode unlocks after your first study session</h3>
            <p className="text-sm text-teal-700 dark:text-teal-300 mb-5 max-w-sm mx-auto">Study at least one topic to start teaching it back — the best way to find gaps in your knowledge.</p>
            <div className="flex flex-wrap gap-2 justify-center">
              <Button className="bg-teal-600 hover:bg-teal-700 text-white" onClick={() => navigate("/exam/mcat")}>Study a Topic First</Button>
              <Button variant="outline" className="border-teal-300 text-teal-700 hover:bg-teal-50" onClick={() => navigate("/dashboard")}>Back to Dashboard</Button>
            </div>
          </div>
        ) : filteredTopics.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Search className="w-8 h-8 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No topics match "{searchQuery}"</p>
            <button onClick={() => setSearchQuery("")} className="text-sm text-teal-600 hover:underline mt-1">Clear search</button>
          </div>
        ) : searchQuery ? (
          // Flat list when searching
          <div className="space-y-2">
            {filteredTopics.map((topic) => (
              <button
                key={topic.id}
                onClick={() => navigate(`/feynman/${topic.id}`)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl border border-border hover:border-teal-300 hover:bg-teal-50/40 dark:hover:bg-teal-900/20 transition-colors text-left group"
              >
                <div>
                  <p className="font-medium text-sm text-foreground group-hover:text-teal-700 dark:group-hover:text-teal-400">{topic.name}</p>
                  {topic.subjectName && <p className="text-xs text-muted-foreground mt-0.5">{topic.subjectName}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {getScoreBadge(topic.bestScore)}
                  <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-teal-500" />
                </div>
              </button>
            ))}
          </div>
        ) : (
          // Grouped by subject
          <div className="space-y-3">
            {groupedBySubject.map(([subject, topics]) => {
              const isExpanded = expandedSubjects.has(subject);
              const attempted = topics.filter((t) => t.bestScore != null).length;
              const avgScore = attempted > 0
                ? Math.round(topics.filter((t) => t.bestScore != null).reduce((sum, t) => sum + (t.bestScore ?? 0), 0) / attempted)
                : null;
              return (
                <div key={subject} className="border border-border rounded-xl overflow-hidden">
                  <button
                    onClick={() => toggleSubject(subject)}
                    className={cn(
                      "w-full flex items-center justify-between px-4 py-3.5 text-left transition-colors",
                      isExpanded ? "bg-teal-50 dark:bg-teal-900/20 border-b border-border" : "bg-card hover:bg-muted/30"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="font-semibold text-sm text-foreground">{subject}</p>
                        <p className="text-xs text-muted-foreground">{topics.length} topics · {attempted} attempted</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {avgScore != null && (
                        <span className={cn(
                          "text-xs font-bold px-2 py-0.5 rounded-full",
                          avgScore >= 80 ? "bg-green-100 text-green-700" : avgScore >= 60 ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                        )}>{avgScore}% avg</span>
                      )}
                      {attempted > 0 && (
                        <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div className="h-full bg-teal-500 rounded-full" style={{ width: `${(attempted / topics.length) * 100}%` }} />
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
                          <p className="font-medium text-sm text-foreground group-hover:text-teal-700 dark:group-hover:text-teal-400">{topic.name}</p>
                          <div className="flex items-center gap-2">
                            {getScoreBadge(topic.bestScore)}
                            <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-teal-500" />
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

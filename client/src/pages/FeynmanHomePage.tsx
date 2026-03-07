import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, ChevronRight, Loader2, BookOpen } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function FeynmanHomePage() {
  usePageTitle("Feynman Mode");
  const [, navigate] = useLocation();

  // Get all topics
  const { data: allTopicsRaw, isLoading } = trpc.topics.listAll.useQuery();
  // Fetch user's full Feynman history to show scores on each topic
  const { data: feynmanHistoryData } = trpc.feynmanHistory.mine.useQuery();
  const feynmanHistory: Array<{ topicId: number; aiScore: number | null }> = feynmanHistoryData ?? [];

  // Build a map of topicId → best Feynman score
  const bestScoreByTopic = new Map<number, number>();
  if (feynmanHistory) {
    for (const attempt of feynmanHistory) {
      const existing = bestScoreByTopic.get(attempt.topicId);
      if (attempt.aiScore != null && (existing == null || attempt.aiScore > existing)) {
        bestScoreByTopic.set(attempt.topicId, attempt.aiScore);
      }
    }
  }

  const allTopics = (allTopicsRaw ?? []).map((t) => ({
    ...t,
    bestScore: bestScoreByTopic.get(t.id) ?? null,
  }));

  // Sort: topics with low scores first, then never-attempted, then high scores
  const sorted = [...allTopics].sort((a, b) => {
    if (a.bestScore == null && b.bestScore == null) return 0;
    if (a.bestScore == null) return -1; // never attempted → top
    if (b.bestScore == null) return 1;
    return a.bestScore - b.bestScore; // lowest score first
  });

  const getScoreBadge = (score: number | null) => {
    if (score == null) return <Badge variant="outline" className="text-gray-400 text-xs">Not tried</Badge>;
    if (score >= 80) return <Badge className="bg-green-100 text-green-700 text-xs">{score}/100</Badge>;
    if (score >= 60) return <Badge className="bg-amber-100 text-amber-700 text-xs">{score}/100</Badge>;
    return <Badge className="bg-red-100 text-red-700 text-xs">{score}/100</Badge>;
  };

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Lightbulb className="w-6 h-6 text-amber-400" />
            Feynman Mode
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Pick a topic and explain it in plain English. An AI will score your explanation and reveal gaps in your understanding.
          </p>
        </div>

        {/* How it works */}
        <Card className="bg-amber-50 border-amber-200">
          <CardContent className="py-4 px-5">
            <p className="text-sm font-semibold text-amber-800 mb-1">How Feynman Mode works</p>
            <ol className="text-sm text-amber-700 space-y-0.5 list-decimal list-inside">
              <li>Choose a topic below</li>
              <li>Write a plain-English explanation as if teaching a 10-year-old</li>
              <li>The AI scores your explanation 0–100 and highlights knowledge gaps</li>
              <li>Earn up to +40 XP per attempt</li>
            </ol>
          </CardContent>
        </Card>

        {/* Topic list */}
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
          </div>
        ) : sorted.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <BookOpen className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">No topics found. Start studying to unlock Feynman Mode.</p>
              <Button className="mt-4" onClick={() => navigate("/exam/mcat")}>Browse Topics</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {sorted.map((topic) => (
              <button
                key={topic.id}
                onClick={() => navigate(`/feynman/${topic.id}`)}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl border border-gray-200 hover:border-teal-300 hover:bg-teal-50/40 transition-colors text-left group"
              >
                <div>
                  <p className="font-medium text-sm text-gray-800 group-hover:text-teal-700">{topic.name}</p>

                </div>
                <div className="flex items-center gap-2">
                  {getScoreBadge(topic.bestScore)}
                  <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-teal-500" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

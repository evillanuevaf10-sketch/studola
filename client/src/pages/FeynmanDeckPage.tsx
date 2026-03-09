import React, { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Brain, Zap, CheckCircle2, AlertTriangle, RotateCcw, Loader2 } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

function ScoreRing({ score }: { score: number }) {
  const r = 45;
  const circ = 2 * Math.PI * r;
  const pct = score / 100;
  const color = score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div className="relative w-28 h-28 mx-auto">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
        <circle
          cx="50" cy="50" r={r} fill="none"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          strokeLinecap="round"
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-black" style={{ color }}>{score}</span>
        <span className="text-sm text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

export default function FeynmanDeckPage() {
  const { deckId: deckIdStr } = useParams<{ deckId: string }>();
  const deckId = parseInt(deckIdStr);
  const [, navigate] = useLocation();
  usePageTitle("Feynman Mode");

  const [response, setResponse] = useState("");
  const [result, setResult] = useState<{
    aiScore: number;
    aiFeedback: string;
    gaps: string[];
    xpAwarded: number;
  } | null>(null);

  const { data: deck, isLoading } = trpc.customDecks.get.useQuery({ deckId });

  const submitFeynman = trpc.feynman.submitFreeform.useMutation({
    onSuccess: (data) => {
      setResult(data);
    },
    onError: () => toast.error("Failed to submit — please try again"),
  });

  const handleSubmit = () => {
    if (!response.trim() || response.trim().length < 20) {
      toast.error("Write at least a sentence or two before submitting.");
      return;
    }
    submitFeynman.mutate({ topicName: deck?.title ?? `Deck ${deckId}`, response: response.trim() });
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  if (!deck) {
    return (
      <AppLayout>
        <div className="container py-8 text-center">
          <p className="text-muted-foreground">Deck not found.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/feynman")}>Back</Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/feynman")}>
            <ArrowLeft className="w-4 h-4 mr-1" />Feynman Mode
          </Button>
        </div>

        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">{deck.title}</h1>
          <p className="text-base text-muted-foreground mt-1">
            Explain this topic as if you're teaching it to someone who has never heard of it. The simpler and clearer, the better.
          </p>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="secondary">{deck.cards.length} cards in deck</Badge>
          </div>
        </div>

        {/* Hint: show a few card fronts to jog memory */}
        {deck.cards.length > 0 && (
          <div className="bg-muted/40 rounded-xl medola-card p-6 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Key concepts in this deck</p>
            <div className="flex flex-wrap gap-2">
              {deck.cards.slice(0, 6).map((c) => (
                <span key={c.id} className="text-sm bg-background border border-border rounded-lg px-2.5 py-1 text-foreground">
                  {c.front.length > 40 ? c.front.slice(0, 40) + "…" : c.front}
                </span>
              ))}
              {deck.cards.length > 6 && (
                <span className="text-sm text-muted-foreground px-2 py-1">+{deck.cards.length - 6} more</span>
              )}
            </div>
          </div>
        )}

        {!result ? (
          <>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-foreground">Your explanation</label>
              <textarea
                className="w-full min-h-[200px] rounded-xl medola-card border border-border bg-background p-6 text-base resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
                placeholder={`Explain "${deck.title}" in your own words, as if you're teaching it to a 10-year-old…`}
                value={response}
                onChange={(e) => setResponse(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{response.length} chars</span>
                <Button
                  onClick={handleSubmit}
                  disabled={submitFeynman.isPending || response.trim().length < 20}
                  className="btn-gradient"
                >
                  {submitFeynman.isPending ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Scoring…</>
                  ) : (
                    <><Brain className="w-4 h-4 mr-2" />Submit for AI Scoring</>
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-6">
            {/* Score ring */}
            <div className="text-center space-y-2">
              <ScoreRing score={result.aiScore} />
              <div className="flex items-center justify-center gap-2 mt-2">
                {result.xpAwarded > 0 && (
                  <Badge className="bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 border-yellow-300">
                    <Zap className="w-3 h-3 mr-1" />+{result.xpAwarded} XP
                  </Badge>
                )}
                <Badge variant={result.aiScore >= 80 ? "default" : result.aiScore >= 60 ? "secondary" : "destructive"}>
                  {result.aiScore >= 80 ? "Excellent" : result.aiScore >= 60 ? "Good" : "Needs Work"}
                </Badge>
              </div>
            </div>

            {/* Feedback */}
            <div className="medola-card bg-card border rounded-xl p-6 space-y-2">
              <p className="text-base font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-violet-500" />AI Feedback
              </p>
              <p className="text-base text-muted-foreground leading-relaxed">{result.aiFeedback}</p>
            </div>

            {/* Gaps */}
            {result.gaps.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-xl medola-card p-6 space-y-2">
                <p className="text-base font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />Knowledge Gaps
                </p>
                <ul className="space-y-1">
                  {result.gaps.map((gap, i) => (
                    <li key={i} className="text-sm text-amber-700 dark:text-amber-400 flex items-start gap-2">
                      <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />
                      {gap}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => { setResult(null); setResponse(""); }}
                className="flex-1"
              >
                <RotateCcw className="w-4 h-4 mr-2" />Try Again
              </Button>
              <Button onClick={() => navigate("/feynman")} className="flex-1">
                Back to Feynman Mode
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

import React, { useState, useMemo, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft, Brain, Zap, CheckCircle2, AlertTriangle, RotateCcw,
  Loader2, ChevronRight, Trophy, Mic, MicOff, Square,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";
import { playQuizCorrect, playQuizWrong, playDeckComplete } from "@/lib/sounds";

function ScoreRing({ score }: { score: number }) {
  const r = 45;
  const circ = 2 * Math.PI * r;
  const pct = score / 100;
  const color = score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div className="relative w-24 h-24 mx-auto">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)} strokeLinecap="round"
          className="transition-all duration-1000" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-black" style={{ color }}>{score}</span>
        <span className="text-xs text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

interface CardResult {
  cardIndex: number;
  aiScore: number;
  aiFeedback: string;
  gaps: string[];
  xpAwarded: number;
}

export default function FeynmanDeckPage() {
  const { deckId: deckIdStr } = useParams<{ deckId: string }>();
  const deckId = parseInt(deckIdStr);
  const [, navigate] = useLocation();
  usePageTitle("Feynman Mode");

  const [currentIndex, setCurrentIndex] = useState(0);
  const [response, setResponse] = useState("");
  const [currentResult, setCurrentResult] = useState<CardResult | null>(null);
  const [allResults, setAllResults] = useState<CardResult[]>([]);
  const [sessionComplete, setSessionComplete] = useState(false);

  // ── Voice recording state ──────────────────────────────────────────────────
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: deck, isLoading } = trpc.customDecks.get.useQuery({ deckId });

  const cards = useMemo(() => {
    if (!deck?.cards) return [];
    return deck.cards.filter((c: { cardType?: string }) =>
      c.cardType !== "matching" && c.cardType !== "image_occlusion"
    );
  }, [deck]);

  const transcribeVoice = trpc.feynman.transcribeVoice.useMutation({
    onSuccess: (data) => {
      if (data.transcription) {
        setResponse((prev) => {
          const trimmed = prev.trim();
          return trimmed ? `${trimmed} ${data.transcription}` : data.transcription;
        });
        toast.success("Voice transcribed — review and edit if needed.");
      } else {
        toast.error("No speech detected. Try again.");
      }
    },
    onError: (err) => toast.error(err.message || "Transcription failed."),
    onSettled: () => setIsTranscribing(false),
  });

  const submitCardFeynman = trpc.feynman.submitCardFeynman.useMutation({
    onSuccess: (data) => {
      const result: CardResult = {
        cardIndex: currentIndex,
        aiScore: data.aiScore,
        aiFeedback: data.aiFeedback,
        gaps: data.gaps,
        xpAwarded: data.xpAwarded,
      };
      setCurrentResult(result);
      setAllResults((prev) => [...prev, result]);
      if (data.aiScore >= 70) playQuizCorrect(); else playQuizWrong();
    },
    onError: () => toast.error("Failed to submit — please try again"),
  });

  const handleSubmit = () => {
    if (!response.trim() || response.trim().length < 10) {
      toast.error("Write at least a short explanation before submitting.");
      return;
    }
    const card = cards[currentIndex];
    submitCardFeynman.mutate({
      cardFront: card.front,
      cardBack: card.back,
      response: response.trim(),
    });
  };

  const handleNext = () => {
    const nextIdx = currentIndex + 1;
    if (nextIdx >= cards.length) {
      setSessionComplete(true);
    } else {
      setCurrentIndex(nextIdx);
      setResponse("");
      setCurrentResult(null);
    }
  };

  // ── Voice recording handlers ───────────────────────────────────────────────
  const startRecording = useCallback(async () => {
    if (isRecording || isTranscribing) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";

      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(timerRef.current!);
        setRecordingSeconds(0);

        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size > 16 * 1024 * 1024) {
          toast.error("Recording too long (max 16 MB). Please try a shorter explanation.");
          setIsTranscribing(false);
          return;
        }

        setIsTranscribing(true);
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(",")[1];
          transcribeVoice.mutate({ audioBase64: base64, mimeType });
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch (err: any) {
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        toast.error("Microphone access denied. Please allow mic permissions and try again.");
      } else {
        toast.error("Could not start recording. Check your microphone.");
      }
    }
  }, [isRecording, isTranscribing, transcribeVoice]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, [isRecording]);

  const avgScore = allResults.length > 0
    ? Math.round(allResults.reduce((sum, r) => sum + r.aiScore, 0) / allResults.length)
    : 0;
  const totalXP = allResults.reduce((sum, r) => sum + r.xpAwarded, 0);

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
          <Button variant="outline" className="mt-4" onClick={() => navigate("/feynman-home")}>Back</Button>
        </div>
      </AppLayout>
    );
  }

  if (cards.length === 0) {
    return (
      <AppLayout>
        <div className="container py-8 text-center">
          <p className="text-muted-foreground">No cards available for Feynman Mode.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/feynman-home")}>Back</Button>
        </div>
      </AppLayout>
    );
  }

  // Session complete — show summary
  if (sessionComplete) {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
          <div className="text-center space-y-4">
            <Trophy className="w-12 h-12 text-yellow-500 mx-auto" />
            <h1 className="text-3xl font-display font-bold">Session Complete!</h1>
            <p className="text-muted-foreground">
              You explained {allResults.length} of {cards.length} cards
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-4">
              <ScoreRing score={avgScore} />
              <p className="text-xs text-muted-foreground mt-2">Average Score</p>
            </div>
            <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-4">
              <p className="text-3xl font-black text-emerald-400">{allResults.filter(r => r.aiScore >= 70).length}</p>
              <p className="text-xs text-muted-foreground mt-2">Cards Passed</p>
            </div>
            <div className="text-center rounded-xl studola-card bg-white/3 border border-white/6 p-4">
              <p className="text-3xl font-black text-yellow-400">+{totalXP}</p>
              <p className="text-xs text-muted-foreground mt-2">XP Earned</p>
            </div>
          </div>

          {/* Per-card breakdown */}
          <div className="space-y-2">
            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Card Breakdown</p>
            {allResults.map((r, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl studola-card bg-white/3 border border-white/6 p-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${
                  r.aiScore >= 80 ? "bg-emerald-500/20 text-emerald-400" :
                  r.aiScore >= 60 ? "bg-yellow-500/20 text-yellow-400" :
                  "bg-red-500/20 text-red-400"
                }`}>
                  {r.aiScore}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{cards[r.cardIndex]?.front}</p>
                  {r.gaps.length > 0 && (
                    <p className="text-xs text-muted-foreground truncate">{r.gaps[0]}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => {
              setCurrentIndex(0);
              setResponse("");
              setCurrentResult(null);
              setAllResults([]);
              setSessionComplete(false);
            }} className="flex-1">
              <RotateCcw className="w-4 h-4 mr-2" />Try Again
            </Button>
            <Button onClick={() => navigate("/feynman-home")} className="flex-1">
              Back to Feynman Mode
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const card = cards[currentIndex];

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {/* Header with back + progress */}
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate("/feynman-home")}>
            <ArrowLeft className="w-4 h-4 mr-1" />Back
          </Button>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Card {currentIndex + 1} of {cards.length}
            </span>
            <Badge variant="secondary">{allResults.length} explained</Badge>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-500 to-purple-500 transition-all duration-500"
            style={{ width: `${((currentIndex + (currentResult ? 1 : 0)) / cards.length) * 100}%` }}
          />
        </div>

        {/* Deck title */}
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">{deck.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Explain each concept in your own words. The AI will score your explanation against the actual answer.
          </p>
        </div>

        {/* Card concept (front) */}
        <div className="bg-gradient-to-br from-violet-500/10 to-purple-500/10 border border-violet-500/20 rounded-xl p-6">
          <p className="text-xs font-semibold text-violet-400 uppercase tracking-wide mb-2">Explain this concept</p>
          <p className="text-lg font-semibold text-foreground leading-relaxed">{card.front}</p>
        </div>

        {!currentResult ? (
          <>
            {/* Explanation textarea */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-foreground">Your explanation</label>
                {/* Voice button */}
                <div className="flex items-center gap-2">
                  {isRecording && (
                    <span className="text-sm font-mono text-red-400 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                      {formatTime(recordingSeconds)}
                    </span>
                  )}
                  {isTranscribing ? (
                    <div className="flex items-center gap-1.5 text-sm text-purple-400 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Transcribing…
                    </div>
                  ) : isRecording ? (
                    <button
                      onClick={stopRecording}
                      className="flex items-center gap-1.5 text-sm font-semibold text-white bg-red-500 hover:bg-red-600 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Stop
                    </button>
                  ) : (
                    <button
                      onClick={startRecording}
                      className={cn(
                        "flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg border transition-colors",
                        "bg-purple-500/10 border-purple-500/30 text-purple-400 hover:bg-purple-500/20 hover:border-purple-500/50"
                      )}
                    >
                      <Mic className="w-3.5 h-3.5" />
                      Voice Note
                    </button>
                  )}
                </div>
              </div>

              {isRecording && (
                <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                  Recording — speak clearly, then press Stop.
                </div>
              )}

              <textarea
                className="w-full min-h-[150px] rounded-xl studola-card border border-border bg-background p-4 text-base resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors disabled:opacity-60"
                placeholder={isTranscribing ? "Transcribing your voice note…" : "Explain this concept in your own words, as simply as possible…"}
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                disabled={isTranscribing}
                autoFocus
              />
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{response.length} chars</span>
                <div className="flex gap-2">
                  {currentIndex < cards.length - 1 && (
                    <Button variant="ghost" size="sm" onClick={handleNext}>
                      Skip
                    </Button>
                  )}
                  <Button
                    onClick={handleSubmit}
                    disabled={submitCardFeynman.isPending || response.trim().length < 10 || isRecording || isTranscribing}
                    className="btn-gradient"
                  >
                    {submitCardFeynman.isPending ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Scoring...</>
                    ) : (
                      <><Brain className="w-4 h-4 mr-2" />Submit</>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {/* Score */}
            <div className="flex items-center gap-4">
              <ScoreRing score={currentResult.aiScore} />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Badge variant={currentResult.aiScore >= 80 ? "default" : currentResult.aiScore >= 60 ? "secondary" : "destructive"}>
                    {currentResult.aiScore >= 80 ? "Excellent" : currentResult.aiScore >= 60 ? "Good" : "Needs Work"}
                  </Badge>
                  {currentResult.xpAwarded > 0 && (
                    <Badge className="bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 border-yellow-300">
                      <Zap className="w-3 h-3 mr-1" />+{currentResult.xpAwarded} XP
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Correct answer reveal */}
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
              <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wide mb-1">Correct Answer</p>
              <p className="text-sm text-foreground leading-relaxed">{card.back}</p>
            </div>

            {/* Feedback */}
            <div className="studola-card bg-card border rounded-xl p-4 space-y-2">
              <p className="text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-violet-500" />AI Feedback
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">{currentResult.aiFeedback}</p>
            </div>

            {/* Gaps */}
            {currentResult.gaps.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-xl p-4 space-y-2">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />Gaps
                </p>
                <ul className="space-y-1">
                  {currentResult.gaps.map((gap, i) => (
                    <li key={i} className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                      <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />
                      {gap}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Next button */}
            <Button onClick={handleNext} className="w-full btn-gradient">
              {currentIndex < cards.length - 1 ? (
                <><ChevronRight className="w-4 h-4 mr-2" />Next Card ({currentIndex + 2} of {cards.length})</>
              ) : (
                <><Trophy className="w-4 h-4 mr-2" />Finish Session</>
              )}
            </Button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

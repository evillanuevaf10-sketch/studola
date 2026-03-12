import { useState, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft, Brain, Zap, CheckCircle2, AlertTriangle, ChevronRight,
  RotateCcw, History, Mic, MicOff, Loader2, Square,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";
import { playQuizCorrect, playQuizWrong } from "@/lib/sounds";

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

/** Format seconds as mm:ss */
function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function FeynmanPage() {
  const { topicId: topicIdStr } = useParams<{ topicId: string }>();
  const topicId = parseInt(topicIdStr);
  const [, navigate] = useLocation();
  usePageTitle("Feynman Mode");

  const [response, setResponse] = useState("");
  const [result, setResult] = useState<{
    aiScore: number;
    aiFeedback: string;
    gaps: string[];
    xpAwarded: number;
    feynmanBadgeEarned?: boolean;
  } | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // ── Voice recording state ──────────────────────────────────────────────────
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: topic } = trpc.topics.byId.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const { data: history, refetch: refetchHistory } = trpc.feynman.history.useQuery({ topicId });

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
    onError: (err) => {
      toast.error(err.message || "Transcription failed. Please try again.");
    },
    onSettled: () => setIsTranscribing(false),
  });

  const submitFeynman = trpc.feynman.submit.useMutation({
    onSuccess: (data) => {
      setResult(data);
      refetchHistory();
      if (data.aiScore >= 70) playQuizCorrect(); else playQuizWrong();
      if (data.xpAwarded > 0) toast.success(`+${data.xpAwarded} XP earned!`);
      if (data.feynmanBadgeEarned) toast.success("Badge unlocked: Feynman Master!", { duration: 5000 });
    },
    onError: () => toast.error("Failed to submit. Please try again."),
  });

  const handleSubmit = () => {
    if (response.trim().length < 20) {
      toast.error("Please write at least 20 characters.");
      return;
    }
    submitFeynman.mutate({ topicId, response: response.trim() });
  };

  const handleRetry = () => {
    setResult(null);
    setResponse("");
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

      recorder.start(250); // collect data every 250ms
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

  const wordCount = response.trim().split(/\s+/).filter(Boolean).length;

  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl">
        <Button
          variant="ghost"
          size="sm"
          className="mb-6"
          onClick={() => topic?.topicPageUrl ? navigate(topic.topicPageUrl) : window.history.back()}
        >
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back
        </Button>

        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
                <Brain className="w-4 h-4 text-purple-400" />
              </div>
              <h1 className="text-3xl font-display font-700 tracking-tight text-foreground">Feynman Mode</h1>
            </div>
            <p className="text-base text-muted-foreground">
              {topic?.name ? `Topic: ${topic.name}` : "Loading topic..."}
            </p>
          </div>
          {history && history.length > 0 && (
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground border border-border/50 px-3 py-1.5 rounded-lg"
            >
              <History className="w-3.5 h-3.5" />
              History ({history.length})
            </button>
          )}
        </div>

        {/* History panel */}
        {showHistory && history && history.length > 0 && (
          <div className="studola-card mb-6 rounded-xl border border-border/50 bg-card/50 p-6">
            <h3 className="text-base font-semibold text-foreground mb-3">Previous Attempts</h3>
            <div className="space-y-3">
              {history.map((h: any) => (
                <div key={h.id} className="flex items-center gap-3 text-sm">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                      h.aiScore >= 80 ? "bg-green-500/20 text-green-400" :
                      h.aiScore >= 60 ? "bg-amber-500/20 text-amber-400" :
                      "bg-red-500/20 text-red-400"
                    }`}
                  >
                    {h.aiScore}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-muted-foreground text-sm truncate">{h.response.substring(0, 80)}...</p>
                    <p className="text-sm text-muted-foreground/60 mt-0.5">
                      {new Date(h.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge className="text-[10px] bg-amber-500/20 text-amber-400 border-amber-500/30 flex-shrink-0">
                    +{h.xpAwarded} XP
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {!result ? (
          <>
            {/* Instructions */}
            <div className="rounded-xl studola-card bg-purple-950/20 border border-purple-500/20 p-6 mb-6">
              <h3 className="text-sm font-semibold text-purple-300 mb-2 flex items-center gap-2">
                <Brain className="w-4 h-4" />
                The Feynman Technique
              </h3>
              <ol className="text-sm text-purple-200/70 space-y-1 list-decimal list-inside">
                <li>Explain the concept as if teaching a 12-year-old</li>
                <li>Use simple language — no jargon allowed</li>
                <li>Include examples from everyday life if possible</li>
                <li>Identify what you don't understand yet</li>
              </ol>
            </div>

            {/* Text area */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-foreground">
                  Your explanation of <span className="text-purple-400">{topic?.name ?? "this topic"}</span>
                </label>
                {/* Voice recording button */}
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
                      title="Record a voice explanation — it will be transcribed automatically"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      Voice Note
                    </button>
                  )}
                </div>
              </div>

              {/* Recording hint */}
              {isRecording && (
                <div className="mb-2 flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                  Recording in progress — speak your explanation clearly, then press Stop.
                </div>
              )}

              <textarea
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                placeholder={
                  isTranscribing
                    ? "Transcribing your voice note…"
                    : "Explain this concept in your own words, as simply as possible. Pretend you're teaching a friend who has never studied medicine… or tap Voice Note to speak it!"
                }
                disabled={isTranscribing}
                className="w-full h-48 rounded-xl studola-card border border-border/50 bg-muted/20 p-6 text-sm text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500/30 transition-all disabled:opacity-60"
              />
              <div className="flex items-center justify-between mt-1">
                <span className={`text-sm ${wordCount < 30 ? "text-muted-foreground" : "text-green-400"}`}>
                  {wordCount} words {wordCount < 30 ? `(aim for 30+)` : "✓"}
                </span>
                <span className="text-sm text-muted-foreground">AI-scored · up to +40 XP</span>
              </div>
            </div>

            <Button
              className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              size="lg"
              onClick={handleSubmit}
              disabled={submitFeynman.isPending || response.trim().length < 20 || isRecording || isTranscribing}
            >
              {submitFeynman.isPending ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  AI is scoring your explanation...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Brain className="w-4 h-4" />
                  Submit for AI Feedback
                  <ChevronRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </>
        ) : (
          <>
            {/* Results */}
            <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-6 mb-6">
              <div className="flex items-center gap-6 mb-6">
                <ScoreRing score={result.aiScore} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {result.aiScore >= 80 ? (
                      <CheckCircle2 className="w-5 h-5 text-green-400" />
                    ) : result.aiScore >= 60 ? (
                      <AlertTriangle className="w-5 h-5 text-amber-400" />
                    ) : (
                      <RotateCcw className="w-5 h-5 text-red-400" />
                    )}
                    <span className="font-semibold text-foreground">
                      {result.aiScore >= 80 ? "Excellent explanation!" :
                       result.aiScore >= 60 ? "Good start — keep refining" :
                       "Needs more work"}
                    </span>
                  </div>
                  <p className="text-base text-muted-foreground">{result.aiFeedback}</p>
                  {result.xpAwarded > 0 && (
                    <div className="mt-3 flex items-center gap-1.5 text-amber-400 text-base font-semibold">
                      <Zap className="w-4 h-4" />
                      +{result.xpAwarded} XP earned
                    </div>
                  )}
                </div>
              </div>

              {/* Knowledge gaps */}
              {result.gaps && result.gaps.length > 0 && (
                <div className="rounded-xl studola-card bg-amber-950/20 border border-amber-700/20 p-6">
                  <h4 className="text-sm font-semibold text-amber-300 mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Knowledge Gaps to Address
                  </h4>
                  <ul className="space-y-1">
                    {result.gaps.map((gap, i) => (
                      <li key={i} className="text-sm text-amber-200/70 flex items-start gap-2">
                        <span className="text-amber-400 mt-0.5">•</span>
                        {gap}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Your response */}
            <div className="rounded-xl studola-card border border-border/50 bg-muted/10 p-6 mb-6">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Your Explanation</h4>
              <p className="text-base text-foreground/80 leading-relaxed whitespace-pre-wrap">{response}</p>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
                onClick={handleRetry}
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Try Again
              </Button>
              <Button
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                onClick={() => topic?.topicPageUrl ? navigate(topic.topicPageUrl) : window.history.back()}
              >
                Back to Topic
              </Button>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

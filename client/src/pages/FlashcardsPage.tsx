import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState, useCallback, useEffect, useRef } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ThumbsUp, ThumbsDown, RotateCcw, CheckCircle, Zap, ArrowRight, Bookmark, BookmarkCheck, StickyNote, X, BookOpen, Share2, Check, Flag, Timer, Lightbulb, Mic, MicOff, Loader2, Flame, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { playGotIt, playStillLearning, playDeckComplete, playCardFlip } from "@/lib/sounds";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";

// ─── Confetti Burst ──────────────────────────────────────────────────────────
const CONFETTI_COLORS = [
  "#7c3aed",
  "#a78bfa",
  "#06d6a0",
  "#d4a853",
  "#c084fc",
];

function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const pieces = Array.from({ length: 26 }, (_, i) => ({
    id: i,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    left: `${8 + Math.random() * 84}%`,
    top: `${5 + Math.random() * 45}%`,
    delay: `${(Math.random() * 0.5).toFixed(2)}s`,
    size: `${6 + Math.random() * 6}px`,
  }));
  usePageTitle("Flashcards");
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl studola-card z-20">
      {pieces.map((p) => (
        <div
          key={p.id}
          className="confetti-piece"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            background: p.color,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}

// ─── XP Float ────────────────────────────────────────────────────────────────
function XpFloat({ amount, active }: { amount: number; active: boolean }) {
  if (!active) return null;
  return (
    <div className="absolute top-2 right-4 z-30 pointer-events-none">
      <div className="animate-xp-float flex items-center gap-1 bg-violet-500 text-white text-sm font-bold px-3 py-1 rounded-full shadow-lg">
        <Zap className="w-3.5 h-3.5" />+{amount} XP
      </div>
    </div>
  );
}

export default function FlashcardsPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);

  const { data: flashcards, isLoading } = trpc.flashcards.byTopic.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const { data: topic } = trpc.topics.byId.useQuery({ topicId }, { staleTime: 10 * 60 * 1000 });
  const reviewCard = trpc.flashcards.reviewCard.useMutation();
  const markComplete = trpc.flashcards.markComplete.useMutation();
  const savePosition = trpc.flashcards.savePosition.useMutation();
  const utils = trpc.useUtils();
  const checkTimeBadges = trpc.timeBadges.check.useMutation();
  const toggleBookmark = trpc.bookmarks.toggle.useMutation();
  const [bookmarkedCards, setBookmarkedCards] = useState<Set<number>>(new Set());
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const upsertNote = trpc.flashcardNotes.upsert.useMutation({ onSuccess: () => { setNoteSaved(true); setTimeout(() => setNoteSaved(false), 1500); } });

  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [swipeClass, setSwipeClass] = useState("");
  const [completed, setCompleted] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  // Flip hint: show animated pulse on card front for first 3 cards if user hasn't flipped yet
  const [hasEverFlipped, setHasEverFlipped] = useState(() => {
    try { return localStorage.getItem("studola_hasFlipped") === "1"; } catch { return false; }
  });
  const showFlipHint = !hasEverFlipped && currentIndex === 0 && !isFlipped;

  // Animation states
  const [cardEnterClass, setCardEnterClass] = useState("");
  const [gotItGlow, setGotItGlow] = useState(false);
  const [showXpFloat, setShowXpFloat] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [xpPerCard] = useState(() => 5 + Math.floor(Math.random() * 6)); // 5–10 XP
  const [bonusXp] = useState(() => 15 + Math.floor(Math.random() * 36)); // 15–50 XP bonus
  const containerRef = useRef<HTMLDivElement>(null);
  // Share deck state
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const createSharedDeck = trpc.sharedDecks.create.useMutation();
  const flagContent = trpc.contentFlags.flag.useMutation({
    onSuccess: () => { toast.success("Thanks for the report — our team will review it."); },
    onError: () => toast.error("Failed to submit flag"),
  });
  const [flaggedCards, setFlaggedCards] = useState<Set<number>>(new Set());
  const handleShareDeck = useCallback(async () => {
    if (shareLink) {
      await navigator.clipboard.writeText(shareLink);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
      return;
    }
    setShareLoading(true);
    try {
      const result = await createSharedDeck.mutateAsync({ topicId });
      const link = `${window.location.origin}/deck/${result.shareToken}`;
      setShareLink(link);
      await navigator.clipboard.writeText(link);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } finally {
      setShareLoading(false);
    }
  }, [shareLink, createSharedDeck, topicId]);

  // Last review result (for next-review label)
  const [lastReviewInterval, setLastReviewInterval] = useState<number | null>(null);
  // Timed mode
  const TIMED_SECONDS = 15;
  const [timedMode, setTimedMode] = useState(false);
  const [timeLeft, setTimeLeft] = useState(TIMED_SECONDS);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Combo state
  const [comboCount, setComboCount] = useState(0);
  const [showComboOverlay, setShowComboOverlay] = useState(false);
  const [isHotStreak, setIsHotStreak] = useState(false);

  // Restore saved position once topic data is loaded
  useEffect(() => {
    if (topic?.progress !== undefined && currentIndex === null) {
      const saved = topic.progress?.lastCardIndex ?? 0;
      setCurrentIndex(saved);
    }
  }, [topic, currentIndex]);

  // Check time-based badges on first card interaction
  const timeBadgeChecked = useRef(false);
  const handleTimeBadgeCheck = useCallback(() => {
    if (!timeBadgeChecked.current) {
      timeBadgeChecked.current = true;
      checkTimeBadges.mutate();
    }
  }, [checkTimeBadges]);

  const currentCard = flashcards?.[currentIndex ?? 0];
  const totalCards = flashcards?.length || 0;
  const { data: currentNote } = trpc.flashcardNotes.get.useQuery(
    { flashcardId: currentCard?.id ?? 0 },
    { enabled: !!currentCard?.id && noteOpen }
  );
  const progressPct = totalCards > 0 ? ((currentIndex ?? 0) / totalCards) * 100 : 0;
  // Estimated time remaining (avg ~20 seconds per card)
  const cardsRemaining = totalCards - (currentIndex ?? 0);
  const estimatedMinutes = Math.ceil((cardsRemaining * 20) / 60);
  const estimatedTimeLabel = cardsRemaining <= 0 ? "Done!" : estimatedMinutes <= 1 ? "~1 min left" : `~${estimatedMinutes} min left`;

  // ─── Mnemonic state ───────────────────────────────────────────────────────────────────
  const [mnemonic, setMnemonic] = useState<string | null>(null);
  const [mnemonicLoading, setMnemonicLoading] = useState(false);
  const generateMnemonicMutation = trpc.ai.generateMnemonic.useMutation();
  const handleGenerateMnemonic = useCallback(async () => {
    if (!currentCard) return;
    setMnemonicLoading(true);
    setMnemonic(null);
    try {
      const result = await generateMnemonicMutation.mutateAsync({ front: currentCard.front, back: currentCard.back });
      setMnemonic(String(result.mnemonic ?? ""));
    } catch { toast.error("Failed to generate mnemonic"); }
    finally { setMnemonicLoading(false); }
  }, [currentCard, generateMnemonicMutation]);
  useEffect(() => { setMnemonic(null); }, [currentIndex]);

  // ─── Voice-to-answer state ──────────────────────────────────────────────────────────
  const [isRecording, setIsRecording] = useState(false);
  const [voiceResult, setVoiceResult] = useState<{ correct: boolean; score: number; feedback: string } | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const gradeVoiceAnswerMutation = trpc.ai.gradeVoiceAnswer.useMutation();
  const handleVoiceToggle = useCallback(async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const card = currentCard;
    if (!card) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setVoiceLoading(true);
        try {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const arrayBuffer = await blob.arrayBuffer();
          const uint8 = new Uint8Array(arrayBuffer);
          const base64 = btoa(Array.from(uint8).map((b) => String.fromCharCode(b)).join(""));
          const uploadResp = await fetch("/api/upload-voice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audio: base64 }),
          });
          const { url } = await uploadResp.json() as { url: string };
          const transcribeResp = await fetch("/api/transcribe-voice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
          });
          const { text } = await transcribeResp.json() as { text: string };
          const result = await gradeVoiceAnswerMutation.mutateAsync({ front: card.front, correctBack: card.back, spokenAnswer: text });
          setVoiceResult(result);
        } catch { toast.error("Voice grading failed — try again"); }
        finally { setVoiceLoading(false); }
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
      setVoiceResult(null);
    } catch { toast.error("Microphone access denied"); }
  }, [isRecording, currentCard, gradeVoiceAnswerMutation]);
  useEffect(() => { setVoiceResult(null); }, [currentIndex]);

  const triggerGotIt = useCallback(() => {
    setGotItGlow(true);
    setShowXpFloat(true);
    setTimeout(() => setGotItGlow(false), 550);
    setTimeout(() => setShowXpFloat(false), 1200);
  }, []);

  const handleAnswer = useCallback(async (known: boolean, quality?: number) => {
    if (!currentCard || swipeClass || currentIndex === null) return;
    handleTimeBadgeCheck();
    const resolvedQuality = quality !== undefined ? quality : (known ? 4 : 1);
    setSwipeClass(known ? "swipe-right" : "swipe-left");
    if (known) {
      setKnownCount((c) => c + 1);
      triggerGotIt();
      playGotIt();
    } else {
      playStillLearning();
    }

    try {
      await reviewCard.mutateAsync({ flashcardId: currentCard.id, quality: resolvedQuality, topicId });
      // Compute and show next-review interval based on SM-2 quality
      const computedInterval = resolvedQuality === 0 ? 1 : resolvedQuality <= 2 ? 1 : resolvedQuality === 4 ? 6 : 14;
      setLastReviewInterval(computedInterval);
      setTimeout(() => setLastReviewInterval(null), 2500);
      // Refresh XP in nav bar immediately
      utils.gamification.stats.invalidate();
      // Combo tracking
      if (known) {
        const newCombo = comboCount + 1;
        setComboCount(newCombo);
        if (newCombo === 5) {
          setIsHotStreak(true);
          setShowComboOverlay(true);
          setTimeout(() => setShowComboOverlay(false), 2500);
        } else if (newCombo > 5 && newCombo % 5 === 0) {
          setShowComboOverlay(true);
          setTimeout(() => setShowComboOverlay(false), 2000);
        }
      } else {
        setComboCount(0);
        setIsHotStreak(false);
      }
    } catch {}

    setTimeout(() => {
      setSwipeClass("");
      setIsFlipped(false);
      if (currentIndex + 1 >= totalCards) {
        setCompleted(true);
        setShowConfetti(true);
        playDeckComplete();
        markComplete.mutate({ topicId, count: totalCards });
        savePosition.mutate({ topicId, cardIndex: 0 });
        utils.gamification.stats.invalidate();
        utils.progress.all.invalidate();
        setTimeout(() => setShowConfetti(false), 1600);
      } else {
        const nextIndex = currentIndex + 1;
        setCardEnterClass("animate-card-enter-right");
        setCurrentIndex(nextIndex);
        savePosition.mutate({ topicId, cardIndex: nextIndex });
        setTimeout(() => setCardEnterClass(""), 350);
      }
    }, 400);
  }, [currentCard, currentIndex, totalCards, swipeClass, reviewCard, markComplete, savePosition, topicId, triggerGotIt]);
  // Reset timer whenever card changes or timed mode toggles (placed after handleAnswer to avoid used-before-declaration)
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (!timedMode || completed || isFlipped) return;
    setTimeLeft(TIMED_SECONDS);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          handleAnswer(false, 1);
          return TIMED_SECONDS;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [timedMode, currentIndex, completed, isFlipped, handleAnswer]);
  // ─── Keyboard shortcuts (placed after handleAnswer to avoid used-before-declaration) ───
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (completed) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!isFlipped) { playCardFlip(); setIsFlipped(true); }
      } else if (e.key === "1" && isFlipped) {
        handleAnswer(false, 1);
      } else if (e.key === "2" && isFlipped) {
        handleAnswer(true, 4);
      } else if (e.key === "3" && isFlipped) {
        handleAnswer(true, 5);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFlipped, completed, handleAnswer]);
  const goToIndex = useCallback((idx: number, dir: "left" | "right" = "right") => {
    setCardEnterClass(dir === "right" ? "animate-card-enter-right" : "animate-card-enter-left");
    setCurrentIndex(idx);
    setIsFlipped(false);
    savePosition.mutate({ topicId, cardIndex: idx });
    setTimeout(() => setCardEnterClass(""), 350);
  }, [savePosition, topicId]);

  if (isLoading || currentIndex === null) {
    return (
      <AppLayout>
        <div className="container py-8 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground animate-pulse">Loading flashcards...</div>
        </div>
      </AppLayout>
    );
  }

  // ─── No Content Screen ───────────────────────────────────────────────────
  if (!isLoading && flashcards && flashcards.length === 0) {
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto">
          <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center mb-6">
            <BookOpen className="w-10 h-10 text-slate-400" />
          </div>
          <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-2">No flashcards yet</h2>
          <p className="text-muted-foreground mb-6">This topic doesn't have any flashcards loaded yet. Check back soon or try another topic.</p>
          <Button onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}>
            Browse other topics
          </Button>
        </div>
      </AppLayout>
    );
  }

  // ─── Completion Screen ───────────────────────────────────────────────────
  if (completed) {
    const pct = totalCards > 0 ? Math.round((knownCount / totalCards) * 100) : 0;
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto relative">
          {/* Confetti */}
          <div className="relative w-full">
            <ConfettiBurst active={showConfetti} />
          </div>

          {/* Animated trophy */}
          <div className="animate-bounce-in w-24 h-24 rounded-full bg-gradient-to-br from-violet-400 to-blue-500 flex items-center justify-center mb-6 shadow-xl">
            <CheckCircle className="w-12 h-12 text-white" />
          </div>

          <h2 className="text-3xl font-display font-800 tracking-tight mb-2 gradient-text animate-fade-in-up">Deck Complete!</h2>
          <p className="text-muted-foreground mb-2 animate-fade-in-up">You reviewed all {totalCards} cards.</p>
          <p className="text-2xl font-display font-700 text-violet-600 dark:text-violet-400 mb-1 animate-fade-in-up">{pct}% mastered</p>
          <p className="text-base text-muted-foreground mb-5 animate-fade-in-up">{knownCount} of {totalCards} cards marked as known</p>

          {/* Variable bonus XP reward reveal */}
          <div className="animate-reward-reveal mb-6 bg-gradient-to-r from-violet-50 to-blue-50 border border-violet-200 dark:border-violet-700 rounded-xl studola-card px-6 py-4 flex items-center gap-3 w-full">
            <div className="w-10 h-10 rounded-full bg-violet-500 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <p className="text-xs text-violet-600 dark:text-violet-400 font-semibold uppercase tracking-wide">Bonus Reward</p>
              <p className="text-xl font-display font-bold text-violet-700 dark:text-violet-300">+{bonusXp} XP earned!</p>
              <p className="text-sm text-muted-foreground">{pct >= 80 ? "Great accuracy bonus" : "Completion bonus"}</p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full mb-8">
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="flex gap-3 w-full">
            <Button variant="outline" className="flex-1" onClick={() => { goToIndex(0); setCompleted(false); setKnownCount(0); }}>
              <RotateCcw className="w-4 h-4 mr-2" /> Restart
            </Button>
            <Button
              className="btn-gradient flex-1"
              onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}/quiz`)}
            >
              Take Quiz <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>

          {/* Keep going — flow state */}
          <button
            className="mt-4 text-sm text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:text-violet-300 underline underline-offset-2 transition-colors"
            onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}
          >
            Browse more topics →
          </button>
        </div>
      </AppLayout>
    );
  }

  // ─── Main Flashcard View ─────────────────────────────────────────────────
  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`)}
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-base font-medium text-foreground truncate">{topic?.name}</span>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <span className="text-sm text-muted-foreground">{estimatedTimeLabel}</span>
                <span className="text-base font-semibold text-foreground">{currentIndex + 1}<span className="text-muted-foreground font-normal">/{totalCards}</span></span>
              </div>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        {/* Timed mode toggle */}
        <div className="flex items-center justify-end mb-2">
          <button
            onClick={() => setTimedMode((v) => !v)}
            className={cn(
              "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors",
              timedMode
                ? "bg-orange-100 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700 text-orange-700 hover:bg-orange-200"
                : "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700 text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50"
            )}
            title={timedMode ? "Disable timed mode" : "Enable timed mode (15s per card)"}
          >
            <Timer className="w-3.5 h-3.5" />
            {timedMode ? `Timed: ${timeLeft}s` : "Timed Mode"}
          </button>
        </div>

        {/* Known count badge + combo indicator */}
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            {comboCount >= 3 && (
              <span className={cn(
                "text-xs font-bold px-2.5 py-1 rounded-full border flex items-center gap-1 transition-all",
                isHotStreak
                  ? "bg-orange-100 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700 text-orange-700 animate-pulse"
                  : "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-400"
              )}>
                {isHotStreak ? <Flame className="w-3 h-3 inline" /> : <Zap className="w-3 h-3 inline" />} {comboCount}x Combo{isHotStreak ? " (2x XP!)" : ""}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-700">
              ✓ {knownCount} known
            </Badge>
            {currentCard && (
              <>
                <button
                  onClick={() => {
                    if (!currentCard) return;
                    const newSet = new Set(bookmarkedCards);
                    if (newSet.has(currentCard.id)) { newSet.delete(currentCard.id); } else { newSet.add(currentCard.id); }
                    setBookmarkedCards(newSet);
                    toggleBookmark.mutate({ type: "flashcard", itemId: currentCard.id });
                  }}
                  className="p-1.5 rounded-lg hover:bg-amber-50 dark:bg-amber-900/20 transition-colors"
                  title="Bookmark this card"
                >
                  {bookmarkedCards.has(currentCard.id)
                    ? <BookmarkCheck className="w-4 h-4 text-amber-500" />
                    : <Bookmark className="w-4 h-4 text-muted-foreground" />}
                </button>
                <button
                  onClick={() => { setNoteOpen(true); setNoteText(currentNote ?? ""); }}
                  className="p-1.5 rounded-lg hover:bg-blue-50 dark:bg-blue-900/20 transition-colors"
                  title="Add note"
                >
                  <StickyNote className="w-4 h-4 text-muted-foreground" />
                </button>
                <button
                  onClick={handleShareDeck}
                  disabled={shareLoading}
                  className="p-1.5 rounded-lg hover:bg-violet-50 dark:bg-violet-900/20 transition-colors disabled:opacity-50"
                  title={shareLink ? "Copy share link" : "Share this deck"}
                >
                  {shareCopied
                    ? <Check className="w-4 h-4 text-violet-500" />
                    : <Share2 className="w-4 h-4 text-muted-foreground" />}
                </button>
                <button
                  onClick={() => {
                    if (!currentCard || flaggedCards.has(currentCard.id)) return;
                    const newSet = new Set(flaggedCards);
                    newSet.add(currentCard.id);
                    setFlaggedCards(newSet);
                    flagContent.mutate({ contentType: "flashcard", contentId: currentCard.id, reason: "Incorrect or unclear content" });
                  }}
                  disabled={flaggedCards.has(currentCard?.id ?? 0)}
                  className="p-1.5 rounded-lg hover:bg-red-50 dark:bg-red-900/20 transition-colors disabled:opacity-40"
                  title="Flag as incorrect"
                >
                  <Flag className={cn("w-4 h-4", flaggedCards.has(currentCard?.id ?? 0) ? "text-red-500" : "text-muted-foreground")} />
                </button>
                {/* Mnemonic button */}
                <button
                  onClick={handleGenerateMnemonic}
                  disabled={mnemonicLoading}
                  className="p-1.5 rounded-lg hover:bg-amber-50 dark:bg-amber-900/20 transition-colors disabled:opacity-50"
                  title="Generate a mnemonic for this card"
                >
                  {mnemonicLoading ? <Loader2 className="w-4 h-4 text-amber-500 animate-spin" /> : <Lightbulb className="w-4 h-4 text-muted-foreground" />}
                </button>
                {/* Voice-to-answer button */}
                <button
                  onClick={handleVoiceToggle}
                  disabled={voiceLoading}
                  className={cn("p-1.5 rounded-lg transition-colors disabled:opacity-50", isRecording ? "bg-red-100 dark:bg-red-900/30 hover:bg-red-200" : "hover:bg-green-50 dark:bg-green-900/20")}
                  title={isRecording ? "Stop recording" : "Answer aloud — AI will grade your response"}
                >
                  {voiceLoading ? <Loader2 className="w-4 h-4 text-green-500 animate-spin" /> : isRecording ? <MicOff className="w-4 h-4 text-red-500" /> : <Mic className="w-4 h-4 text-muted-foreground" />}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Note panel */}
        {noteOpen && currentCard && (
          <div className="mb-3 p-5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl studola-card space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">My Note</p>
              <button onClick={() => setNoteOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
            </div>
            <textarea
              className="w-full text-xs p-2 rounded-lg border border-blue-200 dark:border-blue-700 bg-card resize-none focus:outline-none focus:ring-1 focus:ring-blue-300"
              rows={3}
              placeholder="Write a personal note for this card..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <button
              onClick={() => upsertNote.mutate({ flashcardId: currentCard.id, note: noteText })}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-900"
            >
              {noteSaved ? "✓ Saved!" : "Save Note"}
            </button>
          </div>
        )}
        {/* Mnemonic panel */}
        {mnemonic && (
          <div className="mb-3 p-5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card">
            <div className="flex items-center justify-between mb-1">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-2"><Lightbulb className="w-3.5 h-3.5" /> Memory Trick</p>
              <button onClick={() => setMnemonic(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
            </div>
            <p className="text-sm text-amber-900 dark:text-amber-100">{mnemonic}</p>
          </div>
        )}

        {/* Voice result panel */}
        {voiceResult && (
          <div className={cn("mb-3 p-6 rounded-xl studola-card border", voiceResult.correct ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700" : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700")}>
            <div className="flex items-center justify-between mb-1">
              <p className={cn("text-sm font-semibold flex items-center gap-2", voiceResult.correct ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400")}>
                {voiceResult.correct ? <CheckCircle className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                {voiceResult.correct ? "Correct!" : "Not quite"} &mdash; Score: {voiceResult.score}/5
              </p>
              <button onClick={() => setVoiceResult(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
            </div>
            <p className={cn("text-sm", voiceResult.correct ? "text-green-800 dark:text-green-300" : "text-red-800 dark:text-red-300")}>{voiceResult.feedback}</p>
          </div>
        )}

        {/* Combo Overlay */}
        {showComboOverlay && (
          <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center">
            <div className="animate-bounce-in text-center">
              <Flame className="w-16 h-16 text-orange-500 mx-auto mb-2" />
              <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white font-display font-bold text-2xl px-8 py-4 rounded-xl studola-card shadow-2xl">
                {comboCount}x HOT STREAK!
              </div>
              <div className="text-white font-bold mt-2 text-lg drop-shadow-lg">2x XP Active!</div>
            </div>
          </div>
        )}

        {/* Flashcard with animations */}
        <div
          ref={containerRef}
          className={cn("flashcard-container mb-6 relative", cardEnterClass)}

        >
          <XpFloat amount={xpPerCard} active={showXpFloat} />

          <div className={cn("flashcard-inner",
            isFlipped && "flipped",
            swipeClass,
            gotItGlow && "animate-got-it"
          )}>
            {/* Front */}
            <div
              className="flashcard-front glass-card flex flex-col items-center justify-center p-4 sm:p-8 cursor-pointer select-none"
              onClick={() => { playCardFlip(); setIsFlipped(true); if (!hasEverFlipped) { setHasEverFlipped(true); try { localStorage.setItem("studola_hasFlipped", "1"); } catch {} } }}
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 font-semibold">
                Question
              </span>
              {currentCard?.frontImageUrl && (
                <img
                  src={currentCard.frontImageUrl}
                  alt="Card image"
                  className="max-h-40 rounded-xl studola-card object-contain mb-3 border border-border"
                />
              )}
              <p className="text-base sm:text-lg font-semibold text-foreground text-center leading-relaxed">
                {currentCard?.front}
              </p>
              {currentCard?.hint && (
                <p className="mt-4 text-base text-muted-foreground text-center italic">
                  Hint: {currentCard.hint}
                </p>
              )}
              {showFlipHint ? (
                <div className="mt-6 flex items-center gap-2 animate-pulse">
                  <div className="w-2 h-2 rounded-full bg-violet-400" />
                  <p className="text-sm text-violet-600 dark:text-violet-400 font-semibold">Tap the card or press Space to flip</p>
                </div>
              ) : (
                <p className="mt-6 text-sm text-muted-foreground">Tap to reveal answer</p>
              )}
            </div>

            {/* Back */}
            <div
              className="flashcard-back glass-card flex flex-col items-center justify-center p-4 sm:p-8 select-none overflow-y-auto"
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold">
                Answer
              </span>
              {currentCard?.backImageUrl && (
                <img
                  src={currentCard.backImageUrl}
                  alt="Card image"
                  className="max-h-40 rounded-xl studola-card object-contain mb-3 border border-border"
                />
              )}
              <p className="text-base sm:text-base text-foreground text-center leading-relaxed">
                {currentCard?.back}
              </p>
            </div>
          </div>
        </div>

        {/* Controls */}
        {!isFlipped ? (
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => { if (currentIndex > 0) goToIndex(currentIndex - 1, "left"); }}
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button className="btn-gradient px-6" onClick={() => setIsFlipped(true)}>
              Reveal Answer <span className="ml-2 text-xs opacity-60 font-normal">[Space]</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToIndex(Math.min(currentIndex + 1, totalCards - 1), "right")}
              disabled={currentIndex === totalCards - 1}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-center gap-2 mb-1">
              <button
                onClick={() => handleAnswer(false, 1)}
                className="flex flex-col items-center justify-center rounded-xl border-2 border-red-200 dark:border-red-700 text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:bg-red-900/30 active:bg-red-200 px-4 sm:px-8 py-4 transition-all active:scale-95 hover:shadow-md flex-1"
              >
                <ThumbsDown className="w-4 h-4 mb-1" />
                <span className="text-sm font-bold leading-none">Struggled</span>
                <span className="text-[10px] mt-1 opacity-60 leading-none">Review soon</span>
              </button>
              <button
                onClick={() => handleAnswer(true, 4)}
                className="flex flex-col items-center justify-center rounded-xl border-2 border-primary/30 text-primary bg-primary/5 hover:bg-primary/10 active:bg-primary/20 px-4 sm:px-8 py-4 transition-all active:scale-95 hover:shadow-md flex-1"
              >
                <ThumbsUp className="w-4 h-4 mb-1" />
                <span className="text-sm font-bold leading-none">Got It</span>
                <span className="text-[10px] mt-1 opacity-60 leading-none">Good interval</span>
              </button>
              <button
                onClick={() => handleAnswer(true, 5)}
                className="flex flex-col items-center justify-center rounded-xl studola-card border-2 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/30 hover:bg-slate-100 dark:bg-slate-800/50 active:bg-slate-200 px-4 sm:px-6 py-4 transition-all active:scale-95 hover:shadow-md flex-1"
                title="Too easy — extends review interval significantly"
              >
                <Zap className="w-4 h-4 mb-1" />
                <span className="text-sm font-bold leading-none">Easy</span>
                <span className="text-[10px] mt-1 opacity-60 leading-none">Long interval</span>
              </button>
            </div>
            {lastReviewInterval !== null && (
              <p className="text-center text-sm font-semibold text-violet-600 dark:text-violet-400 mt-1.5 animate-fade-in-up">
                Next review in {lastReviewInterval} day{lastReviewInterval !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        )}

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mt-6">
          {(flashcards ?? []).slice(Math.max(0, currentIndex - 4), Math.min(totalCards, currentIndex + 5)).map((_, i) => {
            const idx = Math.max(0, currentIndex - 4) + i;
            return (
              <div
                key={idx}
                className={cn(
                  "rounded-full transition-all duration-300",
                  idx === currentIndex ? "w-4 h-2 bg-violet-500" : "w-2 h-2 bg-slate-200"
                )}
              />
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}

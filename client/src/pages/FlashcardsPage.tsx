import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState, useCallback, useEffect } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ThumbsUp, ThumbsDown, RotateCcw, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function FlashcardsPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);

  const { data: flashcards, isLoading } = trpc.flashcards.byTopic.useQuery({ topicId });
  const { data: topic } = trpc.topics.byId.useQuery({ topicId });
  const reviewCard = trpc.flashcards.reviewCard.useMutation();
  const markComplete = trpc.flashcards.markComplete.useMutation();
  const savePosition = trpc.flashcards.savePosition.useMutation();

  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [swipeClass, setSwipeClass] = useState("");
  const [completed, setCompleted] = useState(false);
  const [knownCount, setKnownCount] = useState(0);

  // Restore saved position once topic data is loaded
  useEffect(() => {
    if (topic?.progress !== undefined && currentIndex === null) {
      const saved = topic.progress?.lastCardIndex ?? 0;
      setCurrentIndex(saved);
    }
  }, [topic, currentIndex]);

  const currentCard = flashcards?.[currentIndex ?? 0];
  const totalCards = flashcards?.length || 0;
  const progressPct = totalCards > 0 ? ((currentIndex ?? 0) / totalCards) * 100 : 0;

  const handleAnswer = useCallback(async (known: boolean) => {
    if (!currentCard || swipeClass || currentIndex === null) return;
    const quality = known ? 4 : 1;
    setSwipeClass(known ? "swipe-right" : "swipe-left");
    if (known) setKnownCount((c) => c + 1);

    try {
      await reviewCard.mutateAsync({ flashcardId: currentCard.id, quality });
    } catch {}

    setTimeout(() => {
      setSwipeClass("");
      setIsFlipped(false);
      if (currentIndex + 1 >= totalCards) {
        setCompleted(true);
        markComplete.mutate({ topicId, count: totalCards });
        // Reset position to 0 on completion
        savePosition.mutate({ topicId, cardIndex: 0 });
      } else {
        const nextIndex = currentIndex + 1;
        setCurrentIndex(nextIndex);
        // Persist position every card
        savePosition.mutate({ topicId, cardIndex: nextIndex });
      }
    }, 400);
  }, [currentCard, currentIndex, totalCards, swipeClass, reviewCard, markComplete, savePosition, topicId]);

  const goToIndex = useCallback((idx: number) => {
    setCurrentIndex(idx);
    setIsFlipped(false);
    savePosition.mutate({ topicId, cardIndex: idx });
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

  if (completed || !flashcards || flashcards.length === 0) {
    const pct = totalCards > 0 ? Math.round((knownCount / totalCards) * 100) : 0;
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto">
          <div className="w-20 h-20 rounded-full bg-teal-50 border-2 border-teal-200 flex items-center justify-center mb-6">
            <CheckCircle className="w-10 h-10 text-teal-500" />
          </div>
          <h2 className="text-3xl font-display font-800 mb-2 gradient-text">Deck Complete!</h2>
          <p className="text-muted-foreground mb-2">You reviewed all {totalCards} cards.</p>
          <p className="text-2xl font-display font-700 text-teal-600 mb-2">{pct}% mastered</p>
          <p className="text-sm text-muted-foreground mb-8">{knownCount} of {totalCards} cards marked as known</p>

          {/* Progress bar on completion */}
          <div className="w-full mb-8">
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => { goToIndex(0); setCompleted(false); setKnownCount(0); }}>
              <RotateCcw className="w-4 h-4 mr-2" /> Restart
            </Button>
            <Button
              className="btn-gradient"
              onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}/quiz`)}
            >
              Take Quiz →
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header with progress bar */}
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
              <span className="text-sm font-medium text-foreground truncate">{topic?.name}</span>
              <span className="text-sm text-muted-foreground shrink-0 ml-2">{currentIndex + 1} / {totalCards}</span>
            </div>
            {/* Progress bar */}
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        {/* Known count badge */}
        <div className="flex justify-end mb-4">
          <Badge variant="secondary" className="text-xs bg-teal-50 text-teal-700 border-teal-200">
            ✓ {knownCount} known
          </Badge>
        </div>

        {/* Flashcard */}
        <div className="flashcard-container mb-6" style={{ height: "340px" }}>
          <div className={cn("flashcard-inner", isFlipped && "flipped", swipeClass)}>
            {/* Front */}
            <div
              className="flashcard-front glass-card flex flex-col items-center justify-center p-8 cursor-pointer select-none"
              onClick={() => setIsFlipped(true)}
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 font-semibold">
                Question
              </span>
              <p className="text-xl font-semibold text-foreground text-center leading-relaxed">
                {currentCard?.front}
              </p>
              {currentCard?.hint && (
                <p className="mt-4 text-sm text-muted-foreground text-center italic">
                  Hint: {currentCard.hint}
                </p>
              )}
              <p className="mt-6 text-xs text-muted-foreground">Tap to reveal answer</p>
            </div>

            {/* Back */}
            <div
              className="flashcard-back glass-card flex flex-col items-center justify-center p-8 select-none border-teal-200"
              style={{ background: "oklch(0.97 0.012 195)" }}
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-teal-100 text-teal-700 border border-teal-300 font-semibold">
                Answer
              </span>
              <p className="text-lg text-foreground text-center leading-relaxed">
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
              onClick={() => { if (currentIndex > 0) goToIndex(currentIndex - 1); }}
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button className="btn-gradient px-6" onClick={() => setIsFlipped(true)}>
              Reveal Answer
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => goToIndex(Math.min(currentIndex + 1, totalCards - 1))}
              disabled={currentIndex === totalCards - 1}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-4">
            <Button
              size="lg"
              variant="outline"
              className="flex-1 max-w-[180px] border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => handleAnswer(false)}
            >
              <ThumbsDown className="w-5 h-5 mr-2" /> Still Learning
            </Button>
            <Button
              size="lg"
              className="flex-1 max-w-[180px] bg-teal-500 hover:bg-teal-600 text-white font-bold"
              onClick={() => handleAnswer(true)}
            >
              <ThumbsUp className="w-5 h-5 mr-2" /> Got It!
            </Button>
          </div>
        )}

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mt-6">
          {flashcards.slice(Math.max(0, currentIndex - 4), Math.min(totalCards, currentIndex + 5)).map((_, i) => {
            const idx = Math.max(0, currentIndex - 4) + i;
            return (
              <div
                key={idx}
                className={cn(
                  "rounded-full transition-all",
                  idx === currentIndex
                    ? "w-4 h-2 bg-teal-500"
                    : "w-2 h-2 bg-slate-200"
                )}
              />
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}

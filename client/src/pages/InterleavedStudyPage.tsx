import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { ArrowLeft, RotateCcw, CheckCircle, Zap, Shuffle, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { playGotIt, playStillLearning, playDeckComplete, playCardFlip } from "@/lib/sounds";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";

type Card = {
  id: number;
  front: string;
  back: string;
  topicId: number;
  topicName: string;
  frontImageUrl?: string | null;
  backImageUrl?: string | null;
};

export default function InterleavedStudyPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string }>();
  const [, navigate] = useLocation();
  usePageTitle("Mixed Review");

  const { data: topics } = trpc.topics.bySubject.useQuery(
    { subjectSlug: params.subjectSlug, examSlug: params.examSlug },
    { staleTime: 10 * 60 * 1000 }
  );
  const reviewCard = trpc.flashcards.reviewCard.useMutation();
  const utils = trpc.useUtils();

  // Fetch cards for all unlocked/passed topics
  const unlockedTopicIds = useMemo(
    () => (topics ?? []).filter((t) => t.status !== "locked").map((t) => t.id),
    [topics]
  );

  // We'll fetch cards per topic using individual queries — use a combined approach
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [cardsLoaded, setCardsLoaded] = useState(false);

  // Fetch cards for each topic sequentially using tRPC
  const flashcardQueries = trpc.useUtils();
  useEffect(() => {
    if (!unlockedTopicIds.length) return;
    const fetchAll = async () => {
      const results: Card[] = [];
      for (const topicId of unlockedTopicIds) {
        try {
          const cards = await flashcardQueries.flashcards.byTopic.fetch({ topicId });
          const topicName = topics?.find((t) => t.id === topicId)?.name ?? "Unknown";
          results.push(...(cards ?? []).map((c) => ({ ...c, topicId, topicName })));
        } catch {}
      }
      // Fisher-Yates shuffle for true interleaving
      for (let i = results.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [results[i], results[j]] = [results[j], results[i]];
      }
      setAllCards(results);
      setCardsLoaded(true);
    };
    fetchAll();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedTopicIds.join(",")]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [swipeClass, setSwipeClass] = useState("");
  const [knownCount, setKnownCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [cardEnterClass, setCardEnterClass] = useState("");
  const [showXpFloat, setShowXpFloat] = useState(false);

  const currentCard = allCards[currentIndex];
  const totalCards = allCards.length;
  const progressPct = totalCards > 0 ? (currentIndex / totalCards) * 100 : 0;

  const handleAnswer = useCallback(async (known: boolean) => {
    if (!currentCard || swipeClass) return;
    setSwipeClass(known ? "swipe-right" : "swipe-left");
    if (known) {
      setKnownCount((c) => c + 1);
      setShowXpFloat(true);
      playGotIt();
      setTimeout(() => setShowXpFloat(false), 1200);
    } else {
      playStillLearning();
    }
    try {
      await reviewCard.mutateAsync({ flashcardId: currentCard.id, quality: known ? 4 : 1, topicId: currentCard.topicId });
      utils.gamification.stats.invalidate();
    } catch {}
    setTimeout(() => {
      setSwipeClass("");
      setIsFlipped(false);
      if (currentIndex + 1 >= totalCards) {
        setCompleted(true);
        playDeckComplete();
      } else {
        setCardEnterClass("animate-card-enter-right");
        setCurrentIndex((i) => i + 1);
        setTimeout(() => setCardEnterClass(""), 350);
      }
    }, 380);
  }, [currentCard, currentIndex, totalCards, swipeClass, reviewCard, utils]);

  if (!cardsLoaded) {
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
          <div className="w-12 h-12 rounded-full border-4 border-violet-200 dark:border-violet-700 border-t-violet-500 animate-spin mb-4" />
          <p className="text-muted-foreground">Shuffling cards from all topics…</p>
        </div>
      </AppLayout>
    );
  }

  if (cardsLoaded && totalCards === 0) {
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto">
          <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center mb-6">
            <Shuffle className="w-10 h-10 text-slate-400" />
          </div>
          <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-2">No cards available</h2>
          <p className="text-muted-foreground mb-6">Unlock at least one topic in this subject to use Mixed Review mode.</p>
          <Button onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}>
            Browse topics
          </Button>
        </div>
      </AppLayout>
    );
  }

  if (completed) {
    const pct = totalCards > 0 ? Math.round((knownCount / totalCards) * 100) : 0;
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-violet-400 to-blue-500 flex items-center justify-center mb-6 shadow-xl">
            <CheckCircle className="w-12 h-12 text-white" />
          </div>
          <h2 className="text-3xl font-display font-800 tracking-tight mb-2 gradient-text">Session Complete!</h2>
          <p className="text-muted-foreground mb-2">You reviewed {totalCards} cards across {unlockedTopicIds.length} topics.</p>
          <p className="text-2xl font-display font-700 text-violet-600 dark:text-violet-400 mb-6">{pct}% mastered</p>
          <div className="flex gap-3 w-full">
            <Button variant="outline" className="flex-1" onClick={() => { setCurrentIndex(0); setCompleted(false); setKnownCount(0); }}>
              <RotateCcw className="w-4 h-4 mr-2" /> Restart
            </Button>
            <Button className="btn-gradient flex-1" onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}>
              Back to Subject <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}`)}
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <Shuffle className="w-3.5 h-3.5 text-violet-500" />
                <span className="text-base font-semibold text-foreground">Mixed Review</span>
              </div>
              <span className="text-base text-muted-foreground shrink-0 ml-2">{currentIndex + 1} / {totalCards}</span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        {/* Topic badge */}
        {currentCard && (
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700">
              {currentCard.topicName}
            </span>
            <span className="text-sm text-muted-foreground">✓ {knownCount} known</span>
          </div>
        )}

        {/* XP Float */}
        {showXpFloat && (
          <div className="fixed top-20 right-6 z-50 pointer-events-none">
            <div className="animate-xp-float flex items-center gap-1 bg-violet-500 text-white text-sm font-bold px-3 py-1 rounded-full shadow-lg">
              <Zap className="w-3.5 h-3.5" />+5 XP
            </div>
          </div>
        )}

        {/* Flashcard */}
        <div className={cn("flashcard-container mb-6 relative", cardEnterClass)}>
          <div className={cn("flashcard-inner", isFlipped && "flipped", swipeClass)}>
            {/* Front */}
            <div
              className="flashcard-front glass-card flex flex-col items-center justify-center p-4 sm:p-8 cursor-pointer select-none"
              onClick={() => { playCardFlip(); setIsFlipped(true); }}
            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700 font-semibold">
                Question
              </span>
              {currentCard?.frontImageUrl && (
                <img src={currentCard.frontImageUrl} alt="Card image" className="max-h-40 rounded-xl object-contain mb-3 border border-border" />
              )}
              <p className="text-base sm:text-lg font-semibold text-foreground text-center leading-relaxed">
                {currentCard?.front}
              </p>
              <p className="mt-6 text-sm text-muted-foreground">Tap to reveal answer</p>
            </div>
            {/* Back */}
            <div
              className="flashcard-back glass-card flex flex-col items-center justify-center p-4 sm:p-8 select-none border-violet-200 dark:border-violet-700 overflow-y-auto bg-primary/10"

            >
              <span className="mb-4 text-xs px-3 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-300 dark:border-violet-700 font-semibold">
                Answer
              </span>
              {currentCard?.backImageUrl && (
                <img src={currentCard.backImageUrl} alt="Card image" className="max-h-40 rounded-xl object-contain mb-3 border border-violet-200 dark:border-violet-700" />
              )}
              <p className="text-base sm:text-base text-foreground text-center leading-relaxed">
                {currentCard?.back}
              </p>
            </div>
          </div>
        </div>

        {/* Controls */}
        {!isFlipped ? (
          <div className="flex items-center justify-center">
            <Button className="btn-gradient px-8" onClick={() => setIsFlipped(true)}>
              Reveal Answer
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => handleAnswer(false)}
              className="flex flex-col items-center justify-center rounded-xl studola-card border-2 border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:bg-red-900/30 px-6 py-3 transition-all active:scale-95 hover:shadow-md flex-1 max-w-[140px]"
            >
              <span className="text-sm font-bold">Struggled</span>
              <span className="text-[10px] mt-1 opacity-70">Review soon</span>
            </button>
            <button
              onClick={() => handleAnswer(true)}
              className="flex flex-col items-center justify-center rounded-xl studola-card border-2 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:bg-violet-900/30 px-6 py-3 transition-all active:scale-95 hover:shadow-md flex-1 max-w-[140px]"
            >
              <span className="text-sm font-bold">Got It</span>
              <span className="text-[10px] mt-1 opacity-70">Good interval</span>
            </button>
          </div>
        )}

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mt-6">
          {allCards.slice(Math.max(0, currentIndex - 4), Math.min(totalCards, currentIndex + 5)).map((_, i) => {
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

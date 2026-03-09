/**
 * DeckStudyModes.tsx
 * Three Quizlet-style study modes for custom decks:
 *  1. Learn Mode  — adaptive loop: flashcard → MC question → repeat until mastered
 *  2. Flashcard Mode — simple flip loop through all cards
 *  3. Quiz Mode   — MC questions only; optional Exam Mode (timer, no going back)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { trpc } from "@/lib/trpc";
import ImageOcclusionStudy from "@/components/ImageOcclusionStudy";
import { parseOcclusionData } from "@shared/types";
import {
  Brain,
  BookOpen,
  ClipboardList,
  ArrowLeft,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Check,
  X,
  Clock,
  Zap,
  Trophy,
  AlertTriangle,
} from "lucide-react";
import { MatchingCardStudy } from "@/components/MatchingCardStudy";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DeckCard {
  id: number;
  front: string;
  back: string;
  frontImageUrl?: string | null;
  backImageUrl?: string | null;
  cardType?: "basic" | "cloze" | "matching" | "image_occlusion" | null;
  occlusionData?: string | null;
}

interface MCQuestion {
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: "A" | "B" | "C" | "D";
  explanation: string;
}

type StudyMode = "learn" | "flashcards" | "quiz";

// ─── Mode Selector ────────────────────────────────────────────────────────────

interface ModeSelectorProps {
  deckTitle: string;
  cardCount: number;
  onSelect: (mode: StudyMode) => void;
  onClose: () => void;
}

export function DeckModeSelector({ deckTitle, cardCount, onSelect, onClose }: ModeSelectorProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 py-8">
      <div className="text-center mb-2">
        <h2 className="text-2xl font-bold">{deckTitle}</h2>
        <p className="text-muted-foreground mt-1">{cardCount} cards · Choose how to study</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl">
        {/* Learn Mode */}
        <button
          onClick={() => onSelect("learn")}
          className="medola-card group flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-transparent bg-card hover:border-violet-400 hover:bg-violet-50 dark:bg-violet-900/30 transition-all text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center group-hover:bg-violet-200 transition-colors">
            <Brain className="w-6 h-6 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <p className="font-semibold text-base">Learn</p>
            <p className="text-sm text-muted-foreground mt-0.5">Flashcards + questions mixed until you know it all</p>
          </div>
          <Badge variant="secondary" className="text-xs">Recommended</Badge>
        </button>

        {/* Flashcard Mode */}
        <button
          onClick={() => onSelect("flashcards")}
          className="medola-card group flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-transparent bg-card hover:border-blue-400 hover:bg-blue-50 dark:bg-blue-900/30 transition-all text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center group-hover:bg-blue-200 transition-colors">
            <BookOpen className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="font-semibold text-base">Flashcards</p>
            <p className="text-sm text-muted-foreground mt-0.5">Flip through all cards at your own pace</p>
          </div>
        </button>

        {/* Quiz Mode */}
        <button
          onClick={() => onSelect("quiz")}
          className="medola-card group flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-transparent bg-card hover:border-purple-400 hover:bg-purple-50 dark:bg-purple-900/30 transition-all text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center group-hover:bg-purple-200 transition-colors">
            <ClipboardList className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <p className="font-semibold text-base">Quiz</p>
            <p className="text-sm text-muted-foreground mt-0.5">Multiple choice questions · includes Exam Mode</p>
          </div>
        </button>
      </div>

      <Button variant="ghost" size="sm" onClick={onClose} className="mt-2">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to deck
      </Button>
    </div>
  );
}

// ─── Flashcard Mode ───────────────────────────────────────────────────────────

interface FlashcardModeProps {
  cards: DeckCard[];
  deckId: number;
  onClose: () => void;
}

export function FlashcardMode({ cards, deckId, onClose }: FlashcardModeProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffled] = useState(() => [...cards].sort(() => Math.random() - 0.5));
  const startTime = useRef(Date.now());
  const saveResult = trpc.customDecks.saveResult.useMutation();

  const card = shuffled[index];
  const progress = ((index + 1) / shuffled.length) * 100;

  const next = () => { setFlipped(false); setTimeout(() => setIndex((i) => Math.min(i + 1, shuffled.length - 1)), 150); };
  const prev = () => { setFlipped(false); setTimeout(() => setIndex((i) => Math.max(i - 1, 0)), 150); };

  const handleDone = () => {
    saveResult.mutate({ deckId, mode: "flashcards", totalCards: shuffled.length, masteredCards: shuffled.length, durationSeconds: Math.round((Date.now() - startTime.current) / 1000) });
    onClose();
  };

  return (
    <div className="flex flex-col items-center gap-6 py-6 min-h-[60vh]">
      {/* Header */}
      <div className="w-full flex items-center justify-between max-w-2xl">
        <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
        <span className="text-base text-muted-foreground font-medium">{index + 1} / {shuffled.length}</span>
        <div className="w-16" />
      </div>

      <Progress value={progress} className="w-full max-w-2xl h-1.5" />

      {/* Card — matching and image_occlusion cards get their own UI, others get the flip card */}
      {card.cardType === "matching" ? (
        <div className="w-full max-w-2xl">
          <MatchingCardStudy
            prompt={card.front}
            back={card.back}
            onComplete={(_correct, _total) => {
              if (index < shuffled.length - 1) next();
            }}
            onSkip={next}
          />
        </div>
      ) : card.cardType === "image_occlusion" ? (
        <div className="w-full max-w-2xl">
          {(() => {
            const od = parseOcclusionData(card.occlusionData ?? null);
            if (!od) return <div className="text-center text-muted-foreground py-8">No occlusion data found for this card.</div>;
            return (
              <div className="flex flex-col gap-3">
                <p className="text-base font-medium text-center text-foreground">{card.front}</p>
                <ImageOcclusionStudy
                  data={od}
                  onComplete={(score) => {
                    if (index < shuffled.length - 1) next();
                    else {
                      saveResult.mutate({ deckId, mode: "flashcards", totalCards: shuffled.length, masteredCards: Math.round(score * shuffled.length), durationSeconds: Math.round((Date.now() - startTime.current) / 1000) });
                      onClose();
                    }
                  }}
                />
              </div>
            );
          })()}
        </div>
      ) : (
        <div
          className="w-full max-w-2xl cursor-pointer select-none"
          style={{ perspective: "1000px" }}
          onClick={() => setFlipped((f) => !f)}
        >
          <div
            className="relative w-full transition-transform duration-500"
            style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", minHeight: "260px" }}
          >
            {/* Front */}
            <div
              className="absolute inset-0 rounded-2xl border bg-card flex flex-col items-center justify-center p-8 text-center"
              style={{ backfaceVisibility: "hidden" }}
            >
              {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-4 border" />}
              <p className="text-xl font-semibold leading-relaxed">{card.front}</p>
              <p className="text-sm text-muted-foreground mt-4">Click to reveal answer</p>
            </div>
            {/* Back */}
            <div
              className="absolute inset-0 rounded-2xl border bg-violet-50 dark:bg-violet-900/20 dark:bg-violet-950/30 flex flex-col items-center justify-center p-8 text-center"
              style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
            >
              {card.backImageUrl && <img src={card.backImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-4 border" />}
              <p className="text-xl font-semibold text-violet-800 dark:text-violet-200 leading-relaxed">{card.back}</p>
            </div>
          </div>
        </div>
      )}
      {/* Navigation — only for non-matching cards */}
      {card.cardType !== "matching" && (
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={prev} disabled={index === 0}><ChevronLeft className="w-5 h-5" /></Button>
          <Button variant="outline" size="icon" onClick={next} disabled={index === shuffled.length - 1}><ChevronRight className="w-5 h-5" /></Button>
        </div>
      )}
      {index === shuffled.length - 1 && (flipped || card.cardType === "matching") && (
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => { setIndex(0); setFlipped(false); }}><RotateCcw className="w-4 h-4 mr-2" />Restart</Button>
          <Button onClick={handleDone}><Check className="w-4 h-4 mr-2" />Done</Button>
        </div>
      )}
    </div>
  );
}

// ─── Learn Mode ───────────────────────────────────────────────────────────────
// Adaptive loop: flashcard → MC question → re-queue wrong answers until all mastered

interface LearnModeProps {
  cards: DeckCard[];
  deckId: number;
  onClose: () => void;
}

type LearnItem =
  | { type: "flashcard"; card: DeckCard; mastered: boolean }
  | { type: "mc"; question: MCQuestion; cardFront: string };

export function LearnMode({ cards, deckId, onClose }: LearnModeProps) {
  const [phase, setPhase] = useState<"loading" | "studying" | "complete">("loading");
  const [queue, setQueue] = useState<LearnItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [masteredCount, setMasteredCount] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [mcQuestions, setMCQuestions] = useState<MCQuestion[]>([]);

  const generateMC = trpc.customDecks.generateMCForDeck.useMutation();
  const saveResult = trpc.customDecks.saveResult.useMutation();
  const startTime = useRef(Date.now());

  // Build initial queue: flashcard for each card, then MC questions interspersed
  const buildQueue = useCallback((questions: MCQuestion[]) => {
    const shuffledCards = [...cards].sort(() => Math.random() - 0.5);
    const items: LearnItem[] = [];

    // Round 1: all flashcards
    shuffledCards.forEach((card) => {
      items.push({ type: "flashcard", card, mastered: false });
    });

    // Intersperse MC questions after every 3 flashcards
    const mcItems: LearnItem[] = questions.slice(0, Math.min(questions.length, Math.ceil(cards.length / 2))).map((q, i) => ({
      type: "mc",
      question: q,
      cardFront: shuffledCards[i % shuffledCards.length]?.front ?? "",
    }));

    // Insert MC items at intervals
    const final: LearnItem[] = [];
    let mcIdx = 0;
    items.forEach((item, i) => {
      final.push(item);
      if ((i + 1) % 3 === 0 && mcIdx < mcItems.length) {
        final.push(mcItems[mcIdx++]);
      }
    });

    setQueue(final);
    setPhase("studying");
  }, [cards]);

  useEffect(() => {
    if (cards.length < 2) {
      // Not enough cards for MC — just flashcard mode
      const items: LearnItem[] = cards.map((card) => ({ type: "flashcard", card, mastered: false }));
      setQueue(items);
      setPhase("studying");
      return;
    }
    generateMC.mutate({ deckId }, {
      onSuccess: (questions) => {
        setMCQuestions(questions);
        buildQueue(questions);
      },
      onError: () => {
        // Fall back to flashcard-only if MC generation fails
        const items: LearnItem[] = cards.map((card) => ({ type: "flashcard", card, mastered: false }));
        setQueue(items);
        setPhase("studying");
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalItems = queue.length;
  const current = queue[currentIndex];
  const progress = totalItems > 0 ? (currentIndex / totalItems) * 100 : 0;

  const handleFlashcardRate = (knew: boolean) => {
    setQueue((prev) => {
      const updated = [...prev];
      if (updated[currentIndex]?.type === "flashcard") {
        (updated[currentIndex] as { type: "flashcard"; card: DeckCard; mastered: boolean }).mastered = knew;
      }
      return updated;
    });
    if (knew) {
      setMasteredCount((c) => c + 1);
    } else {
      // Re-queue at end if they didn't know it
      setQueue((prev) => {
        const item = prev[currentIndex];
        if (!item) return prev;
        return [...prev, { ...item }];
      });
    }
    setFlipped(false);
    if (currentIndex + 1 >= queue.length && knew) {
      setPhase("complete");
    } else {
      setCurrentIndex((i) => i + 1);
    }
  };

  const handleMCAnswer = (option: string) => {
    if (selectedOption) return; // already answered
    setSelectedOption(option);
    setShowExplanation(true);
  };

  const handleMCNext = () => {
    setSelectedOption(null);
    setShowExplanation(false);
    if (currentIndex + 1 >= queue.length) {
      setPhase("complete");
    } else {
      setCurrentIndex((i) => i + 1);
    }
  };

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
        <div className="w-10 h-10 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground text-base">Generating your personalized study session…</p>
      </div>
    );
  }

  if (phase === "complete") {
    const handleLearnDone = () => {
      saveResult.mutate({ deckId, mode: "learn", totalCards: cards.length, masteredCards: masteredCount, durationSeconds: Math.round((Date.now() - startTime.current) / 1000) });
      onClose();
    };
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-6 text-center">
        <div className="w-16 h-16 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
          <Trophy className="w-8 h-8 text-violet-600 dark:text-violet-400" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Session Complete!</h2>
          <p className="text-muted-foreground mt-1">You went through {totalItems} items and mastered {masteredCount} cards.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => { setCurrentIndex(0); setMasteredCount(0); setFlipped(false); buildQueue(mcQuestions); setPhase("studying"); startTime.current = Date.now(); }}>
            <RotateCcw className="w-4 h-4 mr-2" />Study Again
          </Button>
          <Button onClick={handleLearnDone}><Check className="w-4 h-4 mr-2" />Done</Button>
        </div>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div className="flex flex-col items-center gap-5 py-6 min-h-[60vh]">
      {/* Header */}
      <div className="w-full flex items-center justify-between max-w-2xl">
        <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            {current.type === "flashcard" ? "Flashcard" : "Question"}
          </Badge>
          <span className="text-base text-muted-foreground">{currentIndex + 1} / {totalItems}</span>
        </div>
        <div className="w-16" />
      </div>

      <Progress value={progress} className="w-full max-w-2xl h-1.5" />

      {/* Flashcard item — matching/image_occlusion cards get their own UI */}
      {current.type === "flashcard" && (
        current.card.cardType === "matching" ? (
          <div className="w-full max-w-2xl">
            <MatchingCardStudy
              prompt={current.card.front}
              back={current.card.back}
              onComplete={(_correct, _total) => handleFlashcardRate(true)}
              onSkip={() => handleFlashcardRate(true)}
            />
          </div>
        ) : current.card.cardType === "image_occlusion" ? (
          <div className="w-full max-w-2xl">
            {(() => {
              const od = parseOcclusionData(current.card.occlusionData ?? null);
              if (!od) return <div className="text-center text-muted-foreground py-8">No occlusion data found for this card.</div>;
              return (
                <div className="flex flex-col gap-3">
                  <p className="text-base font-medium text-center text-foreground">{current.card.front}</p>
                  <ImageOcclusionStudy
                    data={od}
                    onComplete={(score) => handleFlashcardRate(score >= 0.5)}
                  />
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="w-full max-w-2xl flex flex-col items-center gap-4">
            <div
              className="w-full cursor-pointer select-none"
              style={{ perspective: "1000px" }}
              onClick={() => setFlipped((f) => !f)}
            >
              <div
                className="relative w-full transition-transform duration-500"
                style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", minHeight: "220px" }}
              >
                <div className="absolute inset-0 rounded-2xl border bg-card flex flex-col items-center justify-center p-8 text-center" style={{ backfaceVisibility: "hidden" }}>
                  {current.card.frontImageUrl && <img src={current.card.frontImageUrl} alt="" className="max-h-28 rounded-xl object-contain mb-3 border" />}
                  <p className="text-xl font-semibold leading-relaxed">{current.card.front}</p>
                  <p className="text-sm text-muted-foreground mt-3">Click to reveal</p>
                </div>
                <div className="absolute inset-0 rounded-2xl border bg-violet-50 dark:bg-violet-900/20 dark:bg-violet-950/30 flex flex-col items-center justify-center p-8 text-center" style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
                  {current.card.backImageUrl && <img src={current.card.backImageUrl} alt="" className="max-h-28 rounded-xl object-contain mb-3 border" />}
                  <p className="text-xl font-semibold text-violet-800 dark:text-violet-200 leading-relaxed">{current.card.back}</p>
                </div>
              </div>
            </div>
            {flipped && (
              <div className="flex gap-3 w-full max-w-sm">
                <Button variant="outline" className="flex-1 border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20" onClick={() => handleFlashcardRate(false)}>
                  <X className="w-4 h-4 mr-2" />Still Learning
                </Button>
                <Button className="flex-1 bg-violet-500 hover:bg-violet-600 text-white" onClick={() => handleFlashcardRate(true)}>
                  <Check className="w-4 h-4 mr-2" />Got It
                </Button>
              </div>
            )}
          </div>
        )
      )}
      {/* MC item */}
      {current.type === "mc" && (
        <div className="w-full max-w-2xl flex flex-col gap-4">
          <div className="medola-card rounded-2xl border bg-card p-6">
            <p className="text-xs font-medium text-purple-600 mb-2 uppercase tracking-wide">Multiple Choice</p>
            <p className="text-lg font-semibold leading-relaxed">{current.question.question}</p>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {(["A", "B", "C", "D"] as const).map((opt) => {
              const text = current.question[`option${opt}` as keyof typeof current.question] as string;
              const isCorrect = opt === current.question.correctOption;
              const isSelected = selectedOption === opt;
              let cls = "w-full text-left p-5 rounded-xl medola-card border-2 transition-all ";
              if (!selectedOption) {
                cls += "hover:border-purple-300 hover:bg-purple-50 dark:bg-purple-900/30 border-border bg-card";
              } else if (isCorrect) {
                cls += "border-violet-400 bg-violet-50 dark:bg-violet-900/20 dark:bg-violet-950/30";
              } else if (isSelected && !isCorrect) {
                cls += "border-red-400 bg-red-50 dark:bg-red-900/20 dark:bg-red-950/30";
              } else {
                cls += "border-border bg-card opacity-60";
              }
              return (
                <button key={opt} className={cls} onClick={() => handleMCAnswer(opt)} disabled={!!selectedOption}>
                  <span className="font-semibold mr-2">{opt}.</span>{text}
                  {selectedOption && isCorrect && <Check className="inline w-4 h-4 ml-2 text-violet-600 dark:text-violet-400" />}
                  {isSelected && !isCorrect && <X className="inline w-4 h-4 ml-2 text-red-500" />}
                </button>
              );
            })}
          </div>

          {showExplanation && (
            <div className="rounded-xl medola-card border bg-muted/40 p-6 text-base">
              <p className="font-medium mb-1">Explanation</p>
              <p className="text-muted-foreground">{current.question.explanation}</p>
            </div>
          )}

          {selectedOption && (
            <Button onClick={handleMCNext} className="self-end">
              Continue <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Quiz Mode ────────────────────────────────────────────────────────────────

interface QuizModeProps {
  cards: DeckCard[];
  deckId: number;
  onClose: () => void;
}

export function QuizMode({ cards, deckId, onClose }: QuizModeProps) {
  const [phase, setPhase] = useState<"setup" | "loading" | "quiz" | "results">("setup");
  const [examMode, setExamMode] = useState(false);
  const [questions, setQuestions] = useState<MCQuestion[]>([]);
  const [answers, setAnswers] = useState<(string | null)[]>([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const generateMC = trpc.customDecks.generateMCForDeck.useMutation();
  const saveResult = trpc.customDecks.saveResult.useMutation();
  const startTime = useRef(Date.now());

  const startQuiz = (withExamMode: boolean) => {
    startTime.current = Date.now();
    setExamMode(withExamMode);
    setPhase("loading");
    generateMC.mutate({ deckId }, {
      onSuccess: (qs) => {
        setQuestions(qs);
        setAnswers(new Array(qs.length).fill(null));
        setCurrentQ(0);
        if (withExamMode) {
          // 90 seconds per question
          setTimeLeft(qs.length * 90);
        }
        setPhase("quiz");
      },
    });
  };

  // Exam mode timer
  useEffect(() => {
    if (phase === "quiz" && examMode && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((t) => {
          if (t <= 1) {
            clearInterval(timerRef.current!);
            setPhase("results");
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase, examMode, timeLeft]);

  const handleAnswer = (opt: string) => {
    if (examMode) {
      // In exam mode: select and immediately advance
      setAnswers((prev) => { const a = [...prev]; a[currentQ] = opt; return a; });
      if (currentQ + 1 < questions.length) {
        setCurrentQ((q) => q + 1);
      } else {
        clearInterval(timerRef.current!);
        setPhase("results");
      }
    } else {
      // In regular mode: show explanation first
      setAnswers((prev) => { const a = [...prev]; a[currentQ] = opt; return a; });
      setShowExplanation(true);
    }
  };

  const handleNext = () => {
    setShowExplanation(false);
    if (currentQ + 1 < questions.length) {
      setCurrentQ((q) => q + 1);
    } else {
      setPhase("results");
    }
  };

  const score = answers.filter((a, i) => a === questions[i]?.correctOption).length;
  const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  // Setup screen
  if (phase === "setup") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-6 text-center">
        <div className="w-14 h-14 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
          <ClipboardList className="w-7 h-7 text-purple-600" />
        </div>
        <div>
          <h2 className="text-xl font-bold">Quiz Mode</h2>
          <p className="text-muted-foreground mt-1 text-base">AI will generate multiple choice questions from your deck</p>
        </div>
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <Button className="w-full" onClick={() => startQuiz(false)}>
            <ClipboardList className="w-4 h-4 mr-2" />Start Quiz
          </Button>
          <Button variant="outline" className="w-full border-orange-300 dark:border-orange-700 text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:bg-orange-900/20" onClick={() => startQuiz(true)}>
            <Zap className="w-4 h-4 mr-2" />Exam Mode
            <span className="ml-2 text-xs opacity-70">(timer · no going back)</span>
          </Button>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
        <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground text-base">Generating quiz questions…</p>
      </div>
    );
  }

  if (phase === "results") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-6 text-center max-w-2xl mx-auto">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center ${pct >= 70 ? "bg-violet-100 dark:bg-violet-900/30" : "bg-red-100 dark:bg-red-900/30"}`}>
          {pct >= 70 ? <Trophy className="w-8 h-8 text-violet-600 dark:text-violet-400" /> : <AlertTriangle className="w-8 h-8 text-red-500" />}
        </div>
        <div>
          <h2 className="text-3xl font-bold">{pct}%</h2>
          <p className="text-muted-foreground mt-1">{score} / {questions.length} correct</p>
          {pct >= 90 && <p className="text-violet-600 dark:text-violet-400 font-medium mt-2">Excellent! You've mastered this material.</p>}
          {pct >= 70 && pct < 90 && <p className="text-blue-600 dark:text-blue-400 font-medium mt-2">Good job! Review the missed questions.</p>}
          {pct < 70 && <p className="text-red-600 dark:text-red-400 font-medium mt-2">Keep studying — try Learn Mode to reinforce weak areas.</p>}
        </div>

        {/* Review wrong answers */}
        <div className="w-full text-left space-y-3 max-h-64 overflow-y-auto">
          {questions.map((q, i) => {
            const userAns = answers[i];
            const correct = userAns === q.correctOption;
            if (correct) return null;
            return (
              <div key={i} className="rounded-xl medola-card border border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/20 dark:bg-red-950/20 p-6 text-base">
                <p className="font-medium text-red-800 dark:text-red-200">{q.question}</p>
                <p className="text-red-600 dark:text-red-400 mt-1">Your answer: {userAns ? q[`option${userAns}` as keyof typeof q] : "—"}</p>
                <p className="text-violet-700 dark:text-violet-300">Correct: {q[`option${q.correctOption}` as keyof typeof q] as string}</p>
                <p className="text-muted-foreground mt-1">{q.explanation}</p>
              </div>
            );
          })}
        </div>

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => { setCurrentQ(0); setAnswers(new Array(questions.length).fill(null)); setPhase("quiz"); if (examMode) setTimeLeft(questions.length * 90); startTime.current = Date.now(); }}>
            <RotateCcw className="w-4 h-4 mr-2" />Retry
          </Button>
          <Button onClick={() => { saveResult.mutate({ deckId, mode: examMode ? "quiz_exam" : "quiz", totalCards: questions.length, masteredCards: score, score: pct, durationSeconds: Math.round((Date.now() - startTime.current) / 1000) }); onClose(); }}><Check className="w-4 h-4 mr-2" />Done</Button>
        </div>
      </div>
    );
  }

  // Active quiz
  const q = questions[currentQ];
  if (!q) return null;
  const userAnswer = answers[currentQ];
  const progress = ((currentQ) / questions.length) * 100;

  return (
    <div className="flex flex-col items-center gap-5 py-6 min-h-[60vh]">
      {/* Header */}
      <div className="w-full flex items-center justify-between max-w-2xl">
        {!examMode ? (
          <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
        ) : (
          <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
            <Zap className="w-4 h-4" />
            <span className="text-sm font-semibold">Exam Mode</span>
          </div>
        )}
        <span className="text-base text-muted-foreground font-medium">{currentQ + 1} / {questions.length}</span>
        {examMode ? (
          <div className="flex items-center gap-1 text-orange-600 dark:text-orange-400 font-mono font-semibold">
            <Clock className="w-4 h-4" />{formatTime(timeLeft)}
          </div>
        ) : <div className="w-16" />}
      </div>

      <Progress value={progress} className="w-full max-w-2xl h-1.5" />

      <div className="w-full max-w-2xl flex flex-col gap-4">
        <div className="medola-card rounded-2xl border bg-card p-6">
          <p className="text-lg font-semibold leading-relaxed">{q.question}</p>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {(["A", "B", "C", "D"] as const).map((opt) => {
            const text = q[`option${opt}` as keyof typeof q] as string;
            const isCorrect = opt === q.correctOption;
            const isSelected = userAnswer === opt;
            let cls = "w-full text-left p-5 rounded-xl medola-card border-2 transition-all ";
            if (examMode) {
              cls += isSelected ? "border-purple-400 bg-purple-50 dark:bg-purple-900/20 dark:bg-purple-950/30" : "hover:border-purple-300 hover:bg-purple-50 dark:bg-purple-900/30 border-border bg-card";
            } else if (!userAnswer) {
              cls += "hover:border-purple-300 hover:bg-purple-50 dark:bg-purple-900/30 border-border bg-card";
            } else if (isCorrect) {
              cls += "border-violet-400 bg-violet-50 dark:bg-violet-900/20 dark:bg-violet-950/30";
            } else if (isSelected) {
              cls += "border-red-400 bg-red-50 dark:bg-red-900/20 dark:bg-red-950/30";
            } else {
              cls += "border-border bg-card opacity-60";
            }
            return (
              <button key={opt} className={cls} onClick={() => handleAnswer(opt)} disabled={!examMode && !!userAnswer}>
                <span className="font-semibold mr-2">{opt}.</span>{text}
                {!examMode && userAnswer && isCorrect && <Check className="inline w-4 h-4 ml-2 text-violet-600 dark:text-violet-400" />}
                {!examMode && isSelected && !isCorrect && <X className="inline w-4 h-4 ml-2 text-red-500" />}
              </button>
            );
          })}
        </div>

        {!examMode && showExplanation && (
          <div className="rounded-xl medola-card border bg-muted/40 p-6 text-base">
            <p className="font-medium mb-1">Explanation</p>
            <p className="text-muted-foreground">{q.explanation}</p>
          </div>
        )}

        {!examMode && userAnswer && (
          <Button onClick={handleNext} className="self-end">
            {currentQ + 1 < questions.length ? <><ChevronRight className="w-4 h-4 mr-1" />Next</> : <><Check className="w-4 h-4 mr-1" />Finish</>}
          </Button>
        )}
      </div>
    </div>
  );
}

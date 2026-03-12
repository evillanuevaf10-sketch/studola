import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  playGotIt,
  playStillLearning,
  playQuizCorrect,
  playQuizWrong,
  playDeckComplete,
  playCardFlip,
} from "@/lib/sounds";
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trophy,
  Zap,
  ChevronLeft,
  BookOpen,
  Brain,
  Flame,
  Star,
  ArrowRight,
  Eye,
  Timer,
  Send,
  Loader2,
  Mic,
  MicOff,
} from "lucide-react";
import { useSpeechToText } from "@/hooks/useSpeechToText";

// ─── Types ────────────────────────────────────────────────────────────────────

type Card = {
  id: number;
  front: string;
  back: string;
  frontImageUrl: string | null;
  backImageUrl: string | null;
  isNew: boolean;
  srsStatus: string;
};

type QuestionType = "TRUE_FALSE" | "MULTIPLE_CHOICE" | "FEYNMAN";

interface QuizCard extends Card {
  questionType: QuestionType;
  /** For T/F: the statement and whether it's true */
  tfStatement?: string;
  tfIsTrue?: boolean;
  /** For MC: the options */
  mcOptions?: string[];
}

type SessionPhase = "loading" | "intro" | "batch_intro" | "quiz" | "batch_summary" | "complete";

const BATCH_SIZE = 5;

// ─── Session Persistence ────────────────────────────────────────────────────

interface SavedSession {
  allCardIds: number[];
  unseenCardIds: number[];
  rolloverCardIds: number[];
  masteredCardIds: number[];
  batchNumber: number;
  totalMissed: number;
  cardPrevQuestionType: [number, QuestionType][];
}

function getSessionKey(deckId: number): string {
  return `learn-session-${deckId}`;
}

function saveSessionToStorage(deckId: number, session: SavedSession): void {
  try {
    localStorage.setItem(getSessionKey(deckId), JSON.stringify(session));
  } catch { /* quota exceeded — silently ignore */ }
}

function loadSessionFromStorage(deckId: number): SavedSession | null {
  try {
    const raw = localStorage.getItem(getSessionKey(deckId));
    if (!raw) return null;
    return JSON.parse(raw) as SavedSession;
  } catch { return null; }
}

function clearSessionFromStorage(deckId: number): void {
  try { localStorage.removeItem(getSessionKey(deckId)); } catch {}
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickRandomQuestionType(allCards: Card[]): QuestionType {
  // If fewer than 4 cards total, can't do MC (need 3 distractors)
  const types: QuestionType[] = allCards.length >= 4
    ? ["TRUE_FALSE", "MULTIPLE_CHOICE", "FEYNMAN"]
    : ["TRUE_FALSE", "FEYNMAN"];
  return types[Math.floor(Math.random() * types.length)];
}

function pickDifferentQuestionType(previous: QuestionType, allCards: Card[]): QuestionType {
  const types: QuestionType[] = allCards.length >= 4
    ? ["TRUE_FALSE", "MULTIPLE_CHOICE", "FEYNMAN"]
    : ["TRUE_FALSE", "FEYNMAN"];
  const filtered = types.filter((t) => t !== previous);
  if (filtered.length === 0) return types[Math.floor(Math.random() * types.length)];
  return filtered[Math.floor(Math.random() * filtered.length)];
}

function generateMCOptions(correctBack: string, allCards: Card[]): string[] {
  // Pick distractors that are similar in length to the correct answer for plausibility
  const others = allCards.filter((c) => c.back !== correctBack);
  const targetLen = correctBack.length;
  const sorted = [...others].sort((a, b) => Math.abs(a.back.length - targetLen) - Math.abs(b.back.length - targetLen));
  // Take top candidates (similar length) then shuffle to randomize among them
  const topPool = sorted.slice(0, Math.max(6, Math.ceil(sorted.length * 0.4)));
  const distractors = shuffleArray(topPool).slice(0, 3).map((c) => c.back);
  return shuffleArray([correctBack, ...distractors]);
}

function generateTFStatement(card: Card, allCards: Card[]): { statement: string; isTrue: boolean } {
  // 50% chance: true statement (correct pairing) or false (swap with a plausible wrong answer)
  const isTrue = Math.random() > 0.5;

  // Helper: turn a question-front + answer-back into a clean declarative sentence
  function toDeclarative(front: string, back: string): string {
    const f = front.trim();
    const b = back.trim();
    // If front is a question like "What is X?" → "X is <back>."
    if (f.endsWith("?")) {
      // Try to extract the subject from common question patterns
      const whatIs = f.match(/^(?:What|Who|Where|When|Why|How)\s+(?:is|are|was|were|does|do|did)\s+(.+?)\??$/i);
      if (whatIs) {
        return `${whatIs[1].charAt(0).toUpperCase() + whatIs[1].slice(1)} is ${b.charAt(0).toLowerCase() + b.slice(1)}${b.endsWith(".") ? "" : "."}`;
      }
      // Fallback: just convert "Q?" → "Q — answer."
      return `${f.slice(0, -1)} — ${b}${b.endsWith(".") ? "" : "."}`;
    }
    // Front is already a term/concept: "<Front> refers to <back>."
    return `${f} refers to ${b.charAt(0).toLowerCase() + b.slice(1)}${b.endsWith(".") ? "" : "."}`;
  }

  if (isTrue) {
    return { statement: toDeclarative(card.front, card.back), isTrue: true };
  } else {
    // Pick a plausible wrong answer from cards with similar-length backs (more plausible)
    const others = allCards.filter((c) => c.id !== card.id && c.back !== card.back);
    if (others.length === 0) {
      return { statement: toDeclarative(card.front, card.back), isTrue: true };
    }
    // Prefer cards with similar back length for plausibility
    const targetLen = card.back.length;
    const sorted = [...others].sort((a, b) => Math.abs(a.back.length - targetLen) - Math.abs(b.back.length - targetLen));
    const topCandidates = sorted.slice(0, Math.max(3, Math.ceil(sorted.length * 0.3)));
    const wrong = topCandidates[Math.floor(Math.random() * topCandidates.length)];
    return { statement: toDeclarative(card.front, wrong.back), isTrue: false };
  }
}

function prepareQuizCard(card: Card, questionType: QuestionType, allCards: Card[]): QuizCard {
  const qc: QuizCard = { ...card, questionType };
  if (questionType === "TRUE_FALSE") {
    const tf = generateTFStatement(card, allCards);
    qc.tfStatement = tf.statement;
    qc.tfIsTrue = tf.isTrue;
  } else if (questionType === "MULTIPLE_CHOICE") {
    qc.mcOptions = generateMCOptions(card.back, allCards);
  }
  // FEYNMAN: no extra prep needed, user types explanation
  return qc;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

/** Intro screen shown before the session starts */
function SessionIntroScreen({
  totalCards,
  deckName,
  onStart,
  onBack,
  hasSavedSession,
  onResume,
  savedProgress,
}: {
  totalCards: number;
  deckName: string;
  onStart: () => void;
  onBack: () => void;
  hasSavedSession?: boolean;
  onResume?: () => void;
  savedProgress?: { mastered: number; total: number };
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border/40">
        <button onClick={onBack} className="text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-base text-muted-foreground truncate">{deckName}</span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-lg mx-auto w-full">
        <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-8">
          <Brain className="w-10 h-10 text-primary" />
        </div>

        <h1 className="text-3xl font-display font-black tracking-tight text-foreground mb-2 text-center">Learn Mode</h1>
        <p className="text-muted-foreground text-center mb-10 leading-relaxed">
          Master every card through adaptive quizzing. You'll study in batches of {BATCH_SIZE} — the session ends only when you've mastered 100% of the deck.
        </p>

        <div className="w-full glass-card rounded-xl p-6 text-center mb-8">
          <div className="text-4xl font-black text-primary mb-1">{totalCards}</div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Total Cards</div>
        </div>

        <div className="w-full space-y-3 mb-10">
          {[
            { icon: Eye, label: "Learn the cards", desc: "See each flashcard front & back" },
            { icon: Brain, label: "Get quizzed", desc: "True/False, Multiple Choice, or explain in your own words" },
            { icon: CheckCircle2, label: "Master every card", desc: "Wrong answers come back until you get them right" },
          ].map(({ icon: Icon, label, desc }) => (
            <div key={label} className="flex items-center gap-4 glass-card rounded-xl px-4 py-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4 text-primary" />
              </div>
              <div>
                <div className="text-base font-semibold text-foreground">{label}</div>
                <div className="text-sm text-muted-foreground">{desc}</div>
              </div>
            </div>
          ))}
        </div>

        {hasSavedSession && onResume ? (
          <div className="w-full space-y-3">
            {savedProgress && (
              <div className="glass-card rounded-xl px-4 py-3 text-sm text-center text-muted-foreground mb-2">
                Previous session: <span className="text-foreground font-semibold">{savedProgress.mastered}/{savedProgress.total}</span> cards mastered
              </div>
            )}
            <Button onClick={onResume} className="w-full h-14 text-lg font-bold rounded-xl">
              <Zap className="w-5 h-5 mr-2" />
              Resume Session
            </Button>
            <Button onClick={onStart} variant="outline" className="w-full h-12 text-base font-medium rounded-xl border-border/60">
              <RotateCcw className="w-4 h-4 mr-2" />
              Start Over
            </Button>
          </div>
        ) : (
          <Button onClick={onStart} className="w-full h-14 text-lg font-bold rounded-xl">
            <Zap className="w-5 h-5 mr-2" />
            Start Learning
          </Button>
        )}
      </div>
    </div>
  );
}

/** Shows flashcards front/back one at a time during batch introduction */
function BatchIntroCard({
  card,
  cardIndex,
  totalInBatch,
  isRollover,
  onNext,
}: {
  card: Card;
  cardIndex: number;
  totalInBatch: number;
  isRollover: boolean;
  onNext: () => void;
}) {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setFlipped(false);
  }, [card.id]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border/40">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium text-muted-foreground">
            Learning {cardIndex + 1} of {totalInBatch}
          </span>
        </div>
        {isRollover && (
          <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/20 text-xs">
            <RotateCcw className="w-3 h-3 mr-1" /> Review
          </Badge>
        )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 max-w-2xl mx-auto w-full">
        {/* Front */}
        <div className="w-full glass-card rounded-2xl p-8 mb-4 min-h-[140px] flex flex-col items-center justify-center text-center">
          <div className="text-xs text-muted-foreground uppercase tracking-wider mb-4 font-medium">Term</div>
          {card.frontImageUrl && (
            <img src={card.frontImageUrl} alt="" className="max-h-40 rounded-lg mb-4 object-contain" />
          )}
          <p className="text-xl font-semibold text-foreground leading-relaxed">{card.front}</p>
        </div>

        {/* Back (revealed on flip) */}
        {!flipped ? (
          <Button
            onClick={() => { setFlipped(true); playCardFlip(); }}
            variant="outline"
            className="w-full h-12 text-base font-medium rounded-xl border-border/60 hover:border-primary/40 hover:bg-primary/5 transition-all mb-4"
          >
            <Eye className="w-4 h-4 mr-2" />
            Reveal Answer
          </Button>
        ) : (
          <>
            <div className="w-full glass-card rounded-2xl p-6 text-center mb-4 border-2 border-primary/20">
              <div className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-medium">Definition</div>
              {card.backImageUrl && (
                <img src={card.backImageUrl} alt="" className="max-h-40 rounded-lg mb-4 object-contain mx-auto" />
              )}
              <p className="text-lg font-medium text-foreground leading-relaxed">{card.back}</p>
            </div>
            <Button
              onClick={onNext}
              className="w-full h-12 text-base font-semibold rounded-xl"
            >
              {cardIndex < totalInBatch - 1 ? (
                <>Next Card <ArrowRight className="w-4 h-4 ml-2" /></>
              ) : (
                <>Start Quiz <Brain className="w-4 h-4 ml-2" /></>
              )}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** True/False quiz question */
function TFQuestion({
  card,
  onAnswer,
}: {
  card: QuizCard;
  onAnswer: (correct: boolean) => void;
}) {
  const [selected, setSelected] = useState<boolean | null>(null);
  const [showResult, setShowResult] = useState(false);

  const handleSelect = (answer: boolean) => {
    if (showResult) return;
    setSelected(answer);
    const isCorrect = answer === card.tfIsTrue;
    setShowResult(true);
    if (isCorrect) {
      playQuizCorrect();
      setTimeout(() => onAnswer(true), 1000);
    } else {
      playQuizWrong();
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="text-xs text-muted-foreground text-center uppercase tracking-wider font-medium mb-2">
        True or False?
      </div>
      <div className="w-full glass-card rounded-2xl p-6 text-center min-h-[100px] flex items-center justify-center">
        <p className="text-lg font-medium text-foreground leading-relaxed">{card.tfStatement}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[true, false].map((val) => {
          const isSelected = selected === val;
          const isCorrectAnswer = val === card.tfIsTrue;
          let btnClass = "h-14 rounded-xl border-2 font-semibold text-base transition-all flex items-center justify-center gap-2 ";
          if (!showResult) {
            btnClass += "border-border/40 bg-card/50 hover:border-primary/40 hover:bg-primary/5 text-foreground";
          } else if (isCorrectAnswer) {
            btnClass += "border-emerald-500/50 bg-emerald-500/10 text-emerald-400";
          } else if (isSelected && !isCorrectAnswer) {
            btnClass += "border-red-500/50 bg-red-500/10 text-red-400";
          } else {
            btnClass += "border-border/20 bg-card/20 text-muted-foreground";
          }
          return (
            <button key={String(val)} onClick={() => handleSelect(val)} className={btnClass}>
              {showResult && isCorrectAnswer && <CheckCircle2 className="w-4 h-4" />}
              {showResult && isSelected && !isCorrectAnswer && <XCircle className="w-4 h-4" />}
              {val ? "True" : "False"}
            </button>
          );
        })}
      </div>
      {showResult && selected !== card.tfIsTrue && (
        <div className="glass-card rounded-xl px-4 py-3 text-sm text-muted-foreground">
          Correct answer: <span className="text-foreground font-medium">{card.back}</span>
        </div>
      )}
      {showResult && selected !== card.tfIsTrue && (
        <Button
          onClick={() => onAnswer(false)}
          className="w-full h-12 rounded-xl font-semibold"
        >
          Continue <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      )}
    </div>
  );
}

/** Multiple Choice quiz question */
function MCQuestion({
  card,
  onAnswer,
}: {
  card: QuizCard;
  onAnswer: (correct: boolean) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);

  const handleSelect = (option: string) => {
    if (showResult) return;
    setSelected(option);
    const isCorrect = option === card.back;
    setShowResult(true);
    if (isCorrect) {
      playQuizCorrect();
      setTimeout(() => onAnswer(true), 1000);
    } else {
      playQuizWrong();
    }
  };

  return (
    <div className="w-full space-y-3">
      <div className="text-xs text-muted-foreground text-center mb-2 uppercase tracking-wider font-medium">
        Choose the correct answer
      </div>
      {(card.mcOptions || []).map((option, idx) => {
        const isSelected = selected === option;
        const isCorrect = option === card.back;
        let btnClass =
          "w-full text-left px-5 py-4 rounded-xl studola-card border-2 font-medium text-sm transition-all ";
        if (!showResult) {
          btnClass += "border-border/40 bg-card/50 hover:border-primary/40 hover:bg-primary/5 text-foreground";
        } else if (isCorrect) {
          btnClass += "border-emerald-500/50 bg-emerald-500/10 text-emerald-400";
        } else if (isSelected && !isCorrect) {
          btnClass += "border-red-500/50 bg-red-500/10 text-red-400";
        } else {
          btnClass += "border-border/20 bg-card/20 text-muted-foreground";
        }
        return (
          <button key={`${option}-${idx}`} onClick={() => handleSelect(option)} className={btnClass}>
            <div className="flex items-center gap-3">
              {showResult && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />}
              {showResult && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
              <span>{option}</span>
            </div>
          </button>
        );
      })}
      {showResult && selected !== card.back && (
        <Button
          onClick={() => onAnswer(false)}
          className="w-full h-12 rounded-xl font-semibold mt-2"
        >
          Continue <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      )}
    </div>
  );
}

/** Feynman Mode quiz question — user explains in own words, AI grades */
function FeynmanQuestion({
  card,
  onAnswer,
}: {
  card: QuizCard;
  onAnswer: (correct: boolean) => void;
}) {
  const [explanation, setExplanation] = useState("");
  const [isGrading, setIsGrading] = useState(false);
  const [result, setResult] = useState<{ correct: boolean; feedback: string } | null>(null);
  const gradeFeynman = trpc.learnMode.gradeFeynman.useMutation();

  const { isRecording, isTranscribing, toggleRecording } = useSpeechToText({
    onTranscript: (text) => setExplanation((prev) => (prev ? prev + " " + text : text)),
  });

  const handleSubmit = () => {
    if (!explanation.trim() || isGrading) return;
    setIsGrading(true);
    gradeFeynman.mutate(
      { front: card.front, back: card.back, userExplanation: explanation },
      {
        onSuccess: (data) => {
          const correct = data.correct;
          setResult({ correct, feedback: data.feedback });
          if (correct) {
            playQuizCorrect();
            setTimeout(() => onAnswer(true), 1500);
          } else {
            playQuizWrong();
          }
        },
        onError: () => {
          // If LLM fails, mark as incorrect to be safe
          setResult({ correct: false, feedback: "Could not grade your response. Try again in the next batch." });
          playQuizWrong();
        },
        onSettled: () => setIsGrading(false),
      }
    );
  };

  return (
    <div className="w-full space-y-4">
      <div className="text-xs text-muted-foreground text-center uppercase tracking-wider font-medium mb-2">
        Explain in your own words
      </div>
      <div className="glass-card rounded-xl px-4 py-3 text-sm text-muted-foreground text-center">
        Explain what <span className="text-foreground font-semibold">"{card.front}"</span> means as if teaching someone.
      </div>
      <div className="relative">
        <textarea
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder={isTranscribing ? "Transcribing..." : "Type or use the mic to explain..."}
          disabled={!!result || isGrading || isTranscribing}
          rows={4}
          className="w-full px-5 py-4 pr-14 rounded-xl border-2 border-border/40 bg-card/50 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:bg-primary/5 transition-all text-base resize-none"
          autoFocus
        />
        {!result && !isGrading && (
          <button
            type="button"
            onClick={toggleRecording}
            disabled={isTranscribing}
            className={cn(
              "absolute right-3 top-3 p-2 rounded-lg transition-all",
              isRecording
                ? "bg-red-500/15 text-red-400 animate-pulse"
                : isTranscribing
                ? "text-muted-foreground opacity-50"
                : "text-muted-foreground hover:text-foreground hover:bg-primary/10"
            )}
            title={isRecording ? "Stop recording" : isTranscribing ? "Transcribing..." : "Record your explanation"}
          >
            {isTranscribing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isRecording ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </button>
        )}
      </div>
      {isRecording && (
        <div className="flex items-center gap-2 text-xs text-red-400 font-medium">
          <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
          Listening... tap the mic icon to stop
        </div>
      )}
      {!result && (
        <Button
          onClick={handleSubmit}
          disabled={!explanation.trim() || isGrading}
          className="w-full h-12 rounded-xl font-semibold"
        >
          {isGrading ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Grading...</>
          ) : (
            <><Send className="w-4 h-4 mr-2" /> Submit Explanation</>
          )}
        </Button>
      )}
      {result && (
        <div className="space-y-2">
          <div
            className={`w-full py-3 px-4 rounded-xl flex items-center gap-2 font-bold text-sm ${
              result.correct
                ? "bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-400"
                : "bg-red-500/15 border-2 border-red-500/40 text-red-400"
            }`}
          >
            {result.correct ? (
              <><CheckCircle2 className="w-4 h-4" /> Correct!</>
            ) : (
              <><XCircle className="w-4 h-4" /> Not quite</>
            )}
          </div>
          {result.feedback && (
            <div className="glass-card rounded-xl px-4 py-3 text-sm text-muted-foreground">
              {result.feedback}
            </div>
          )}
          {!result.correct && (
            <div className="glass-card rounded-xl px-4 py-3 text-sm text-muted-foreground">
              Correct answer: <span className="text-foreground font-medium">{card.back}</span>
            </div>
          )}
          {!result.correct && (
            <Button
              onClick={() => onAnswer(false)}
              className="w-full h-12 rounded-xl font-semibold"
            >
              Continue <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Renders the quiz question based on type */
function QuizQuestion({
  card,
  questionIndex,
  totalInBatch,
  masteredCount,
  totalCards,
  onAnswer,
}: {
  card: QuizCard;
  questionIndex: number;
  totalInBatch: number;
  masteredCount: number;
  totalCards: number;
  onAnswer: (correct: boolean) => void;
}) {
  const progressPct = totalCards > 0 ? (masteredCount / totalCards) * 100 : 0;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Progress bar */}
      <div className="w-full h-1 bg-border/40">
        <div
          className="h-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border/40">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold text-foreground">
            {masteredCount}/{totalCards}
          </span>
          <span className="text-sm text-muted-foreground">mastered</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
            Q{questionIndex + 1}/{totalInBatch}
          </Badge>
          <Badge className={cn(
            "text-xs",
            card.questionType === "TRUE_FALSE" && "bg-blue-500/15 text-blue-400 border-blue-500/20",
            card.questionType === "MULTIPLE_CHOICE" && "bg-purple-500/15 text-purple-400 border-purple-500/20",
            card.questionType === "FEYNMAN" && "bg-amber-500/15 text-amber-400 border-amber-500/20",
          )}>
            {card.questionType === "TRUE_FALSE" && "T/F"}
            {card.questionType === "MULTIPLE_CHOICE" && "MC"}
            {card.questionType === "FEYNMAN" && "Explain"}
          </Badge>
        </div>
      </div>

      {/* Card front (the question) */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8 max-w-2xl mx-auto w-full">
        {card.questionType !== "TRUE_FALSE" && (
          <div className="w-full glass-card rounded-2xl p-8 mb-6 min-h-[120px] flex flex-col items-center justify-center text-center">
            <div className="text-xs text-muted-foreground uppercase tracking-wider mb-4 font-medium">Term</div>
            {card.frontImageUrl && (
              <img src={card.frontImageUrl} alt="" className="max-h-40 rounded-lg mb-4 object-contain" />
            )}
            <p className="text-xl font-semibold text-foreground leading-relaxed">{card.front}</p>
          </div>
        )}

        {card.questionType === "TRUE_FALSE" && (
          <TFQuestion card={card} onAnswer={onAnswer} />
        )}
        {card.questionType === "MULTIPLE_CHOICE" && (
          <MCQuestion card={card} onAnswer={onAnswer} />
        )}
        {card.questionType === "FEYNMAN" && (
          <FeynmanQuestion card={card} onAnswer={onAnswer} />
        )}
      </div>
    </div>
  );
}

/** Batch summary shown between batches */
function BatchSummaryScreen({
  batchNumber,
  correctCount,
  totalInBatch,
  masteredTotal,
  totalCards,
  rolloverCount,
  remainingNew,
  onContinue,
}: {
  batchNumber: number;
  correctCount: number;
  totalInBatch: number;
  masteredTotal: number;
  totalCards: number;
  rolloverCount: number;
  remainingNew: number;
  onContinue: () => void;
}) {
  const pct = totalInBatch > 0 ? Math.round((correctCount / totalInBatch) * 100) : 0;

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 py-12">
      <div className="max-w-md w-full text-center">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-6">
          <Star className="w-8 h-8 text-primary" />
        </div>

        <h2 className="text-2xl font-display font-black tracking-tight text-foreground mb-2">
          Batch {batchNumber} Complete
        </h2>
        <p className="text-muted-foreground mb-8">
          You got {correctCount} out of {totalInBatch} correct ({pct}%)
        </p>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-2xl font-black text-emerald-400 mb-1">{masteredTotal}</div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Mastered</div>
          </div>
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-2xl font-black text-amber-400 mb-1">{rolloverCount}</div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider">To Retry</div>
          </div>
          <div className="glass-card rounded-xl p-4 text-center">
            <div className="text-2xl font-black text-blue-400 mb-1">{remainingNew}</div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Remaining</div>
          </div>
        </div>

        {/* Overall progress */}
        <div className="glass-card rounded-xl p-4 mb-8">
          <div className="flex justify-between text-sm text-muted-foreground mb-2">
            <span>Overall Progress</span>
            <span className="font-semibold">{totalCards > 0 ? Math.round((masteredTotal / totalCards) * 100) : 0}%</span>
          </div>
          <div className="h-2.5 bg-border/40 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-700 ease-out"
              style={{ width: `${totalCards > 0 ? (masteredTotal / totalCards) * 100 : 0}%` }}
            />
          </div>
        </div>

        <Button onClick={onContinue} className="w-full h-14 text-lg font-bold rounded-xl">
          {remainingNew > 0 || rolloverCount > 0 ? (
            <>Continue <ArrowRight className="w-5 h-5 ml-2" /></>
          ) : (
            <>View Results <Trophy className="w-5 h-5 ml-2" /></>
          )}
        </Button>
      </div>
    </div>
  );
}

/** Confetti burst animation */
function ConfettiBurst() {
  const particles = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    left: `${Math.random() * 100}%`,
    color: ["#a78bfa", "#f59e0b", "#a78bfa", "#34d399", "#fb923c", "#60a5fa"][i % 6],
    delay: `${Math.random() * 0.6}s`,
    size: Math.random() > 0.5 ? 8 : 6,
    duration: `${0.8 + Math.random() * 0.6}s`,
  }));
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute top-0 rounded-sm"
          style={{
            left: p.left,
            width: p.size,
            height: p.size * 1.5,
            backgroundColor: p.color,
            animationName: "confettiFall",
            animationDuration: p.duration,
            animationDelay: p.delay,
            animationFillMode: "forwards",
            animationTimingFunction: "ease-in",
          }}
        />
      ))}
      <style>{`
        @keyframes confettiFall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

/** Final completion screen — 100% mastery achieved */
function CompleteScreen({
  totalCards,
  totalMissed,
  deckName,
  onRestart,
  onBack,
}: {
  totalCards: number;
  totalMissed: number;
  deckName: string;
  onRestart: () => void;
  onBack: () => void;
}) {
  const [showConfetti, setShowConfetti] = useState(false);
  const perCardXp = totalCards * 2;
  const bonusXp = totalCards * 3;
  const totalXp = perCardXp + bonusXp;

  useEffect(() => {
    setShowConfetti(true);
    playDeckComplete();
    const t = setTimeout(() => setShowConfetti(false), 3500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="relative min-h-screen bg-background flex flex-col items-center justify-center px-6 py-12 overflow-hidden">
      {showConfetti && <ConfettiBurst />}

      <div className="max-w-md w-full text-center">
        <div
          className="relative w-28 h-28 rounded-3xl flex items-center justify-center mx-auto mb-6 bg-amber-400/15 border-2 border-amber-400/40"
          style={{ boxShadow: "0 0 40px rgba(212,168,83,0.35)" }}
        >
          <Trophy className="w-14 h-14 text-amber-400" />
          <div className="absolute -top-3 -right-3 w-9 h-9 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center">
            <Flame className="w-5 h-5 text-orange-400" />
          </div>
        </div>

        <h1
          className="text-4xl font-display font-black tracking-tight mb-2"
          style={{
            background: "linear-gradient(135deg, #f59e0b 0%, #fb923c 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          100% Mastery!
        </h1>
        <p className="text-muted-foreground text-base mb-8">
          You mastered all {totalCards} cards in {deckName}. Every single one. Keep the streak alive!
        </p>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="glass-card rounded-2xl p-6 text-center">
            <div className="text-3xl font-black text-emerald-400 mb-1">{totalCards}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Mastered</div>
          </div>
          <div className="glass-card rounded-2xl p-6 text-center">
            <div className="text-3xl font-black text-red-400 mb-1">{totalMissed}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Retries</div>
          </div>
          <div className="glass-card rounded-2xl p-6 text-center">
            <div className="text-3xl font-black text-amber-500 mb-1">100%</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wider">Score</div>
          </div>
        </div>

        {/* XP breakdown */}
        <div className="glass-card rounded-2xl p-5 mb-8 text-left">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-amber-400/15 border border-amber-400/30 flex items-center justify-center">
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <span className="text-base font-bold text-foreground">XP Earned</span>
          </div>
          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-base text-muted-foreground">{totalCards} cards mastered</span>
              <span className="text-base font-semibold text-foreground">+{perCardXp} XP</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-base text-muted-foreground">100% mastery bonus</span>
              <span className="text-sm font-semibold text-amber-400">+{bonusXp} XP</span>
            </div>
            <div className="border-t border-border/40 pt-2.5 flex justify-between items-center">
              <span className="text-base font-bold text-foreground">Total</span>
              <span className="text-lg font-black text-primary">+{totalXp} XP</span>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <Button
            onClick={onRestart}
            variant="outline"
            className="w-full h-12 font-medium rounded-xl border-border/60"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Study Again
          </Button>
          <Button
            onClick={onBack}
            variant="outline"
            className="w-full h-12 font-medium rounded-xl border-border/60"
          >
            Back to Deck
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function LearnModePage() {
  usePageTitle("Learn Mode");
  const { deckId } = useParams<{ deckId: string }>();
  const [, navigate] = useLocation();
  const numericDeckId = Number(deckId);

  // Session state (matches the algorithm spec exactly)
  const [phase, setPhase] = useState<SessionPhase>("loading");
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [unseenCards, setUnseenCards] = useState<Card[]>([]);
  const [rolloverCards, setRolloverCards] = useState<Card[]>([]);
  const [masteredCards, setMasteredCards] = useState<Card[]>([]);
  const [totalMissed, setTotalMissed] = useState(0);

  // Current batch state
  const [batchNumber, setBatchNumber] = useState(0);
  const [batchIntroCards, setBatchIntroCards] = useState<Card[]>([]);
  const [batchIntroIndex, setBatchIntroIndex] = useState(0);
  const [batchQuizQueue, setBatchQuizQueue] = useState<QuizCard[]>([]);
  const [batchQuizIndex, setBatchQuizIndex] = useState(0);
  const [batchCorrectCount, setBatchCorrectCount] = useState(0);
  const [batchRollover, setBatchRollover] = useState<Card[]>([]);
  // Track previous question types for rollover cards to ensure different type
  const [cardPrevQuestionType, setCardPrevQuestionType] = useState<Map<number, QuestionType>>(new Map());

  const [deckName, setDeckName] = useState("Deck");
  const [savedSession, setSavedSession] = useState<SavedSession | null>(null);
  const [startBatchTrigger, setStartBatchTrigger] = useState(0);

  const startSession = trpc.learnMode.startSession.useMutation();
  const answerCard = trpc.learnMode.answerCard.useMutation();
  const completeSession = trpc.learnMode.completeSession.useMutation();

  // Fetch deck name
  const deckQuery = trpc.customDecks.list.useQuery(undefined, { enabled: !!numericDeckId });
  useEffect(() => {
    if (deckQuery.data) {
      const deck = deckQuery.data.find((d: { id: number; title: string }) => d.id === numericDeckId);
      if (deck) setDeckName(deck.title);
    }
  }, [deckQuery.data, numericDeckId]);

  // Load session on mount
  useEffect(() => {
    if (!numericDeckId) return;
    startSession.mutate(
      { deckId: numericDeckId },
      {
        onSuccess: (data) => {
          const cards: Card[] = data.cards.map((c: any) => ({
            id: c.id,
            front: c.front,
            back: c.back,
            frontImageUrl: c.frontImageUrl,
            backImageUrl: c.backImageUrl,
            isNew: c.isNew,
            srsStatus: c.srsStatus,
          }));
          setAllCards(cards);
          setUnseenCards([...cards]);

          // Check for a saved session
          const saved = loadSessionFromStorage(numericDeckId);
          if (saved && saved.allCardIds.length === cards.length &&
              saved.allCardIds.every((id) => cards.some((c) => c.id === id))) {
            setSavedSession(saved);
          }

          setPhase("intro");
        },
        onError: () => setPhase("loading"),
      }
    );
  }, [numericDeckId]);

  // ─── Batch Building Logic (from algorithm spec) ──────────────────────────

  const buildNextBatch = useCallback(() => {
    // 1. Take any rollover cards from previous batch
    const nextBatch: Card[] = [...rolloverCards];

    // 2. Clear rollover for the new round
    setRolloverCards([]);

    // 3. Pull up to BATCH_SIZE new cards from unseen
    const newCards = unseenCards.slice(0, BATCH_SIZE);
    const remainingUnseen = unseenCards.slice(BATCH_SIZE);
    setUnseenCards(remainingUnseen);

    // 4. Add new cards to the batch
    nextBatch.push(...newCards);

    if (nextBatch.length === 0) {
      // No more cards — session complete!
      completeSession.mutate(
        { deckId: numericDeckId, masteredCardIds: masteredCards.map((c) => c.id), totalCards: allCards.length },
      );
      playDeckComplete();
      setPhase("complete");
      return;
    }

    // 5. Set up batch intro (only show new cards, optionally re-show rollover)
    const introCards = [...nextBatch]; // Show all cards in intro (new + rollover)
    setBatchIntroCards(introCards);
    setBatchIntroIndex(0);

    // 6. Prepare quiz queue with randomized question types
    const prevTypes = cardPrevQuestionType;
    const quizQueue: QuizCard[] = shuffleArray(nextBatch).map((card) => {
      const prevType = prevTypes.get(card.id);
      const questionType = prevType
        ? pickDifferentQuestionType(prevType, allCards)
        : pickRandomQuestionType(allCards);
      return prepareQuizCard(card, questionType, allCards);
    });
    setBatchQuizQueue(quizQueue);
    setBatchQuizIndex(0);
    setBatchCorrectCount(0);
    setBatchRollover([]);
    setBatchNumber((prev) => prev + 1);
    setPhase("batch_intro");
  }, [rolloverCards, unseenCards, allCards, masteredCards, numericDeckId, cardPrevQuestionType, completeSession]);

  // ─── Quiz Answer Handler ─────────────────────────────────────────────────

  const handleQuizAnswer = useCallback(
    (correct: boolean) => {
      const currentQuizCard = batchQuizQueue[batchQuizIndex];
      if (!currentQuizCard) return;

      // Fire SM-2 update on backend
      answerCard.mutate({ customDeckCardId: currentQuizCard.id, correct });

      if (correct) {
        // Card is mastered for this session
        setMasteredCards((prev) => [...prev, currentQuizCard]);
        setBatchCorrectCount((prev) => prev + 1);
      } else {
        // Card rolls over to next batch
        setBatchRollover((prev) => [...prev, currentQuizCard]);
        setTotalMissed((prev) => prev + 1);
        // Track the question type so next batch gives a DIFFERENT type
        setCardPrevQuestionType((prev) => {
          const next = new Map(prev);
          next.set(currentQuizCard.id, currentQuizCard.questionType);
          return next;
        });
      }

      // Advance to next question or end batch
      const nextIndex = batchQuizIndex + 1;
      if (nextIndex >= batchQuizQueue.length) {
        // Batch is done — show summary
        setPhase("batch_summary");
      } else {
        setBatchQuizIndex(nextIndex);
      }
    },
    [batchQuizQueue, batchQuizIndex, answerCard]
  );

  // ─── Auto-save session to localStorage on every meaningful state change ───
  // This ensures the user can resume even if they leave mid-batch.
  useEffect(() => {
    // Only save when we're actively in a session (not on intro, loading, or complete)
    if (phase !== "batch_intro" && phase !== "quiz" && phase !== "batch_summary") return;
    if (allCards.length === 0) return;

    // Compute the current snapshot:
    // - Cards already answered correctly in this batch are in masteredCards
    // - Cards already answered incorrectly in this batch are in batchRollover
    // - Cards not yet asked in this batch = batchQuizQueue[batchQuizIndex..end]
    //   These go back to "unseen" on resume so the batch restarts cleanly
    const unansweredInBatch = batchQuizQueue
      .slice(batchQuizIndex)
      .filter((qc) => !masteredCards.some((m) => m.id === qc.id) && !batchRollover.some((r) => r.id === qc.id));

    saveSessionToStorage(numericDeckId, {
      allCardIds: allCards.map((c) => c.id),
      unseenCardIds: [...unseenCards.map((c) => c.id), ...unansweredInBatch.map((qc) => qc.id)],
      rolloverCardIds: [...rolloverCards, ...batchRollover].map((c) => c.id),
      masteredCardIds: masteredCards.map((c) => c.id),
      batchNumber,
      totalMissed,
      cardPrevQuestionType: Array.from(cardPrevQuestionType.entries()),
    });
  }, [phase, batchQuizIndex, masteredCards, batchRollover, unseenCards, rolloverCards, allCards, numericDeckId, batchNumber, totalMissed, cardPrevQuestionType, batchQuizQueue]);

  // ─── Batch Summary Continue Handler ──────────────────────────────────────

  const handleBatchSummaryContinue = useCallback(() => {
    // Move batchRollover into the main rolloverCards state
    setRolloverCards(batchRollover);

    // Check if session is complete
    if (unseenCards.length === 0 && batchRollover.length === 0) {
      // 100% mastery achieved!
      clearSessionFromStorage(numericDeckId);
      completeSession.mutate(
        { deckId: numericDeckId, masteredCardIds: masteredCards.map((c) => c.id), totalCards: allCards.length },
      );
      playDeckComplete();
      setPhase("complete");
    } else {
      // Build next batch (will be called in next render cycle via useEffect)
      // Auto-save useEffect handles persisting progress continuously
      setPhase("loading"); // temporary
    }
  }, [batchRollover, unseenCards, masteredCards, allCards, numericDeckId, completeSession, batchNumber, totalMissed, cardPrevQuestionType]);

  // Trigger buildNextBatch when phase goes to loading (after batch summary or resume/start)
  useEffect(() => {
    if (phase === "loading" && allCards.length > 0 && (batchNumber > 0 || startBatchTrigger > 0)) {
      // Small delay to let state settle
      const t = setTimeout(() => buildNextBatch(), 100);
      return () => clearTimeout(t);
    }
  }, [phase, allCards.length, batchNumber, startBatchTrigger]);

  // ─── Start Session Handler ───────────────────────────────────────────────

  const handleStartSession = useCallback(() => {
    clearSessionFromStorage(numericDeckId);
    setSavedSession(null);
    // Reset to fresh state
    setUnseenCards([...allCards]);
    setRolloverCards([]);
    setMasteredCards([]);
    setTotalMissed(0);
    setBatchNumber(0);
    setCardPrevQuestionType(new Map());
    // Trigger buildNextBatch via the loading phase
    setStartBatchTrigger((prev) => prev + 1);
    setPhase("loading");
  }, [allCards, numericDeckId]);

  // ─── Resume Session Handler ─────────────────────────────────────────────

  const handleResumeSession = useCallback(() => {
    if (!savedSession) return;
    const cardMap = new Map(allCards.map((c) => [c.id, c]));
    const restoredUnseen = savedSession.unseenCardIds.map((id) => cardMap.get(id)).filter(Boolean) as Card[];
    const restoredRollover = savedSession.rolloverCardIds.map((id) => cardMap.get(id)).filter(Boolean) as Card[];
    const restoredMastered = savedSession.masteredCardIds.map((id) => cardMap.get(id)).filter(Boolean) as Card[];
    const restoredPrevTypes = new Map(savedSession.cardPrevQuestionType);

    setUnseenCards(restoredUnseen);
    setRolloverCards(restoredRollover);
    setMasteredCards(restoredMastered);
    setTotalMissed(savedSession.totalMissed);
    setBatchNumber(savedSession.batchNumber);
    setCardPrevQuestionType(restoredPrevTypes);
    setSavedSession(null);

    // Build the next batch from restored state
    // We need to trigger buildNextBatch after state settles
    setPhase("loading");
  }, [savedSession, allCards]);

  // ─── Restart Handler ─────────────────────────────────────────────────────

  const handleRestart = useCallback(() => {
    clearSessionFromStorage(numericDeckId);
    setSavedSession(null);
    setUnseenCards([...allCards]);
    setRolloverCards([]);
    setMasteredCards([]);
    setTotalMissed(0);
    setBatchNumber(0);
    setCardPrevQuestionType(new Map());
    setPhase("intro");
  }, [allCards, numericDeckId]);

  // ─── Render ──────────────────────────────────────────────────────────────

  if (phase === "loading" || startSession.isPending) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto animate-pulse">
            <Brain className="w-8 h-8 text-primary" />
          </div>
          <p className="text-muted-foreground text-base">Preparing your session...</p>
        </div>
      </div>
    );
  }

  if (allCards.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-2xl font-display font-black tracking-tight text-foreground mb-2">No Cards</h2>
          <p className="text-muted-foreground mb-8">
            This deck has no cards yet. Add some cards first.
          </p>
          <Button onClick={() => navigate(`/my-decks`)} className="w-full h-12 rounded-xl font-semibold">
            Back to Decks
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <SessionIntroScreen
        totalCards={allCards.length}
        deckName={deckName}
        onStart={handleStartSession}
        onBack={() => navigate(`/my-decks`)}
        hasSavedSession={!!savedSession}
        onResume={handleResumeSession}
        savedProgress={savedSession ? { mastered: savedSession.masteredCardIds.length, total: savedSession.allCardIds.length } : undefined}
      />
    );
  }

  if (phase === "batch_intro") {
    const currentIntroCard = batchIntroCards[batchIntroIndex];
    if (!currentIntroCard) {
      // All intro cards shown, move to quiz
      setPhase("quiz");
      return null;
    }
    const isRollover = rolloverCards.some((c) => c.id === currentIntroCard.id) ||
      batchRollover.some((c) => c.id === currentIntroCard.id);
    return (
      <BatchIntroCard
        card={currentIntroCard}
        cardIndex={batchIntroIndex}
        totalInBatch={batchIntroCards.length}
        isRollover={isRollover}
        onNext={() => {
          if (batchIntroIndex < batchIntroCards.length - 1) {
            setBatchIntroIndex((prev) => prev + 1);
          } else {
            // All intro cards shown, move to quiz
            setPhase("quiz");
          }
        }}
      />
    );
  }

  if (phase === "quiz") {
    const currentQuizCard = batchQuizQueue[batchQuizIndex];
    if (!currentQuizCard) {
      setPhase("batch_summary");
      return null;
    }
    return (
      <QuizQuestion
        key={`${currentQuizCard.id}-${batchQuizIndex}`}
        card={currentQuizCard}
        questionIndex={batchQuizIndex}
        totalInBatch={batchQuizQueue.length}
        masteredCount={masteredCards.length}
        totalCards={allCards.length}
        onAnswer={handleQuizAnswer}
      />
    );
  }

  if (phase === "batch_summary") {
    return (
      <BatchSummaryScreen
        batchNumber={batchNumber}
        correctCount={batchCorrectCount}
        totalInBatch={batchQuizQueue.length}
        masteredTotal={masteredCards.length}
        totalCards={allCards.length}
        rolloverCount={batchRollover.length}
        remainingNew={unseenCards.length}
        onContinue={handleBatchSummaryContinue}
      />
    );
  }

  if (phase === "complete") {
    return (
      <CompleteScreen
        totalCards={allCards.length}
        totalMissed={totalMissed}
        deckName={deckName}
        onRestart={handleRestart}
        onBack={() => navigate(`/my-decks`)}
      />
    );
  }

  return null;
}

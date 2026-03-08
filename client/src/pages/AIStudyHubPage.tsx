import React, { useState, useCallback, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Streamdown } from "streamdown";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

import {
  FileText,
  BookOpen,
  MessageCircle,
  Upload,
  Loader2,
  Send,
  RotateCcw,
  CheckCircle,
  XCircle,
  Link,
  File,
  Music,
  Video,
  Image,
  X,
  Save,
  Plus,
  Youtube,
  ArrowLeft,
  Sparkles,
  Clipboard,
  Brain,
  ClipboardList,
  StickyNote,
  Trophy,
  Target,
  Zap,
  Paperclip,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Flashcard {
  front: string;
  back: string;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface UploadedFile {
  name: string;
  mimeType: string;
  base64: string;
  size: number;
  status: "pending" | "extracting" | "done" | "error";
  extractedText?: string;
  errorMsg?: string;
}

// Learn mode card states
type CardState = "unseen" | "learning" | "mastered";
interface LearnCard {
  index: number;
  state: CardState;
  mode: "multiple_choice" | "written";
  wrongCount: number;
}

type OutputTab = "notes" | "flashcards" | "quiz" | "learn" | "chat";
type AttachPanel = "none" | "file" | "video" | "text";

// ─── File type helpers ────────────────────────────────────────────────────────
function getFileIcon(mimeType: string) {
  if (mimeType.startsWith("audio/")) return <Music className="w-4 h-4 text-blue-500" />;
  if (mimeType.startsWith("video/")) return <Video className="w-4 h-4 text-teal-500" />;
  if (mimeType.startsWith("image/")) return <Image className="w-4 h-4 text-emerald-500" />;
  if (mimeType === "application/pdf") return <FileText className="w-4 h-4 text-rose-500" />;
  return <File className="w-4 h-4 text-muted-foreground" />;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ACCEPTED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "video/mp4",
  "video/webm",
].join(",");

// ─── Markdown renderer ────────────────────────────────────────────────────────
function SimpleMarkdown({ text }: { text: string }) {
  return (
    <Streamdown className="prose prose-sm max-w-none dark:prose-invert text-sm leading-relaxed">
      {text}
    </Streamdown>
  );
}

// ─── Generating overlay ───────────────────────────────────────────────────────
const GENERATING_MSGS = [
  "Reading your material…",
  "Identifying key concepts…",
  "Writing study notes…",
  "Crafting flashcards…",
  "Building quiz questions…",
  "Almost done…",
];

function GeneratingOverlay({ msgIndex }: { msgIndex: number }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-6">
      <div className="relative">
        <div className="w-20 h-20 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
          <Sparkles className="w-10 h-10 text-blue-500 animate-pulse" />
        </div>
        <div className="absolute inset-0 rounded-full border-4 border-blue-200 dark:border-blue-800 border-t-blue-500 animate-spin" />
      </div>
      <div className="text-center space-y-2">
        <p className="text-base font-semibold text-foreground">{GENERATING_MSGS[msgIndex % GENERATING_MSGS.length]}</p>
        <p className="text-sm text-muted-foreground">Generating notes, flashcards, and quiz — this takes 30–90 seconds</p>
        <div className="flex justify-center gap-1.5 mt-3">
          {GENERATING_MSGS.map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-all duration-300 ${
                i === msgIndex % GENERATING_MSGS.length
                  ? "bg-blue-500 scale-125"
                  : "bg-muted-foreground/20"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Learn Mode ───────────────────────────────────────────────────────────────
function LearnMode({ flashcards }: { flashcards: Flashcard[] }) {
  const [cards, setCards] = useState<LearnCard[]>(() =>
    flashcards.map((_, i) => ({ index: i, state: "unseen" as CardState, mode: "multiple_choice", wrongCount: 0 }))
  );
  const [queue, setQueue] = useState<number[]>(() => [...flashcards.map((_, i) => i)]);
  const [queuePos, setQueuePos] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [writtenInput, setWrittenInput] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [showExplainer, setShowExplainer] = useState(true);

  const masteredCount = cards.filter((c) => c.state === "mastered").length;
  const masteryPct = Math.round((masteredCount / flashcards.length) * 100);

  const currentCardIdx = queue[queuePos];
  const currentCard = currentCardIdx !== undefined ? cards[currentCardIdx] : null;
  const currentFlashcard = currentCard != null ? flashcards[currentCard.index] : null;

  const mcOptions = useCallback(
    (correctAnswer: string, cardIndex: number): string[] => {
      const others = flashcards
        .filter((_, i) => i !== cardIndex)
        .map((f) => f.back)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      return [...others, correctAnswer].sort(() => Math.random() - 0.5);
    },
    [flashcards]
  );

  const [mcOpts, setMcOpts] = useState<string[]>([]);

  useEffect(() => {
    if (currentFlashcard && currentCard?.mode === "multiple_choice") {
      setMcOpts(mcOptions(currentFlashcard.back, currentCard.index));
    }
    setAnswer(null);
    setWrittenInput("");
    setShowResult(false);
  }, [queuePos, queue.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function normalize(s: string) {
    return s.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
  }

  function checkWritten(typed: string, correct: string): boolean {
    return normalize(typed) === normalize(correct);
  }

  function handleSubmit() {
    if (!currentCard || !currentFlashcard) return;
    setShowResult(true);
  }

  function handleNext() {
    if (!currentCard || !currentFlashcard || currentCardIdx === undefined) return;

    const isCorrect =
      currentCard.mode === "multiple_choice"
        ? answer === currentFlashcard.back
        : checkWritten(writtenInput, currentFlashcard.back);

    setCards((prev) => {
      const updated = prev.map((c, i) => {
        if (i !== currentCardIdx) return c;
        if (isCorrect) {
          if (c.mode === "written") return { ...c, state: "mastered" as CardState };
          return { ...c, state: "learning" as CardState, mode: "written" as const };
        } else {
          return { ...c, state: "learning" as CardState, mode: "multiple_choice" as const, wrongCount: c.wrongCount + 1 };
        }
      });

      if (updated.every((c) => c.state === "mastered")) {
        setSessionComplete(true);
        return updated;
      }

      setQueue((prevQueue) => {
        const withoutCurrent = prevQueue.filter((_, idx) => idx !== queuePos);
        if (!isCorrect) {
          const insertAt = Math.min(1, withoutCurrent.length);
          const newQ = [...withoutCurrent.slice(0, insertAt), currentCardIdx, ...withoutCurrent.slice(insertAt)];
          return newQ;
        }
        return withoutCurrent;
      });
      setQueuePos(0);

      return updated;
    });

    setAnswer(null);
    setWrittenInput("");
    setShowResult(false);
  }

  function restartSession() {
    const reset = flashcards.map((_, i) => ({
      index: i,
      state: "unseen" as CardState,
      mode: "multiple_choice" as const,
      wrongCount: 0,
    }));
    setCards(reset);
    setQueue([...flashcards.map((_, i) => i)].sort(() => Math.random() - 0.5));
    setQueuePos(0);
    setAnswer(null);
    setWrittenInput("");
    setShowResult(false);
    setSessionComplete(false);
  }

  if (sessionComplete) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-6 text-center">
        <div className="w-24 h-24 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
          <Trophy className="w-12 h-12 text-emerald-500" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-foreground">All {flashcards.length} cards mastered!</h2>
          <p className="text-muted-foreground mt-1">
            You answered every card correctly. Your brain has locked this in.
          </p>
        </div>
        <Button onClick={restartSession} variant="outline">
          <RotateCcw className="w-4 h-4 mr-2" />
          Study Again
        </Button>
      </div>
    );
  }

  if (!currentFlashcard || !currentCard) return null;

  const isCorrectAnswer =
    currentCard.mode === "multiple_choice"
      ? answer === currentFlashcard.back
      : checkWritten(writtenInput, currentFlashcard.back);

  const remainingInQueue = queue.length;

  return (
    <div className="space-y-5">
      {showExplainer && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-4 flex gap-3">
          <Brain className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-200 mb-1">How Learn mode works</p>
            <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
              Every card starts as <strong>multiple choice</strong>. Get it right → it upgrades to <strong>written recall</strong>.
              Get the written answer right → the card is <strong>mastered</strong> and removed from the queue.
              Get anything wrong → the card comes back in a few cards so you can try again.
              The session only ends when <strong>every single card is mastered</strong>.
            </p>
          </div>
          <button
            onClick={() => setShowExplainer(false)}
            className="text-blue-400 hover:text-blue-600 shrink-0 self-start"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground font-medium">
            {masteredCount} / {flashcards.length} mastered
          </span>
          <span className="text-muted-foreground text-xs">
            {cards.filter((c) => c.state === "learning").length} in progress ·{" "}
            {cards.filter((c) => c.state === "unseen").length} unseen ·{" "}
            {remainingInQueue} left in queue
          </span>
        </div>
        <Progress value={masteryPct} className="h-2" />
        <div className="flex gap-1 flex-wrap">
          {cards.map((c, i) => (
            <div
              key={i}
              className={`w-2.5 h-2.5 rounded-sm transition-colors ${
                c.state === "mastered"
                  ? "bg-emerald-500"
                  : c.state === "learning"
                  ? "bg-amber-400"
                  : "bg-muted-foreground/20"
              } ${i === currentCardIdx ? "ring-2 ring-blue-500 ring-offset-1" : ""}`}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Badge
          variant="outline"
          className={
            currentCard.mode === "multiple_choice"
              ? "border-blue-300 text-blue-600 dark:text-blue-400"
              : "border-violet-300 text-violet-600 dark:text-violet-400"
          }
        >
          {currentCard.mode === "multiple_choice" ? "Multiple Choice" : "Written Recall"}
        </Badge>
        {currentCard.wrongCount > 0 && (
          <Badge variant="outline" className="border-amber-300 text-amber-600 dark:text-amber-400 text-xs">
            Missed {currentCard.wrongCount}×
          </Badge>
        )}
      </div>

      <Card className="border-2 border-blue-100 dark:border-blue-900/40">
        <CardContent className="pt-5 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Question</p>
          <p className="text-base font-medium text-foreground leading-relaxed">{currentFlashcard.front}</p>
        </CardContent>
      </Card>

      {currentCard.mode === "multiple_choice" ? (
        <div className="grid grid-cols-1 gap-2">
          {mcOpts.map((opt, i) => {
            let cls =
              "w-full text-left px-4 py-3 rounded-xl border-2 text-sm font-medium transition-all duration-150 ";
            if (!showResult) {
              cls +=
                answer === opt
                  ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                  : "border-border hover:border-blue-300 hover:bg-muted/40";
            } else {
              if (opt === currentFlashcard.back) {
                cls += "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300";
              } else if (opt === answer && opt !== currentFlashcard.back) {
                cls += "border-rose-400 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400";
              } else {
                cls += "border-border opacity-50";
              }
            }
            return (
              <button
                key={i}
                className={cls}
                disabled={showResult}
                onClick={() => setAnswer(opt)}
              >
                <span className="inline-flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full border-2 border-current flex items-center justify-center text-xs font-bold shrink-0">
                    {String.fromCharCode(65 + i)}
                  </span>
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          <Textarea
            placeholder="Type your answer here…"
            className="min-h-[90px] text-sm resize-none"
            value={writtenInput}
            disabled={showResult}
            onChange={(e) => setWrittenInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && writtenInput.trim() && !showResult) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />
          {showResult && (
            <div
              className={`rounded-xl p-4 border-2 text-sm ${
                isCorrectAnswer
                  ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20"
                  : "border-rose-400 bg-rose-50 dark:bg-rose-900/20"
              }`}
            >
              <p className={`font-semibold mb-1 ${isCorrectAnswer ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-400"}`}>
                {isCorrectAnswer ? "Correct!" : "Not quite"}
              </p>
              <p className="text-foreground">
                <span className="font-medium">Answer: </span>
                {currentFlashcard.back}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-3 justify-end">
        {!showResult ? (
          <Button
            onClick={handleSubmit}
            disabled={currentCard.mode === "multiple_choice" ? !answer : !writtenInput.trim()}
            className="bg-blue-600 hover:bg-blue-700 text-white px-8"
          >
            Check Answer
          </Button>
        ) : (
          <Button
            onClick={handleNext}
            className={`px-8 text-white ${
              isCorrectAnswer
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-amber-500 hover:bg-amber-600"
            }`}
          >
            {isCorrectAnswer ? (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Got it — Next
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4 mr-2" />
                Keep Going
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AIStudyHubPage() {
  // ── Input state ─────────────────────────────────────────────────────────────
  const [rawText, setRawText] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoUrlStatus, setVideoUrlStatus] = useState<"idle" | "extracting" | "done" | "error">("idle");
  const [videoUrlError, setVideoUrlError] = useState("");
  const [hiddenTranscript, setHiddenTranscript] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Chat-UI state ────────────────────────────────────────────────────────────
  const [attachPanel, setAttachPanel] = useState<AttachPanel>("none");

  // ── Generated content state ──────────────────────────────────────────────────
  const [notes, setNotes] = useState("");
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [showExplanations, setShowExplanations] = useState<Set<number>>(new Set());
  const [activeTab, setActiveTab] = useState<OutputTab>("notes");
  const [hasGenerated, setHasGenerated] = useState(false);
  const [notesLoading, setNotesLoading] = useState(false);
  const [flashcardsLoading, setFlashcardsLoading] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [flashcardsCountdown, setFlashcardsCountdown] = useState<number | null>(null);
  const [quizCountdown, setQuizCountdown] = useState<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);

  // ── Save-to-deck dialog ──────────────────────────────────────────────────────
  const [saveDeckOpen, setSaveDeckOpen] = useState(false);
  const [saveDeckMode, setSaveDeckMode] = useState<"new" | "existing">("new");
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [selectedDeckId, setSelectedDeckId] = useState<string>("");

  // ── Save-to-question-bank dialog ─────────────────────────────────────────────
  const [saveQBOpen, setSaveQBOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");

  // ── tRPC mutations ───────────────────────────────────────────────────────────
  const extractFileMut = trpc.ai.extractFile.useMutation();
  const extractVideoMut = trpc.ai.extractVideoLink.useMutation();

  const generateNotesMut = trpc.ai.generateNotesPart.useMutation({
    onSuccess: (data) => {
      setNotes(data.notes);
      setNotesLoading(false);
      setHasGenerated(true);
    },
    onError: (e) => { setNotesLoading(false); toast.error(`Notes failed: ${e.message}`); },
  });

  const generateFlashcardsMut = trpc.ai.generateFlashcardsPart.useMutation({
    onSuccess: (data) => {
      setFlashcards(data.flashcards);
      setFlippedCards(new Set());
      setFlashcardsLoading(false);
      toast.success(`${data.flashcards.length} flashcards ready!`);
    },
    onError: (e) => { setFlashcardsLoading(false); toast.error(`Flashcards failed: ${e.message}`); },
  });

  const generateQuizMut = trpc.ai.generateQuizPart.useMutation({
    onSuccess: (data) => {
      setQuizQuestions(data.quizzes);
      setQuizAnswers({});
      setShowExplanations(new Set());
      setQuizLoading(false);
      toast.success(`${data.quizzes.length} quiz questions ready!`);
    },
    onError: (e) => { setQuizLoading(false); toast.error(`Quiz failed: ${e.message}`); },
  });

  // Keep as fallback reference
  const generateAllMut = trpc.ai.generateAll.useMutation({ onError: () => {} });

  const chatMut = trpc.ai.chat.useMutation({
    onSuccess: (data) => {
      setChatHistory((prev) => [...prev, { role: "assistant", content: data.reply }]);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    },
    onError: (e) => toast.error(`Chat failed: ${e.message}`),
  });

  const saveFlashcardsMut = trpc.ai.saveFlashcardsToDeck.useMutation({
    onSuccess: (data) => {
      setSaveDeckOpen(false);
      toast.success(`${data.saved} flashcards saved to deck!`);
    },
    onError: (e) => toast.error(`Save failed: ${e.message}`),
  });

  const saveQuizMut = trpc.ai.saveQuizToQuestionBank.useMutation({
    onSuccess: (data) => {
      setSaveQBOpen(false);
      toast.success(`${data.saved} questions submitted for admin review!`);
    },
    onError: (e) => toast.error(`Save failed: ${e.message}`),
  });

  // ── Loading message cycling ─────────────────────────────────────────────────
  const anyLoading = notesLoading || flashcardsLoading || quizLoading;
  useEffect(() => {
    if (!anyLoading) { setLoadingMsgIndex(0); return; }
    const interval = setInterval(() => { setLoadingMsgIndex((i) => i + 1); }, 4000);
    return () => clearInterval(interval);
  }, [anyLoading]);

  // ── tRPC queries ─────────────────────────────────────────────────────────────
  const { data: customDecks } = trpc.customDecks.list.useQuery();
  const { data: allTopics } = trpc.topics.listAll.useQuery();

  // ── Combined text ────────────────────────────────────────────────────────────
  const extractedFileTexts = uploadedFiles
    .filter((f) => f.status === "done" && f.extractedText)
    .map((f) => `[From: ${f.name}]\n${f.extractedText}`)
    .join("\n\n---\n\n");

  const combinedText = [rawText, hiddenTranscript, extractedFileTexts].filter(Boolean).join("\n\n---\n\n");
  const canGenerate = combinedText.trim().length > 20 && combinedText.trim().length <= 1000000;
  const isContentTooLarge = combinedText.trim().length > 200000;
  const isContentLarge = combinedText.trim().length > 80000;
  const isLoading = anyLoading;
  const extractingCount = uploadedFiles.filter((f) => f.status === "extracting").length;
  const hasContent = combinedText.trim().length > 20;

  const sourceCount =
    (rawText.trim().length > 0 ? 1 : 0) +
    (hiddenTranscript.trim().length > 0 ? 1 : 0) +
    uploadedFiles.filter((f) => f.status === "done").length;

  // ── File upload handling ───────────────────────────────────────────────────
  const processFile = useCallback(
    async (file: File) => {
      const MAX_SIZE = 16 * 1024 * 1024;
      if (file.size > MAX_SIZE) { toast.error(`${file.name} exceeds the 16 MB limit.`); return; }
      const isDuplicate = uploadedFiles.some((f) => f.name === file.name && f.size === file.size);
      if (isDuplicate) { toast.info(`${file.name} is already added.`); return; }
      const reader = new FileReader();
      reader.onload = async (e) => {
        const dataUrl = e.target?.result as string;
        const base64 = dataUrl.split(",")[1];
        const newFile: UploadedFile = {
          name: file.name, mimeType: file.type || "application/octet-stream",
          base64, size: file.size, status: "extracting",
        };
        setUploadedFiles((prev) => [...prev, newFile]);
        try {
          const result = await extractFileMut.mutateAsync({
            fileBase64: base64, mimeType: file.type || "application/octet-stream", filename: file.name,
          });
          setUploadedFiles((prev) =>
            prev.map((f) => f.name === file.name && f.status === "extracting"
              ? { ...f, status: "done", extractedText: result.text } : f)
          );
          toast.success(`Extracted text from ${file.name}`);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Extraction failed";
          setUploadedFiles((prev) =>
            prev.map((f) => f.name === file.name && f.status === "extracting"
              ? { ...f, status: "error", errorMsg: msg } : f)
          );
          toast.error(`Failed to extract ${file.name}: ${msg}`);
        }
      };
      reader.readAsDataURL(file);
    },
    [extractFileMut, uploadedFiles]
  );

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      files.forEach(processFile);
      e.target.value = "";
    },
    [processFile]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const files = Array.from(e.dataTransfer.files);
      files.forEach(processFile);
    },
    [processFile]
  );

  const removeFile = (name: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.name !== name));
  };

  // ── Video URL extraction ─────────────────────────────────────────────────────
  async function handleExtractVideoUrl() {
    const url = videoUrl.trim();
    if (!url) return;
    setVideoUrlStatus("extracting");
    setVideoUrlError("");
    try {
      const result = await extractVideoMut.mutateAsync({ url });
      const text = result.text;
      setHiddenTranscript(text);
      try {
        const u = new URL(url);
        const vid = u.searchParams.get("v");
        setVideoTitle(vid ? `YouTube video (${vid})` : u.hostname);
      } catch {
        setVideoTitle(url.length > 50 ? url.slice(0, 47) + "…" : url);
      }
      setVideoUrl("");
      setVideoUrlStatus("done");
      setAttachPanel("none");
      toast.success("Video transcript ready — generate below!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Extraction failed";
      setVideoUrlStatus("error");
      setVideoUrlError(msg);
    }
  }

  // ── Generate all ─────────────────────────────────────────────────────────────
  function handleGenerateAll() {
    if (!canGenerate) return toast.error("Please add at least 20 characters of content first.");
    setNotes("");
    setFlashcards([]);
    setQuizQuestions([]);
    setQuizAnswers({});
    setShowExplanations(new Set());
    setFlippedCards(new Set());
    setHasGenerated(false);
    setNotesLoading(true);
    setFlashcardsLoading(true);
    setQuizLoading(true);
    setActiveTab("notes");
    setAttachPanel("none");

    generateNotesMut.mutate({ rawText: combinedText });

    setFlashcardsCountdown(10);
    const fcInterval = setInterval(() => {
      setFlashcardsCountdown((prev) => {
        if (prev === null || prev <= 1) { clearInterval(fcInterval); return null; }
        return prev - 1;
      });
    }, 1000);
    setTimeout(() => {
      clearInterval(fcInterval);
      setFlashcardsCountdown(null);
      generateFlashcardsMut.mutate({ rawText: combinedText });
    }, 10000);

    setQuizCountdown(20);
    const qzInterval = setInterval(() => {
      setQuizCountdown((prev) => {
        if (prev === null || prev <= 1) { clearInterval(qzInterval); return null; }
        return prev - 1;
      });
    }, 1000);
    setTimeout(() => {
      clearInterval(qzInterval);
      setQuizCountdown(null);
      generateQuizMut.mutate({ rawText: combinedText });
    }, 20000);
  }

  // ── Chat ─────────────────────────────────────────────────────────────────────
  const notesSource = notes || combinedText;

  function handleSendChat() {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatHistory((prev) => [...prev, { role: "user", content: msg }]);
    setChatInput("");
    chatMut.mutate({ userMessage: msg, notesContext: notesSource, chatHistory });
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }

  // ── Flashcard flip ───────────────────────────────────────────────────────────
  function toggleCard(i: number) {
    setFlippedCards((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  // ── Quiz ─────────────────────────────────────────────────────────────────────
  function handleQuizAnswer(qi: number, option: string) {
    if (quizAnswers[qi]) return;
    setQuizAnswers((prev) => ({ ...prev, [qi]: option }));
    setShowExplanations((prev) => { const n = new Set(prev); n.add(qi); return n; });
  }

  const quizCorrect = Object.entries(quizAnswers).filter(
    ([qi, ans]) => quizQuestions[+qi]?.correct_answer === ans[0]
  ).length;
  const quizAnswered = Object.keys(quizAnswers).length;
  const quizScore = quizAnswered > 0 ? Math.round((quizCorrect / quizAnswered) * 100) : 0;

  // ── Save to deck ─────────────────────────────────────────────────────────────
  function handleSaveToDeck() {
    if (flashcards.length === 0) return;
    setSaveDeckMode("new");
    setNewDeckTitle("AI Study Hub Deck");
    setSelectedDeckId("");
    setSaveDeckOpen(true);
  }

  function confirmSaveToDeck() {
    const cards = flashcards.map((c) => ({ front: c.front, back: c.back }));
    if (saveDeckMode === "new") {
      saveFlashcardsMut.mutate({ deckId: null, deckTitle: newDeckTitle || "AI Study Hub Deck", cards });
    } else {
      const id = parseInt(selectedDeckId);
      if (!id) return toast.error("Please select a deck.");
      saveFlashcardsMut.mutate({ deckId: id, cards });
    }
  }

  // ── Save to question bank ────────────────────────────────────────────────────
  function handleSaveToQB() {
    if (quizQuestions.length === 0) return;
    setSelectedTopicId("");
    setSaveQBOpen(true);
  }

  function confirmSaveToQB() {
    const topicId = parseInt(selectedTopicId);
    if (!topicId) return toast.error("Please select a topic.");
    const questions = quizQuestions.map((q) => {
      const optionLetters = ["A", "B", "C", "D"] as const;
      const correctIdx = q.options.findIndex((o) => o[0] === q.correct_answer);
      const correctOption = optionLetters[correctIdx >= 0 ? correctIdx : 0];
      return {
        question: q.question,
        optionA: q.options[0]?.slice(3) || q.options[0] || "",
        optionB: q.options[1]?.slice(3) || q.options[1] || "",
        optionC: q.options[2]?.slice(3) || q.options[2] || "",
        optionD: q.options[3]?.slice(3) || q.options[3] || "",
        correctOption,
        explanation: q.explanation,
      };
    });
    saveQuizMut.mutate({ topicId, questions });
  }

  // ── Tab definitions ──────────────────────────────────────────────────────────
  const tabs: { id: OutputTab; label: string; icon: React.ReactNode; count?: number; isLoading?: boolean }[] = [
    { id: "notes", label: "Notes", icon: <StickyNote className="w-4 h-4" />, isLoading: notesLoading },
    { id: "flashcards", label: "Flashcards", icon: <BookOpen className="w-4 h-4" />, count: flashcards.length, isLoading: flashcardsLoading },
    { id: "quiz", label: "Quiz", icon: <ClipboardList className="w-4 h-4" />, count: quizQuestions.length, isLoading: quizLoading },
    { id: "learn", label: "Learn", icon: <Brain className="w-4 h-4" /> },
    { id: "chat", label: "AI Assistant", icon: <MessageCircle className="w-4 h-4" /> },
  ];

  // ── Attach panel toggle ──────────────────────────────────────────────────────
  function toggleAttachPanel(panel: AttachPanel) {
    setAttachPanel((prev) => prev === panel ? "none" : panel);
  }

  return (
    <AppLayout>
      <div className="container py-6 max-w-3xl">

        {/* ── Page Header ──────────────────────────────────────────────────── */}
        <div className="mb-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-teal-500 flex items-center justify-center shadow-sm mx-auto mb-3">
            <Brain className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">AI Study Hub</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Add your material, generate a complete study set, then master it with Learn mode.
          </p>
        </div>

        {/* ── Chat Input Box (always visible at top) ───────────────────────── */}
        {!hasGenerated && !anyLoading && (
          <div className="mb-6">
            {/* Source pills */}
            {(uploadedFiles.length > 0 || hiddenTranscript || rawText.trim()) && (
              <div className="flex flex-wrap gap-2 mb-3">
                {uploadedFiles.map((f) => (
                  <div
                    key={f.name}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      f.status === "extracting"
                        ? "border-blue-200 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                        : f.status === "done"
                        ? "border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300"
                        : "border-rose-200 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {f.status === "extracting" ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      getFileIcon(f.mimeType)
                    )}
                    <span className="max-w-[120px] truncate">{f.name}</span>
                    <button onClick={() => removeFile(f.name)} className="ml-0.5 hover:opacity-70">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {hiddenTranscript && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-rose-200 bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300">
                    <Youtube className="w-3 h-3" />
                    <span>{videoTitle || "Video transcript"}</span>
                    <button
                      onClick={() => { setHiddenTranscript(""); setVideoTitle(""); setVideoUrlStatus("idle"); }}
                      className="ml-0.5 hover:opacity-70"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                {rawText.trim() && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-teal-200 bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-300">
                    <FileText className="w-3 h-3" />
                    <span>{rawText.length.toLocaleString()} chars of text</span>
                    <button onClick={() => setRawText("")} className="ml-0.5 hover:opacity-70">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Main input card */}
            <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
              {/* Attach panels */}
              {attachPanel === "file" && (
                <div className="border-b border-border p-4">
                  <div
                    className={`border-2 border-dashed rounded-xl transition-all ${
                      isDragOver
                        ? "border-blue-400 bg-blue-50 dark:bg-blue-900/20 p-8"
                        : "border-border hover:border-blue-300 dark:hover:border-blue-700 hover:bg-muted/30 p-5"
                    }`}
                    onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragOver(false); }}
                    onDrop={handleDrop}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept={ACCEPTED_TYPES}
                      className="hidden"
                      onChange={handleFileInputChange}
                    />
                    {isDragOver ? (
                      <div className="text-center">
                        <Upload className="w-8 h-8 text-blue-500 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">Drop to add files</p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-4">
                        <div className="flex gap-2 text-muted-foreground shrink-0">
                          <FileText className="w-4 h-4" />
                          <Music className="w-4 h-4" />
                          <Image className="w-4 h-4" />
                          <Video className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-muted-foreground font-medium">Drag &amp; drop files here</p>
                          <p className="text-xs text-muted-foreground/70 mt-0.5">PDF · DOCX · TXT · Images · Audio · Video · Max 16 MB</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="shrink-0"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="w-3.5 h-3.5 mr-1.5" />
                          Browse
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {attachPanel === "video" && (
                <div className="border-b border-border p-4">
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="https://youtube.com/watch?v=..."
                        className="pl-9"
                        value={videoUrl}
                        onChange={(e) => { setVideoUrl(e.target.value); setVideoUrlStatus("idle"); setVideoUrlError(""); }}
                        onKeyDown={(e) => { if (e.key === "Enter") handleExtractVideoUrl(); }}
                        autoFocus
                      />
                    </div>
                    <Button
                      onClick={handleExtractVideoUrl}
                      disabled={!videoUrl.trim() || videoUrlStatus === "extracting"}
                      variant="outline"
                      className="shrink-0"
                    >
                      {videoUrlStatus === "extracting" ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Extracting…</>
                      ) : (
                        <><FileText className="w-4 h-4 mr-2" />Get Transcript</>
                      )}
                    </Button>
                  </div>
                  {videoUrlStatus === "error" && (
                    <p className="text-xs text-rose-500 mt-2">{videoUrlError}</p>
                  )}
                </div>
              )}

              {attachPanel === "text" && (
                <div className="border-b border-border p-4 space-y-2">
                  <Textarea
                    placeholder="Paste your lecture notes, textbook excerpt, or any study material here…"
                    className="min-h-[160px] font-mono text-sm resize-y border-0 focus-visible:ring-0 p-0 shadow-none"
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    autoFocus
                  />
                  <div className="flex items-center justify-between">
                    <span className={`text-xs text-muted-foreground ${isContentTooLarge ? "text-rose-600 dark:text-rose-400 font-medium" : ""}`}>
                      {rawText.length.toLocaleString()} chars
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-xs gap-1.5 h-7"
                      onClick={async () => {
                        try {
                          const text = await navigator.clipboard.readText();
                          if (!text.trim()) return toast.info("Clipboard is empty.");
                          setRawText((prev) => prev ? prev + "\n\n" + text : text);
                          toast.success(`Pasted ${text.length.toLocaleString()} characters.`);
                        } catch {
                          toast.error("Clipboard access denied. Try Ctrl+V directly in the text box.");
                        }
                      }}
                    >
                      <Clipboard className="w-3 h-3" />
                      Paste from Clipboard
                    </Button>
                  </div>
                </div>
              )}

              {/* Bottom bar: action chips + generate button */}
              <div className="flex items-center gap-2 px-3 py-2.5">
                {/* Attachment chips */}
                <div className="flex items-center gap-1.5 flex-1 min-w-0 flex-wrap">
                  <button
                    onClick={() => toggleAttachPanel("file")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                      attachPanel === "file"
                        ? "bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300"
                        : "border-border text-muted-foreground hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Files
                    {uploadedFiles.length > 0 && (
                      <span className="ml-0.5 w-4 h-4 rounded-full bg-blue-500 text-white text-[10px] flex items-center justify-center font-bold">
                        {uploadedFiles.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => toggleAttachPanel("video")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                      attachPanel === "video"
                        ? "bg-rose-100 dark:bg-rose-900/30 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300"
                        : "border-border text-muted-foreground hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                    }`}
                  >
                    <Youtube className="w-3.5 h-3.5" />
                    Video Link
                    {hiddenTranscript && (
                      <span className="ml-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">1</span>
                    )}
                  </button>

                  <button
                    onClick={() => toggleAttachPanel("text")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                      attachPanel === "text"
                        ? "bg-teal-100 dark:bg-teal-900/30 border-teal-300 dark:border-teal-700 text-teal-700 dark:text-teal-300"
                        : "border-border text-muted-foreground hover:border-teal-300 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-900/20"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Paste Text
                    {rawText.trim() && (
                      <span className="ml-0.5 w-4 h-4 rounded-full bg-teal-500 text-white text-[10px] flex items-center justify-center font-bold">1</span>
                    )}
                  </button>
                </div>

                {/* Generate button */}
                <Button
                  onClick={handleGenerateAll}
                  disabled={!canGenerate || isLoading || extractingCount > 0}
                  className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white gap-2 px-4"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate Study Set
                </Button>
              </div>
            </div>

            {/* Warnings */}
            {isContentTooLarge && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 mt-3">
                <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <p className="text-sm text-rose-700 dark:text-rose-300">
                  Content is very large ({combinedText.length.toLocaleString()} chars). Consider removing some content.
                </p>
              </div>
            )}
            {isContentLarge && !isContentTooLarge && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 mt-3">
                <Loader2 className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Large content ({combinedText.length.toLocaleString()} chars) — generation may take 60–90 seconds.
                </p>
              </div>
            )}

            {/* Empty state hint */}
            {!hasContent && (
              <p className="text-center text-xs text-muted-foreground mt-4">
                Add content above to get started — upload a file, paste a video link, or type your notes
              </p>
            )}
          </div>
        )}

        {/* ── Loading State ─────────────────────────────────────────────────── */}
        {anyLoading && !hasGenerated && (
          <Card className="border-blue-100 dark:border-blue-900/30 mb-6">
            <CardContent className="p-0">
              <GeneratingOverlay msgIndex={loadingMsgIndex} />
            </CardContent>
          </Card>
        )}

        {/* ── Output Section (tabs) ─────────────────────────────────────────── */}
        {hasGenerated && (
          <div>
            {/* Tab bar */}
            <div
              className="flex items-center gap-1 mb-4 border-b border-border pb-0 overflow-x-auto"
              style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-all whitespace-nowrap ${
                    activeTab === tab.id
                      ? "border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-900/10"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                  }`}
                >
                  {tab.isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                  ) : (
                    tab.icon
                  )}
                  {tab.label}
                  {tab.isLoading && (
                    <span className="text-xs px-1.5 py-0.5 rounded-full font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-500 dark:text-blue-400 animate-pulse">
                      …
                    </span>
                  )}
                  {!tab.isLoading && tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${
                        activeTab === tab.id
                          ? "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
              <div className="ml-auto">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-foreground gap-1.5 text-xs"
                  onClick={() => setHasGenerated(false)}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  New Material
                </Button>
              </div>
            </div>

            {/* ── Notes Tab ──────────────────────────────────────────────────── */}
            {activeTab === "notes" && notesLoading && (
              <Card>
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-center gap-2 mb-4">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                    <span className="text-sm text-muted-foreground">Writing your study notes…</span>
                  </div>
                  {[100, 80, 90, 60, 85, 70, 95, 55].map((w, i) => (
                    <div key={i} className={`h-3 rounded-full bg-muted animate-pulse`} style={{ width: `${w}%`, animationDelay: `${i * 0.1}s` }} />
                  ))}
                </CardContent>
              </Card>
            )}
            {activeTab === "notes" && !notesLoading && (
              <Card>
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <StickyNote className="w-4 h-4 text-blue-500" />
                    Study Notes
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setActiveTab("flashcards")}>
                      <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                      Flashcards
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setActiveTab("quiz")}>
                      <ClipboardList className="w-3.5 h-3.5 mr-1.5" />
                      Quiz
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <ScrollArea className="h-[540px] pr-2">
                    <SimpleMarkdown text={notes} />
                  </ScrollArea>
                </CardContent>
              </Card>
            )}

            {/* ── Flashcards Tab ──────────────────────────────────────── */}
            {activeTab === "flashcards" && flashcardsCountdown !== null && (
              <Card>
                <CardContent className="p-6 flex flex-col items-center justify-center gap-3 py-12">
                  <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                    <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{flashcardsCountdown}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">Flashcards starting in {flashcardsCountdown}s…</p>
                  <p className="text-xs text-muted-foreground/60">Spacing requests to stay within rate limits</p>
                </CardContent>
              </Card>
            )}
            {activeTab === "flashcards" && flashcardsCountdown === null && flashcardsLoading && (
              <Card>
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-center gap-2 mb-4">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                    <span className="text-sm text-muted-foreground">Generating flashcards…</span>
                  </div>
                  {[100, 80, 90, 60, 85, 70, 95, 55].map((w, i) => (
                    <div key={i} className="h-3 rounded-full bg-muted animate-pulse" style={{ width: `${w}%`, animationDelay: `${i * 0.1}s` }} />
                  ))}
                </CardContent>
              </Card>
            )}
            {activeTab === "flashcards" && flashcardsCountdown === null && !flashcardsLoading && (
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{flashcards.length} flashcards</p>
                    <p className="text-xs text-muted-foreground">{flippedCards.size} flipped · Click any card to reveal the answer</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setFlippedCards(new Set())}>
                      <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                      Reset All
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-violet-300 text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-900/20"
                      onClick={() => setActiveTab("learn")}
                    >
                      <Brain className="w-3.5 h-3.5 mr-1.5" />
                      Start Learn Mode
                    </Button>
                    <Button
                      size="sm"
                      className="bg-teal-600 hover:bg-teal-700 text-white"
                      onClick={handleSaveToDeck}
                    >
                      <Save className="w-3.5 h-3.5 mr-1.5" />
                      Save to My Decks
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {flashcards.map((card, i) => {
                    const flipped = flippedCards.has(i);
                    return (
                      <div key={i} onClick={() => toggleCard(i)} className="cursor-pointer select-none group">
                        <div
                          className={`min-h-[140px] rounded-xl border-2 p-4 transition-all duration-200 flex flex-col justify-between ${
                            flipped
                              ? "border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20"
                              : "border-border bg-card hover:border-blue-200 dark:hover:border-blue-800 hover:shadow-sm"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-xs font-semibold uppercase tracking-wide ${flipped ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground"}`}>
                              {flipped ? "Answer" : "Question"}
                            </span>
                            <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                              {flipped ? "Click to hide" : "Click to reveal"}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-foreground flex-1">
                            {flipped ? card.back : card.front}
                          </p>
                          <div className="mt-3 flex items-center gap-1">
                            {[...Array(3)].map((_, dot) => (
                              <div
                                key={dot}
                                className={`w-1.5 h-1.5 rounded-full transition-colors ${
                                  flipped ? (dot === 0 ? "bg-blue-400" : "bg-blue-200 dark:bg-blue-800") : "bg-muted-foreground/20"
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Quiz Tab ──────────────────────────────────────────────── */}
            {activeTab === "quiz" && quizCountdown !== null && (
              <Card>
                <CardContent className="p-6 flex flex-col items-center justify-center gap-3 py-12">
                  <div className="w-16 h-16 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                    <span className="text-2xl font-bold text-violet-600 dark:text-violet-400">{quizCountdown}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">Quiz starting in {quizCountdown}s…</p>
                  <p className="text-xs text-muted-foreground/60">Spacing requests to stay within rate limits</p>
                </CardContent>
              </Card>
            )}
            {activeTab === "quiz" && quizCountdown === null && quizLoading && (
              <Card>
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-center gap-2 mb-4">
                    <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                    <span className="text-sm text-muted-foreground">Generating quiz questions…</span>
                  </div>
                  {[100, 80, 90, 60, 85, 70, 95, 55].map((w, i) => (
                    <div key={i} className="h-3 rounded-full bg-muted animate-pulse" style={{ width: `${w}%`, animationDelay: `${i * 0.1}s` }} />
                  ))}
                </CardContent>
              </Card>
            )}
            {activeTab === "quiz" && quizCountdown === null && !quizLoading && (
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {quizAnswered} / {quizQuestions.length} answered
                    </p>
                    {quizAnswered > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {quizCorrect} correct · {quizScore}% score
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {quizAnswered > 0 && (
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <Progress value={quizScore} className="h-2 flex-1" />
                        <span className={`text-xs font-semibold ${quizScore >= 80 ? "text-emerald-600 dark:text-emerald-400" : quizScore >= 60 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400"}`}>
                          {quizScore}%
                        </span>
                      </div>
                    )}
                    <Button
                      size="sm"
                      className="bg-violet-600 hover:bg-violet-700 text-white"
                      onClick={handleSaveToQB}
                    >
                      <Save className="w-3.5 h-3.5 mr-1.5" />
                      Save to Question Bank
                    </Button>
                  </div>
                </div>

                <div className="space-y-4">
                  {quizQuestions.map((q, qi) => {
                    const selected = quizAnswers[qi];
                    const revealed = showExplanations.has(qi);
                    return (
                      <Card key={qi} className={`border-2 transition-colors ${revealed ? (quizQuestions[qi]?.correct_answer === selected?.[0] ? "border-emerald-200 dark:border-emerald-800" : "border-rose-200 dark:border-rose-800") : "border-border"}`}>
                        <CardContent className="p-5">
                          <div className="flex items-start gap-3 mb-4">
                            <span className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {qi + 1}
                            </span>
                            <p className="text-sm font-medium text-foreground leading-relaxed">{q.question}</p>
                          </div>
                          <div className="space-y-2 ml-10">
                            {q.options.map((opt, oi) => {
                              const letter = opt[0];
                              let cls = "w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-all flex items-center gap-2.5 ";
                              if (!selected) {
                                cls += "border-border hover:border-blue-300 hover:bg-blue-50/50 dark:hover:bg-blue-900/10";
                              } else if (letter === q.correct_answer) {
                                cls += "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300";
                              } else if (opt === selected) {
                                cls += "border-rose-400 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400";
                              } else {
                                cls += "border-border opacity-50";
                              }
                              return (
                                <button
                                  key={oi}
                                  className={cls}
                                  disabled={!!selected}
                                  onClick={() => handleQuizAnswer(qi, opt)}
                                >
                                  <span className="w-5 h-5 rounded-full border-2 border-current flex items-center justify-center text-xs font-bold shrink-0">
                                    {letter}
                                  </span>
                                  <span>{opt.slice(3)}</span>
                                </button>
                              );
                            })}
                          </div>
                          {revealed && (
                            <div className="mt-3 ml-10 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-3 py-2.5">
                              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-1">Explanation</p>
                              <p className="text-xs text-blue-600 dark:text-blue-400 leading-relaxed">{q.explanation}</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {quizAnswered === quizQuestions.length && quizQuestions.length > 0 && (
                  <Card className={`border-2 ${quizScore >= 80 ? "border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20" : "border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20"}`}>
                    <CardContent className="p-5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${quizScore >= 80 ? "bg-emerald-100 dark:bg-emerald-900/40" : "bg-amber-100 dark:bg-amber-900/40"}`}>
                          {quizScore >= 80 ? <Trophy className="w-6 h-6 text-emerald-500" /> : <Target className="w-6 h-6 text-amber-500" />}
                        </div>
                        <div>
                          <p className={`font-bold text-lg ${quizScore >= 80 ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}>
                            {quizScore}% — {quizScore >= 80 ? "Great work!" : "Keep studying"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {quizCorrect} correct out of {quizQuestions.length} questions
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setQuizAnswers({}); setShowExplanations(new Set()); }}
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                          Retake
                        </Button>
                        <Button
                          size="sm"
                          className="bg-violet-600 hover:bg-violet-700 text-white"
                          onClick={() => setActiveTab("learn")}
                        >
                          <Brain className="w-3.5 h-3.5 mr-1.5" />
                          Learn Mode
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* ── Learn Tab ──────────────────────────────────────────────── */}
            {activeTab === "learn" && flashcards.length > 0 && (
              <LearnMode key={flashcards.length} flashcards={flashcards} />
            )}

            {/* ── Chat Tab ───────────────────────────────────────────────── */}
            {activeTab === "chat" && (
              <Card className="flex flex-col h-[600px]">
                <CardHeader className="pb-3 shrink-0">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-blue-500" />
                    AI Assistant
                    <span className="text-xs font-normal text-muted-foreground ml-1">
                      Ask anything about your material
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col flex-1 min-h-0 p-0 px-4 pb-4 gap-3">
                  <ScrollArea className="flex-1 min-h-0 pr-2">
                    {chatHistory.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full py-12 text-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                          <MessageCircle className="w-6 h-6 text-blue-500" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">Ask about your material</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Your AI assistant has read everything you uploaded
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 justify-center mt-2">
                          {["Summarize the key points", "What are the most important concepts?", "Quiz me on this material"].map((q) => (
                            <button
                              key={q}
                              onClick={() => { setChatInput(q); }}
                              className="text-xs px-3 py-1.5 rounded-full border border-border hover:border-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 text-muted-foreground hover:text-blue-600 transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 py-2">
                        {chatHistory.map((msg, i) => (
                          <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                            {msg.role === "assistant" && (
                              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-teal-500 flex items-center justify-center shrink-0 mt-0.5">
                                <Brain className="w-3.5 h-3.5 text-white" />
                              </div>
                            )}
                            <div
                              className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                                msg.role === "user"
                                  ? "bg-blue-600 text-white rounded-br-sm"
                                  : "bg-muted text-foreground rounded-bl-sm"
                              }`}
                            >
                              {msg.role === "assistant" ? (
                                <SimpleMarkdown text={msg.content} />
                              ) : (
                                msg.content
                              )}
                            </div>
                          </div>
                        ))}
                        {chatMut.isPending && (
                          <div className="flex gap-3 justify-start">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-teal-500 flex items-center justify-center shrink-0">
                              <Brain className="w-3.5 h-3.5 text-white" />
                            </div>
                            <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                              <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                              <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                            </div>
                          </div>
                        )}
                        <div ref={chatEndRef} />
                      </div>
                    )}
                  </ScrollArea>
                  <div className="flex gap-2 shrink-0">
                    <Textarea
                      placeholder="Ask anything about your material…"
                      className="min-h-[44px] max-h-[120px] resize-none text-sm"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          if (chatInput.trim() && !chatMut.isPending) handleSendChat();
                        }
                      }}
                    />
                    <Button
                      onClick={handleSendChat}
                      disabled={!chatInput.trim() || chatMut.isPending}
                      className="bg-blue-600 hover:bg-blue-700 text-white h-11 px-4 shrink-0 self-end"
                    >
                      {chatMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ── Save to Deck Dialog ──────────────────────────────────────────── */}
        <Dialog open={saveDeckOpen} onOpenChange={setSaveDeckOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-teal-500" />
                Save {flashcards.length} Flashcards to Deck
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="flex gap-2">
                <Button size="sm" variant={saveDeckMode === "new" ? "default" : "outline"} onClick={() => setSaveDeckMode("new")} className="flex-1">
                  <Plus className="w-3.5 h-3.5 mr-1.5" />New Deck
                </Button>
                <Button size="sm" variant={saveDeckMode === "existing" ? "default" : "outline"} onClick={() => setSaveDeckMode("existing")} className="flex-1" disabled={!customDecks || customDecks.length === 0}>
                  <BookOpen className="w-3.5 h-3.5 mr-1.5" />Existing Deck
                </Button>
              </div>
              {saveDeckMode === "new" ? (
                <div className="space-y-2">
                  <Label htmlFor="deck-title">Deck Name</Label>
                  <Input id="deck-title" value={newDeckTitle} onChange={(e) => setNewDeckTitle(e.target.value)} placeholder="e.g., Renal Physiology" />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Select Deck</Label>
                  <Select value={selectedDeckId} onValueChange={setSelectedDeckId}>
                    <SelectTrigger><SelectValue placeholder="Choose a deck…" /></SelectTrigger>
                    <SelectContent>
                      {customDecks?.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>{d.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSaveDeckOpen(false)}>Cancel</Button>
              <Button onClick={confirmSaveToDeck} disabled={saveFlashcardsMut.isPending} className="bg-teal-600 hover:bg-teal-700 text-white">
                {saveFlashcardsMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                Save Cards
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── Save to Question Bank Dialog ─────────────────────────────────── */}
        <Dialog open={saveQBOpen} onOpenChange={setSaveQBOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-violet-500" />
                Save {quizQuestions.length} Questions to Question Bank
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Questions will be submitted for admin review before appearing in the question bank.
              </p>
              <div className="space-y-2">
                <Label>Select Topic</Label>
                <Select value={selectedTopicId} onValueChange={setSelectedTopicId}>
                  <SelectTrigger><SelectValue placeholder="Choose a topic…" /></SelectTrigger>
                  <SelectContent>
                    {allTopics?.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSaveQBOpen(false)}>Cancel</Button>
              <Button onClick={confirmSaveToQB} disabled={saveQuizMut.isPending || !selectedTopicId} className="bg-violet-600 hover:bg-violet-700 text-white">
                {saveQuizMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                Submit Questions
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}

import { useState, useRef, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Streamdown } from "streamdown";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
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
  Zap,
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
  ChevronRight,
  RefreshCw,
  Brain,
  ClipboardList,
  StickyNote,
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

type OutputView = "none" | "notes" | "flashcards" | "quiz" | "chat";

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
  "application/msword",
  "text/plain",
  "text/markdown",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "audio/webm",
  "video/mp4",
  "video/quicktime",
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

// ─── Loading Overlay ──────────────────────────────────────────────────────────
function GeneratingOverlay({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-5">
      <div className="relative">
        <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
          <Sparkles className="w-8 h-8 text-blue-500 animate-pulse" />
        </div>
        <div className="absolute inset-0 rounded-full border-4 border-blue-200 dark:border-blue-800 border-t-blue-500 animate-spin" />
      </div>
      <div className="text-center space-y-1">
        <p className="text-sm font-medium text-foreground">{message}</p>
        <p className="text-xs text-muted-foreground">This may take 20–60 seconds for large content</p>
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
  const [hiddenTranscript, setHiddenTranscript] = useState(""); // stored internally, never shown in textarea
  const [videoTitle, setVideoTitle] = useState(""); // display label for the extracted video
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Generated content state ──────────────────────────────────────────────────
  const [notes, setNotes] = useState("");
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [showExplanations, setShowExplanations] = useState<Set<number>>(new Set());
  const [outputView, setOutputView] = useState<OutputView>("none");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // ── Dynamic loading messages ─────────────────────────────────────────────────
  const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);
  const NOTES_LOADING_MSGS = [
    "Reading your material…",
    "Identifying key concepts…",
    "Structuring the content…",
    "Polishing the output…",
  ];
  const FLASHCARD_LOADING_MSGS = [
    "Analyzing your notes…",
    "Crafting question-answer pairs…",
    "Optimizing for spaced repetition…",
    "Building your deck…",
  ];
  const QUIZ_LOADING_MSGS = [
    "Reading the material…",
    "Writing clinical-style questions…",
    "Adding answer explanations…",
    "Finalizing your quiz…",
  ];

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

  const generateNotesMut = trpc.ai.generateNotes.useMutation({
    onSuccess: (data) => {
      setNotes(data.notes);
      setOutputView("notes");
      toast.success("Notes generated!");
    },
    onError: (e) => toast.error(`Notes failed: ${e.message}`),
  });

  const generateFlashcardsMut = trpc.ai.generateFlashcards.useMutation({
    onSuccess: (data) => {
      setFlashcards(data.flashcards);
      setFlippedCards(new Set());
      setOutputView("flashcards");
      toast.success(`${data.flashcards.length} flashcards generated!`);
    },
    onError: (e) => toast.error(`Flashcards failed: ${e.message}`),
  });

  const generateQuizMut = trpc.ai.generateQuiz.useMutation({
    onSuccess: (data) => {
      setQuizQuestions(data.quizzes);
      setQuizAnswers({});
      setShowExplanations(new Set());
      setOutputView("quiz");
      toast.success(`${data.quizzes.length} quiz questions generated!`);
    },
    onError: (e) => toast.error(`Quiz failed: ${e.message}`),
  });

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
  const activeLoadingMsgs = generateNotesMut.isPending
    ? NOTES_LOADING_MSGS
    : generateFlashcardsMut.isPending
    ? FLASHCARD_LOADING_MSGS
    : QUIZ_LOADING_MSGS;

  useEffect(() => {
    const isAnyLoading =
      generateNotesMut.isPending ||
      generateFlashcardsMut.isPending ||
      generateQuizMut.isPending;
    if (!isAnyLoading) {
      setLoadingMsgIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingMsgIndex((i) => (i + 1) % activeLoadingMsgs.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [generateNotesMut.isPending, generateFlashcardsMut.isPending, generateQuizMut.isPending]);

  // ── tRPC queries ─────────────────────────────────────────────────────────────
  const { data: customDecks } = trpc.customDecks.list.useQuery();
  const { data: allTopics } = trpc.topics.listAll.useQuery();

  // ── Combined text from all sources ──────────────────────────────────────────
  const extractedFileTexts = uploadedFiles
    .filter((f) => f.status === "done" && f.extractedText)
    .map((f) => `[From: ${f.name}]\n${f.extractedText}`)
    .join("\n\n---\n\n");

  const combinedText = [rawText, hiddenTranscript, extractedFileTexts].filter(Boolean).join("\n\n---\n\n");
  const notesSource = notes || combinedText;
  const canGenerate = combinedText.trim().length > 20 && combinedText.trim().length <= 1000000;
  const canGenerateFromNotes = notesSource.trim().length > 20 && notesSource.trim().length <= 1000000;
  const isContentTooLarge = combinedText.trim().length > 200000;
  const isContentLarge = combinedText.trim().length > 80000;
  const isLoading =
    generateNotesMut.isPending || generateFlashcardsMut.isPending || generateQuizMut.isPending;
  const extractingCount = uploadedFiles.filter((f) => f.status === "extracting").length;

  // ── File upload handling ─────────────────────────────────────────────────────
  const processFile = useCallback(
    async (file: File) => {
      const MAX_SIZE = 16 * 1024 * 1024;
      if (file.size > MAX_SIZE) {
        toast.error(`${file.name} exceeds the 16 MB limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = async (e) => {
        const dataUrl = e.target?.result as string;
        const base64 = dataUrl.split(",")[1];
        const newFile: UploadedFile = {
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          base64,
          size: file.size,
          status: "extracting",
        };
        setUploadedFiles((prev) => [...prev, newFile]);
        try {
          const result = await extractFileMut.mutateAsync({
            fileBase64: base64,
            mimeType: file.type || "application/octet-stream",
            filename: file.name,
          });
          setUploadedFiles((prev) =>
            prev.map((f) =>
              f.name === file.name && f.status === "extracting"
                ? { ...f, status: "done", extractedText: result.text }
                : f
            )
          );
          toast.success(`Extracted text from ${file.name}`);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Extraction failed";
          setUploadedFiles((prev) =>
            prev.map((f) =>
              f.name === file.name && f.status === "extracting"
                ? { ...f, status: "error", errorMsg: msg }
                : f
            )
          );
          toast.error(`Failed to extract ${file.name}: ${msg}`);
        }
      };
      reader.readAsDataURL(file);
    },
    [extractFileMut]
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
      // Store transcript internally — never dump it into the visible text box
      setHiddenTranscript(text);
      // Extract a short display label from the URL
      try {
        const u = new URL(url);
        const vid = u.searchParams.get("v");
        setVideoTitle(vid ? `YouTube video (${vid})` : u.hostname);
      } catch {
        setVideoTitle(url.length > 50 ? url.slice(0, 47) + "…" : url);
      }
      setVideoUrl("");
      setVideoUrlStatus("done");
      toast.success("Video transcript ready — generate below!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Extraction failed";
      setVideoUrlStatus("error");
      setVideoUrlError(msg);
    }
  }

  // ── Generation handlers ──────────────────────────────────────────────────────
  function handleGenerateNotes() {
    if (!canGenerate) return toast.error("Please add at least 20 characters of content first.");
    generateNotesMut.mutate({ rawText: combinedText });
  }

  function handleGenerateFlashcards() {
    if (!canGenerateFromNotes) return toast.error("Generate notes first or add content.");
    generateFlashcardsMut.mutate({ notesText: notesSource });
  }

  function handleGenerateQuiz() {
    if (!canGenerateFromNotes) return toast.error("Generate notes first or add content.");
    generateQuizMut.mutate({ notesText: notesSource });
  }

  function handleSendChat() {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatHistory((prev) => [...prev, { role: "user", content: msg }]);
    setChatInput("");
    chatMut.mutate({ userMessage: msg, notesContext: notesSource, chatHistory });
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }

  function toggleCard(i: number) {
    setFlippedCards((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  function handleQuizAnswer(qi: number, option: string) {
    if (quizAnswers[qi]) return;
    setQuizAnswers((prev) => ({ ...prev, [qi]: option }));
    setShowExplanations((prev) => new Set(Array.from(prev).concat(qi)));
  }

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
      saveFlashcardsMut.mutate({
        deckId: null,
        deckTitle: newDeckTitle || "AI Study Hub Deck",
        cards,
      });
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

  // ── Quiz score ───────────────────────────────────────────────────────────────
  const quizCorrect = Object.entries(quizAnswers).filter(
    ([qi, ans]) => quizQuestions[+qi]?.correct_answer === ans[0]
  ).length;
  const quizAnswered = Object.keys(quizAnswers).length;
  const quizScore = quizAnswered > 0 ? Math.round((quizCorrect / quizAnswered) * 100) : 0;

  // ── Content source summary ───────────────────────────────────────────────────
  const hasContent = combinedText.trim().length > 20;
  const sourceCount =
    (rawText.trim().length > 0 ? 1 : 0) +
    (hiddenTranscript.trim().length > 0 ? 1 : 0) +
    uploadedFiles.filter((f) => f.status === "done").length;

  return (
    <AppLayout>
      <div className="container py-6 max-w-5xl">
        {/* ── Page Header ──────────────────────────────────────────────────── */}
        <div className="mb-8">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-teal-500 flex items-center justify-center shadow-sm shrink-0">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground tracking-tight">AI Study Hub</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Add your study material below, then generate notes, flashcards, or a quiz in one click.
              </p>
            </div>
          </div>
        </div>

        {/* ── Output View (when content is generated) ──────────────────────── */}
        {outputView !== "none" && !isLoading && (
          <div className="mb-6">
            {/* Output Navigation Bar */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground gap-1.5"
                onClick={() => setOutputView("none")}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Input
              </Button>
              <div className="flex items-center gap-1 ml-auto flex-wrap">
                {notes && (
                  <Button
                    size="sm"
                    variant={outputView === "notes" ? "default" : "outline"}
                    className={outputView === "notes" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
                    onClick={() => setOutputView("notes")}
                  >
                    <StickyNote className="w-3.5 h-3.5 mr-1.5" />
                    Notes
                  </Button>
                )}
                {flashcards.length > 0 && (
                  <Button
                    size="sm"
                    variant={outputView === "flashcards" ? "default" : "outline"}
                    className={outputView === "flashcards" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
                    onClick={() => setOutputView("flashcards")}
                  >
                    <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                    Flashcards
                    <Badge variant="secondary" className="ml-1.5 text-xs px-1.5 py-0">
                      {flashcards.length}
                    </Badge>
                  </Button>
                )}
                {quizQuestions.length > 0 && (
                  <Button
                    size="sm"
                    variant={outputView === "quiz" ? "default" : "outline"}
                    className={outputView === "quiz" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
                    onClick={() => setOutputView("quiz")}
                  >
                    <ClipboardList className="w-3.5 h-3.5 mr-1.5" />
                    Quiz
                    <Badge variant="secondary" className="ml-1.5 text-xs px-1.5 py-0">
                      {quizQuestions.length}
                    </Badge>
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={outputView === "chat" ? "default" : "outline"}
                  className={outputView === "chat" ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
                  onClick={() => setOutputView("chat")}
                >
                  <MessageCircle className="w-3.5 h-3.5 mr-1.5" />
                  Tutor Chat
                </Button>
              </div>
            </div>

            {/* ── Notes View ──────────────────────────────────────────────── */}
            {outputView === "notes" && (
              <Card className="border-blue-100 dark:border-blue-900/30">
                <CardHeader className="pb-3 border-b border-border/50">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <StickyNote className="w-4 h-4 text-blue-500" />
                      Study Notes
                    </CardTitle>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleGenerateFlashcards}
                        disabled={generateFlashcardsMut.isPending}
                      >
                        {generateFlashcardsMut.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5" />
                        )}
                        <span className="ml-1.5">Make Flashcards</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleGenerateQuiz}
                        disabled={generateQuizMut.isPending}
                      >
                        {generateQuizMut.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ClipboardList className="w-3.5 h-3.5" />
                        )}
                        <span className="ml-1.5">Make Quiz</span>
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4">
                  <ScrollArea className="h-[520px] pr-2">
                    <SimpleMarkdown text={notes} />
                  </ScrollArea>
                </CardContent>
              </Card>
            )}

            {/* ── Flashcards View ──────────────────────────────────────────── */}
            {outputView === "flashcards" && (
              <div className="space-y-4">
                {/* Flashcard header */}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-medium text-foreground">
                      {flashcards.length} flashcards
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {flippedCards.size} flipped · Click any card to reveal the answer
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setFlippedCards(new Set())}
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                      Reset All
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

                {/* Flashcard grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {flashcards.map((card, i) => {
                    const flipped = flippedCards.has(i);
                    return (
                      <div
                        key={i}
                        onClick={() => toggleCard(i)}
                        className="cursor-pointer select-none group"
                      >
                        <div
                          className={`
                            min-h-[140px] rounded-xl border-2 p-4 transition-all duration-200
                            flex flex-col justify-between
                            ${
                              flipped
                                ? "border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20"
                                : "border-border bg-card hover:border-blue-200 dark:hover:border-blue-800 hover:shadow-sm"
                            }
                          `}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span
                              className={`text-xs font-semibold uppercase tracking-wide ${
                                flipped
                                  ? "text-blue-600 dark:text-blue-400"
                                  : "text-muted-foreground"
                              }`}
                            >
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
                                  flipped
                                    ? dot === 0
                                      ? "bg-blue-400"
                                      : "bg-blue-200 dark:bg-blue-800"
                                    : "bg-muted-foreground/20"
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

            {/* ── Quiz View ────────────────────────────────────────────────── */}
            {outputView === "quiz" && (
              <div className="space-y-4">
                {/* Quiz header with score */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {quizAnswered} / {quizQuestions.length} answered
                      </p>
                      {quizAnswered > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {quizCorrect} correct · {quizScore}% score
                        </p>
                      )}
                    </div>
                    {quizAnswered > 0 && (
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <Progress value={quizScore} className="h-2 flex-1" />
                        <span
                          className={`text-xs font-semibold ${
                            quizScore >= 80
                              ? "text-emerald-600 dark:text-emerald-400"
                              : quizScore >= 60
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {quizScore}%
                        </span>
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    className="bg-teal-600 hover:bg-teal-700 text-white"
                    onClick={handleSaveToQB}
                  >
                    <Save className="w-3.5 h-3.5 mr-1.5" />
                    Submit to Question Bank
                  </Button>
                </div>

                {/* Quiz questions */}
                <div className="space-y-3">
                  {quizQuestions.map((q, qi) => {
                    const answered = quizAnswers[qi];
                    const correct = q.correct_answer;
                    const showExp = showExplanations.has(qi);
                    const isCorrectAnswer = answered && answered[0] === correct;

                    return (
                      <Card
                        key={qi}
                        className={`border-2 transition-colors ${
                          !answered
                            ? "border-border"
                            : isCorrectAnswer
                            ? "border-emerald-300 dark:border-emerald-700"
                            : "border-rose-300 dark:border-rose-700"
                        }`}
                      >
                        <CardContent className="p-4 space-y-3">
                          {/* Question */}
                          <div className="flex items-start gap-3">
                            <span
                              className={`
                                shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold
                                ${
                                  !answered
                                    ? "bg-muted text-muted-foreground"
                                    : isCorrectAnswer
                                    ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                                    : "bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300"
                                }
                              `}
                            >
                              {qi + 1}
                            </span>
                            <p className="text-sm font-medium text-foreground leading-relaxed pt-0.5">
                              {q.question}
                            </p>
                          </div>

                          {/* Options */}
                          <div className="space-y-2 pl-10">
                            {q.options.map((opt, oi) => {
                              const letter = opt[0];
                              const isCorrectOpt = letter === correct;
                              const isChosen = answered === opt;
                              let cls =
                                "border rounded-lg px-3 py-2.5 text-sm transition-all flex items-center gap-2.5 ";
                              if (!answered) {
                                cls +=
                                  "cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-300 dark:hover:border-blue-700 border-border";
                              } else if (isCorrectOpt) {
                                cls +=
                                  "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200";
                              } else if (isChosen) {
                                cls +=
                                  "bg-rose-50 dark:bg-rose-900/20 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200";
                              } else {
                                cls += "border-border text-muted-foreground opacity-50";
                              }
                              return (
                                <div
                                  key={oi}
                                  className={cls}
                                  onClick={() => handleQuizAnswer(qi, opt)}
                                >
                                  {answered && isCorrectOpt && (
                                    <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                                  )}
                                  {answered && isChosen && !isCorrectOpt && (
                                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                                  )}
                                  {!answered && (
                                    <span className="w-4 h-4 shrink-0 rounded-full border border-current flex items-center justify-center text-xs font-bold">
                                      {letter}
                                    </span>
                                  )}
                                  <span>{opt.slice(3)}</span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Explanation */}
                          {showExp && (
                            <div className="pl-10">
                              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-1">
                                  Explanation
                                </p>
                                <p className="text-sm text-foreground leading-relaxed">
                                  {q.explanation}
                                </p>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {/* End-of-quiz summary (Peak-End Rule) */}
                {quizAnswered === quizQuestions.length && quizQuestions.length > 0 && (
                  <Card className="border-2 border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20">
                    <CardContent className="p-5 text-center space-y-2">
                      <div className="text-3xl font-bold text-blue-700 dark:text-blue-300">
                        {quizScore}%
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {quizScore >= 90
                          ? "Outstanding! You've mastered this material."
                          : quizScore >= 75
                          ? "Great work! A few more reviews and you'll have this down."
                          : quizScore >= 60
                          ? "Good effort. Focus on the explanations for missed questions."
                          : "Keep going — review the material and try again."}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {quizCorrect} of {quizQuestions.length} correct
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() => {
                          setQuizAnswers({});
                          setShowExplanations(new Set());
                        }}
                      >
                        <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                        Retake Quiz
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* ── Chat View ────────────────────────────────────────────────── */}
            {outputView === "chat" && (
              <Card className="flex flex-col h-[560px]">
                <CardHeader className="pb-2 border-b">
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-blue-500" />
                    AI Tutor Chat
                    {notesSource && (
                      <Badge variant="secondary" className="text-xs ml-auto">
                        Notes context active
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <ScrollArea className="flex-1 p-4">
                  {chatHistory.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center gap-4 py-12">
                      <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                        <MessageCircle className="w-7 h-7 text-blue-500" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground mb-1">
                          Ask me anything about your material
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {notesSource
                            ? "Your notes are loaded as context."
                            : "Add content in the input section for context-aware answers."}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 justify-center">
                        {[
                          "Summarize the key concepts",
                          "What are the most important points?",
                          "Create a mnemonic for this",
                          "What might be tested on the exam?",
                        ].map((s) => (
                          <button
                            key={s}
                            className="text-xs border rounded-full px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:border-blue-300 dark:hover:border-blue-700 transition-colors text-muted-foreground hover:text-foreground"
                            onClick={() => setChatInput(s)}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {chatHistory.map((msg, i) => (
                        <div
                          key={i}
                          className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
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
                        <div className="flex justify-start">
                          <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1 items-center">
                            <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:0ms]" />
                            <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:150ms]" />
                            <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:300ms]" />
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  )}
                </ScrollArea>
                <div className="p-3 border-t flex gap-2">
                  <Textarea
                    placeholder="Ask your tutor anything… (Shift+Enter for new line)"
                    className="min-h-[40px] max-h-[120px] resize-none text-sm"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendChat();
                      }
                    }}
                  />
                  <Button
                    onClick={handleSendChat}
                    disabled={!chatInput.trim() || chatMut.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white shrink-0 self-end"
                  >
                    {chatMut.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ── Loading State ────────────────────────────────────────────────── */}
        {isLoading && (
          <div className="mb-6">
            <Card className="border-blue-100 dark:border-blue-900/30">
              <CardContent className="p-0">
                <GeneratingOverlay message={activeLoadingMsgs[loadingMsgIndex]} />
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Input Section (always visible unless in output view) ─────────── */}
        {(outputView === "none" || outputView === "chat") && !isLoading && (
          <div className="space-y-4">
            {/* Content Source Summary (when content exists) */}
            {hasContent && outputView === "none" && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <p className="text-sm text-emerald-700 dark:text-emerald-300 flex-1">
                  <span className="font-medium">{combinedText.length.toLocaleString()} characters</span> ready from{" "}
                  {sourceCount} source{sourceCount !== 1 ? "s" : ""}.
                  {extractingCount > 0 && (
                    <span className="ml-1 text-emerald-600 dark:text-emerald-400">
                      ({extractingCount} still extracting…)
                    </span>
                  )}
                </p>
              </div>
            )}

            {/* Content warnings */}
            {isContentTooLarge && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <p className="text-sm text-rose-700 dark:text-rose-300">
                  Content is very large ({combinedText.length.toLocaleString()} chars). Consider removing some content before generating.
                </p>
              </div>
            )}
            {isContentLarge && !isContentTooLarge && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <Loader2 className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Large content ({combinedText.length.toLocaleString()} chars) — generation may take 30–60 seconds.
                </p>
              </div>
            )}

            {/* Three input cards in a clean layout */}
            <div className="grid grid-cols-1 gap-4">
              {/* ── File Upload ─────────────────────────────────────────── */}
              <Card className="overflow-hidden">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <div className="w-6 h-6 rounded-md bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    </div>
                    Upload Files
                    <span className="text-xs font-normal text-muted-foreground ml-1">
                      PDF, Word, Images, Audio, Video · Max 16 MB
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div
                    className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${
                      isDragOver
                        ? "border-blue-400 bg-blue-50 dark:bg-blue-900/20 scale-[1.01]"
                        : "border-border hover:border-blue-300 dark:hover:border-blue-700 hover:bg-muted/30"
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragOver(true);
                    }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept={ACCEPTED_TYPES}
                      className="hidden"
                      onChange={handleFileInputChange}
                    />
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex gap-2.5 text-muted-foreground/50">
                        <FileText className="w-5 h-5" />
                        <Music className="w-5 h-5" />
                        <Image className="w-5 h-5" />
                        <Video className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        Drop files here or click to browse
                      </p>
                      <p className="text-xs text-muted-foreground">
                        PDF · DOCX · TXT · JPG/PNG · MP3/WAV · MP4/MOV
                      </p>
                    </div>
                  </div>

                  {uploadedFiles.length > 0 && (
                    <div className="space-y-2">
                      {uploadedFiles.map((f) => (
                        <div
                          key={f.name}
                          className="flex items-center gap-3 p-2.5 rounded-lg border bg-muted/20"
                        >
                          {getFileIcon(f.mimeType)}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{f.name}</p>
                            <p className="text-xs text-muted-foreground">{formatBytes(f.size)}</p>
                            {f.status === "extracting" && (
                              <div className="mt-1">
                                <Progress value={undefined} className="h-1" />
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  Extracting text…
                                </p>
                              </div>
                            )}
                            {f.status === "done" && (
                              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">
                                ✓ {f.extractedText?.length.toLocaleString()} characters extracted
                              </p>
                            )}
                            {f.status === "error" && (
                              <p className="text-xs text-rose-500 mt-0.5">✗ {f.errorMsg}</p>
                            )}
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="shrink-0 h-7 w-7"
                            onClick={() => removeFile(f.name)}
                          >
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* ── YouTube / Video Link ──────────────────────────────── */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <div className="w-6 h-6 rounded-md bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center">
                      <Youtube className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    </div>
                    Video Link
                    <span className="text-xs font-normal text-muted-foreground ml-1">
                      YouTube · Vimeo · Any video URL
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="https://youtube.com/watch?v=..."
                        className="pl-9"
                        value={videoUrl}
                        onChange={(e) => {
                          setVideoUrl(e.target.value);
                          setVideoUrlStatus("idle");
                          setVideoUrlError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleExtractVideoUrl();
                        }}
                      />
                    </div>
                    <Button
                      onClick={handleExtractVideoUrl}
                      disabled={!videoUrl.trim() || videoUrlStatus === "extracting"}
                      variant="outline"
                      className="shrink-0"
                    >
                      {videoUrlStatus === "extracting" ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Extracting…
                        </>
                      ) : (
                        <>
                          <FileText className="w-4 h-4 mr-2" />
                          Get Transcript
                        </>
                      )}
                    </Button>
                  </div>
                  {videoUrlStatus === "done" && hiddenTranscript && (
                    <div className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            Video ready
                          </p>
                          <p className="text-xs text-emerald-600 dark:text-emerald-400">
                            {videoTitle} · {hiddenTranscript.length.toLocaleString()} chars · Generate below
                          </p>
                        </div>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 shrink-0 text-emerald-600 hover:text-emerald-800"
                        onClick={() => { setHiddenTranscript(""); setVideoTitle(""); setVideoUrlStatus("idle"); }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                  {videoUrlStatus === "error" && (
                    <div className="rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-3 py-2">
                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        Could not extract transcript
                      </p>
                      <p className="text-xs text-rose-500 dark:text-rose-400 mt-0.5">
                        {videoUrlError}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* ── Text Input + Generate Actions ────────────────────── */}
              <Card className="border-2 border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <div className="w-6 h-6 rounded-md bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center">
                      <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    </div>
                    Paste Text
                    <span className="text-xs font-normal text-muted-foreground ml-1">
                      Lecture notes, textbook excerpts, or any study material
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    placeholder="Paste your lecture notes, textbook excerpt, or any study material here…"
                    className="min-h-[180px] font-mono text-sm resize-y"
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                  />

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <span className={isContentTooLarge ? "text-rose-600 dark:text-rose-400 font-medium" : ""}>
                        {rawText.length.toLocaleString()} chars typed
                      </span>
                      {extractedFileTexts && (
                        <span className="text-teal-600 dark:text-teal-400">
                          + {extractedFileTexts.length.toLocaleString()} from files
                        </span>
                      )}
                      {extractingCount > 0 && (
                        <span className="flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Extracting {extractingCount} file{extractingCount > 1 ? "s" : ""}…
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Generate Actions — the primary CTA area */}
                  <div className="rounded-xl bg-muted/40 border border-border/60 p-4 space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Generate from your content
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Button
                        onClick={handleGenerateNotes}
                        disabled={!canGenerate || isLoading}
                        className="bg-blue-600 hover:bg-blue-700 text-white justify-start gap-2 h-auto py-3 px-4"
                      >
                        <div className="flex flex-col items-start">
                          <div className="flex items-center gap-1.5">
                            <StickyNote className="w-4 h-4" />
                            <span className="font-semibold">Study Notes</span>
                          </div>
                          <span className="text-xs text-blue-200 font-normal mt-0.5">
                            Structured summary
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 ml-auto shrink-0" />
                      </Button>

                      <Button
                        onClick={handleGenerateFlashcards}
                        disabled={!canGenerate || isLoading}
                        variant="outline"
                        className="justify-start gap-2 h-auto py-3 px-4 hover:border-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20"
                      >
                        <div className="flex flex-col items-start">
                          <div className="flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                            <span className="font-semibold">Flashcards</span>
                          </div>
                          <span className="text-xs text-muted-foreground font-normal mt-0.5">
                            Q&A card deck
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 ml-auto shrink-0 text-muted-foreground" />
                      </Button>

                      <Button
                        onClick={handleGenerateQuiz}
                        disabled={!canGenerate || isLoading}
                        variant="outline"
                        className="justify-start gap-2 h-auto py-3 px-4 hover:border-violet-400 hover:bg-violet-50 dark:hover:bg-violet-900/20"
                      >
                        <div className="flex flex-col items-start">
                          <div className="flex items-center gap-1.5">
                            <ClipboardList className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                            <span className="font-semibold">Quiz</span>
                          </div>
                          <span className="text-xs text-muted-foreground font-normal mt-0.5">
                            Multiple choice
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 ml-auto shrink-0 text-muted-foreground" />
                      </Button>
                    </div>

                    {!hasContent && (
                      <p className="text-xs text-muted-foreground text-center pt-1">
                        Add content above to enable generation
                      </p>
                    )}
                  </div>

                  {/* Tutor Chat shortcut */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-muted-foreground hover:text-foreground gap-2"
                    onClick={() => setOutputView("chat")}
                  >
                    <MessageCircle className="w-4 h-4" />
                    Open AI Tutor Chat
                    <ChevronRight className="w-3.5 h-3.5 ml-auto" />
                  </Button>
                </CardContent>
              </Card>
            </div>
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
                <Button
                  size="sm"
                  variant={saveDeckMode === "new" ? "default" : "outline"}
                  onClick={() => setSaveDeckMode("new")}
                  className="flex-1"
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  New Deck
                </Button>
                <Button
                  size="sm"
                  variant={saveDeckMode === "existing" ? "default" : "outline"}
                  onClick={() => setSaveDeckMode("existing")}
                  className="flex-1"
                  disabled={!customDecks || customDecks.length === 0}
                >
                  <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                  Existing Deck
                </Button>
              </div>

              {saveDeckMode === "new" ? (
                <div className="space-y-2">
                  <Label htmlFor="deck-title">Deck Name</Label>
                  <Input
                    id="deck-title"
                    value={newDeckTitle}
                    onChange={(e) => setNewDeckTitle(e.target.value)}
                    placeholder="AI Study Hub Deck"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Select Deck</Label>
                  <Select value={selectedDeckId} onValueChange={setSelectedDeckId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a deck…" />
                    </SelectTrigger>
                    <SelectContent>
                      {customDecks?.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSaveDeckOpen(false)}>
                Cancel
              </Button>
              <Button
                className="bg-teal-600 hover:bg-teal-700 text-white"
                onClick={confirmSaveToDeck}
                disabled={saveFlashcardsMut.isPending}
              >
                {saveFlashcardsMut.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Cards
                  </>
                )}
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
                Submit {quizQuestions.length} Questions to Question Bank
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Questions will be submitted for admin review before being added to the official
                question pool.
              </p>
              <div className="space-y-2">
                <Label>Topic</Label>
                <Select value={selectedTopicId} onValueChange={setSelectedTopicId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a topic…" />
                  </SelectTrigger>
                  <SelectContent>
                    {allTopics?.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSaveQBOpen(false)}>
                Cancel
              </Button>
              <Button
                className="bg-violet-600 hover:bg-violet-700 text-white"
                onClick={confirmSaveToQB}
                disabled={saveQuizMut.isPending || !selectedTopicId}
              >
                {saveQuizMut.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Submit Questions
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}

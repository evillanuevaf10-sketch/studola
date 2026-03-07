import { useState, useRef, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Streamdown } from "streamdown";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  ChevronDown,
  ChevronUp,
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

// ─── File type helpers ────────────────────────────────────────────────────────
function getFileIcon(mimeType: string) {
  if (mimeType.startsWith("audio/")) return <Music className="w-4 h-4 text-blue-500" />;
  if (mimeType.startsWith("video/")) return <Video className="w-4 h-4 text-teal-500" />;
  if (mimeType.startsWith("image/")) return <Image className="w-4 h-4 text-green-500" />;
  if (mimeType === "application/pdf") return <FileText className="w-4 h-4 text-red-500" />;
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
  return <Streamdown className="prose prose-sm max-w-none dark:prose-invert text-sm leading-relaxed">{text}</Streamdown>;
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AIStudyHubPage() {
  // ── Input state ─────────────────────────────────────────────────────────────
  const [rawText, setRawText] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoUrlStatus, setVideoUrlStatus] = useState<"idle" | "extracting" | "done" | "error">("idle");
  const [videoUrlError, setVideoUrlError] = useState("");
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
  const [activeTab, setActiveTab] = useState("input");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // ── Dynamic loading messages ─────────────────────────────────────────────────
  const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);
  const NOTES_LOADING_MSGS = [
    "Reading your notes...",
    "Identifying key MCAT concepts...",
    "Structuring the material...",
    "Almost done — polishing the output...",
  ];
  const FLASHCARD_LOADING_MSGS = [
    "Analyzing your notes...",
    "Crafting question-answer pairs...",
    "Optimizing for spaced repetition...",
    "Building your deck...",
  ];
  const QUIZ_LOADING_MSGS = [
    "Reading the material...",
    "Writing MCAT-style questions...",
    "Adding answer explanations...",
    "Finalizing your quiz...",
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
      setActiveTab("notes");
      toast.success("Notes generated!");
    },
    onError: (e) => toast.error(`Notes failed: ${e.message}`),
  });

  const generateFlashcardsMut = trpc.ai.generateFlashcards.useMutation({
    onSuccess: (data) => {
      setFlashcards(data.flashcards);
      setFlippedCards(new Set());
      setActiveTab("flashcards");
      toast.success(`${data.flashcards.length} flashcards generated!`);
    },
    onError: (e) => toast.error(`Flashcards failed: ${e.message}`),
  });

  const generateQuizMut = trpc.ai.generateQuiz.useMutation({
    onSuccess: (data) => {
      setQuizQuestions(data.quizzes);
      setQuizAnswers({});
      setShowExplanations(new Set());
      setActiveTab("quiz");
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

  // ── Loading message cycling (after mutations are declared) ─────────────────────
  const activeLoadingMsgs = generateNotesMut.isPending
    ? NOTES_LOADING_MSGS
    : generateFlashcardsMut.isPending
    ? FLASHCARD_LOADING_MSGS
    : QUIZ_LOADING_MSGS;
  useEffect(() => {
    const isAnyLoading = generateNotesMut.isPending || generateFlashcardsMut.isPending || generateQuizMut.isPending;
    if (!isAnyLoading) { setLoadingMsgIndex(0); return; }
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

  const combinedText = [rawText, extractedFileTexts]
    .filter(Boolean)
    .join("\n\n---\n\n");

  const notesSource = notes || combinedText;
  const canGenerate = combinedText.trim().length > 20 && combinedText.trim().length <= 200000;
  const canGenerateFromNotes = notesSource.trim().length > 20 && notesSource.trim().length <= 200000;
  const isContentTooLarge = combinedText.trim().length > 200000;
  const isContentLarge = combinedText.trim().length > 80000;

  // ── File upload handling ─────────────────────────────────────────────────────
  const processFile = useCallback(async (file: File) => {
    const MAX_SIZE = 16 * 1024 * 1024; // 16 MB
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
  }, [extractFileMut]);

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

  // Video URL extraction
  async function handleExtractVideoUrl() {
    const url = videoUrl.trim();
    if (!url) return;
    setVideoUrlStatus("extracting");
    setVideoUrlError("");
    try {
      // Server handles all URL types: YouTube via Supadata API, other videos via Whisper
      const result = await extractVideoMut.mutateAsync({ url });
      const text = result.text;
      setRawText((prev) =>
        prev
          ? `${prev}\n\n---\n\n[Video Transcript from ${url}]\n${text}`
          : `[Video Transcript from ${url}]\n${text}`
      );
      setVideoUrl("");
      setVideoUrlStatus("done");
      toast.success("Video transcript extracted!");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Extraction failed";
      setVideoUrlStatus("error");
      setVideoUrlError(msg);
      // Don't show toast for expected errors (already shown in UI)
    }
  }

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

  const isLoading =
    generateNotesMut.isPending ||
    generateFlashcardsMut.isPending ||
    generateQuizMut.isPending;

  const extractingCount = uploadedFiles.filter((f) => f.status === "extracting").length;

  return (
    <AppLayout>
    <div className="container py-6 max-w-5xl">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center">
            <Zap className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">AI Study Hub</h1>
            <p className="text-sm text-muted-foreground">
              Powered by Claude Sonnet · Upload files, paste text, or add video links to generate study materials
            </p>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4 flex flex-wrap gap-1 h-auto">
          <TabsTrigger value="input" className="flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Input
          </TabsTrigger>
          <TabsTrigger value="notes" disabled={!notes} className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" /> Notes
            {notes && <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">✓</Badge>}
          </TabsTrigger>
          <TabsTrigger value="flashcards" disabled={flashcards.length === 0} className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" /> Flashcards
            {flashcards.length > 0 && <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">{flashcards.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="quiz" disabled={quizQuestions.length === 0} className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" /> Quiz
            {quizQuestions.length > 0 && <Badge variant="secondary" className="ml-1 text-xs px-1 py-0">{quizQuestions.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="chat" className="flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" /> Tutor Chat
          </TabsTrigger>
        </TabsList>

        {/* ── Input Tab ─────────────────────────────────────────────────────── */}
        <TabsContent value="input">
          <div className="space-y-4">
            {/* File Upload Dropzone */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Upload className="w-4 h-4 text-teal-500" />
                  Upload Files
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    PDF, Word, Images, Audio, Video · Max 16 MB each
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Drop zone */}
                <div
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                    isDragOver
                      ? "border-teal-400 bg-teal-50 dark:bg-teal-900/20"
                      : "border-border hover:border-teal-300 hover:bg-muted/30"
                  }`}
                  onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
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
                    <div className="flex gap-2 text-muted-foreground/60">
                      <FileText className="w-6 h-6" />
                      <Music className="w-6 h-6" />
                      <Image className="w-6 h-6" />
                      <Video className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      Drop files here or click to browse
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PDF · DOCX · TXT · JPG/PNG · MP3/WAV/M4A · MP4/MOV
                    </p>
                  </div>
                </div>

                {/* File list */}
                {uploadedFiles.length > 0 && (
                  <div className="space-y-2">
                    {uploadedFiles.map((f) => (
                      <div
                        key={f.name}
                        className="flex items-center gap-3 p-2.5 rounded-lg border bg-muted/30"
                      >
                        {getFileIcon(f.mimeType)}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{f.name}</p>
                          <p className="text-xs text-muted-foreground">{formatBytes(f.size)}</p>
                          {f.status === "extracting" && (
                            <div className="mt-1">
                              <Progress value={undefined} className="h-1" />
                              <p className="text-xs text-muted-foreground mt-0.5">Extracting text…</p>
                            </div>
                          )}
                          {f.status === "done" && (
                            <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                              ✓ {f.extractedText?.length.toLocaleString()} characters extracted
                            </p>
                          )}
                          {f.status === "error" && (
                            <p className="text-xs text-red-500 mt-0.5">✗ {f.errorMsg}</p>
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

            {/* Video Link */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Youtube className="w-4 h-4 text-red-500" />
                  Video Link
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    YouTube · Vimeo · Any video URL
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Link className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="https://youtube.com/watch?v=..."
                      className="pl-9"
                      value={videoUrl}
                      onChange={(e) => { setVideoUrl(e.target.value); setVideoUrlStatus("idle"); setVideoUrlError(""); }}
                      onKeyDown={(e) => { if (e.key === "Enter") handleExtractVideoUrl(); }}
                    />
                  </div>
                  <Button
                    onClick={handleExtractVideoUrl}
                    disabled={!videoUrl.trim() || videoUrlStatus === "extracting"}
                    variant="outline"
                    className="shrink-0"
                  >
                    {videoUrlStatus === "extracting" ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Extracting…</>
                    ) : (
                      <><FileText className="w-4 h-4 mr-2" /> Extract Transcript</>
                    )}
                  </Button>
                </div>
                {videoUrlStatus === "done" && (
                  <p className="text-xs text-green-600 dark:text-green-400 mt-2">✓ Transcript added to text input below</p>
                )}
                {videoUrlStatus === "error" && (
                  <div className="mt-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2">
                    <p className="text-xs font-semibold text-red-600 dark:text-red-400">✗ Could not extract transcript</p>
                    <p className="text-xs text-red-500 dark:text-red-400 mt-0.5">{videoUrlError}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Text Input */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-4 h-4 text-teal-500" />
                  Paste Text
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    Lecture notes, textbook excerpts, or any study material
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder="Paste your lecture notes, textbook excerpt, or any MCAT study material here… (minimum 20 characters)"
                  className="min-h-[200px] font-mono text-sm resize-y"
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                />
                {isContentTooLarge && (
                  <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-md px-3 py-2">
                    Content is too large ({combinedText.length.toLocaleString()} / 200,000 chars). Please remove some content before generating.
                  </div>
                )}
                {isContentLarge && !isContentTooLarge && (
                  <div className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
                    Large content ({combinedText.length.toLocaleString()} chars) — generation may take 30–60 seconds.
                  </div>
                )}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className={isContentTooLarge ? "text-red-600 dark:text-red-400 font-medium" : ""}>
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
                  <div className="flex gap-2 flex-wrap justify-end">
                    <Button
                      onClick={handleGenerateNotes}
                      disabled={!canGenerate || isLoading}
                      className="bg-teal-600 hover:bg-teal-700 text-white"
                    >
                      {generateNotesMut.isPending ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> {activeLoadingMsgs[loadingMsgIndex]}</>
                      ) : (
                        <><FileText className="w-4 h-4 mr-2" /> Generate Notes</>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleGenerateFlashcards}
                      disabled={!canGenerate || isLoading}
                    >
                      {generateFlashcardsMut.isPending ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> {activeLoadingMsgs[loadingMsgIndex]}</>
                      ) : (
                        <><BookOpen className="w-4 h-4 mr-2" /> Flashcards</>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleGenerateQuiz}
                      disabled={!canGenerate || isLoading}
                    >
                      {generateQuizMut.isPending ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> {activeLoadingMsgs[loadingMsgIndex]}</>
                      ) : (
                        <><Zap className="w-4 h-4 mr-2" /> Quiz</>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Notes Tab ─────────────────────────────────────────────────────── */}
        <TabsContent value="notes">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-500" />
                Generated Study Notes
              </CardTitle>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={handleGenerateFlashcards} disabled={generateFlashcardsMut.isPending}>
                  {generateFlashcardsMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookOpen className="w-3.5 h-3.5" />}
                  <span className="ml-1.5">Make Flashcards</span>
                </Button>
                <Button size="sm" variant="outline" onClick={handleGenerateQuiz} disabled={generateQuizMut.isPending}>
                  {generateQuizMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                  <span className="ml-1.5">Make Quiz</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px] pr-2">
                <SimpleMarkdown text={notes} />
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Flashcards Tab ────────────────────────────────────────────────── */}
        <TabsContent value="flashcards">
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-sm text-muted-foreground">{flashcards.length} flashcards · Click a card to flip it</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setFlippedCards(new Set())}>
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Reset All
                </Button>
                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white"
                  onClick={handleSaveToDeck}
                  disabled={flashcards.length === 0}
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" /> Save to My Decks
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {flashcards.map((card, i) => {
                const flipped = flippedCards.has(i);
                return (
                  <div key={i} onClick={() => toggleCard(i)} className="cursor-pointer select-none">
                    <Card className={`min-h-[120px] transition-all duration-200 hover:shadow-md border-2 ${flipped ? "border-teal-400 bg-teal-50 dark:bg-teal-900/20" : "border-border"}`}>
                      <CardContent className="p-4 flex flex-col justify-between h-full">
                        <div className="flex items-start justify-between gap-2">
                          <Badge variant={flipped ? "default" : "secondary"} className="text-xs shrink-0">
                            {flipped ? "Back" : "Front"}
                          </Badge>
                          {flipped ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-foreground">
                          {flipped ? card.back : card.front}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                );
              })}
            </div>
          </div>
        </TabsContent>

        {/* ── Quiz Tab ──────────────────────────────────────────────────────── */}
        <TabsContent value="quiz">
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-sm text-muted-foreground">
                {Object.keys(quizAnswers).length} / {quizQuestions.length} answered ·{" "}
                {Object.entries(quizAnswers).filter(([qi, ans]) => quizQuestions[+qi]?.correct_answer === ans[0]).length} correct
              </p>
              <Button
                size="sm"
                className="bg-teal-600 hover:bg-teal-700 text-white"
                onClick={handleSaveToQB}
                disabled={quizQuestions.length === 0}
              >
                <Save className="w-3.5 h-3.5 mr-1.5" /> Submit to Question Bank
              </Button>
            </div>
            {quizQuestions.map((q, qi) => {
              const answered = quizAnswers[qi];
              const correct = q.correct_answer;
              const showExp = showExplanations.has(qi);
              return (
                <Card key={qi} className={`border-2 ${answered ? (answered[0] === correct ? "border-green-400" : "border-red-400") : "border-border"}`}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="shrink-0 text-xs">Q{qi + 1}</Badge>
                      <p className="text-sm font-medium text-foreground leading-relaxed">{q.question}</p>
                    </div>
                    <div className="space-y-2">
                      {q.options.map((opt, oi) => {
                        const letter = opt[0];
                        const isCorrect = letter === correct;
                        const isChosen = answered === opt;
                        let cls = "border rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors ";
                        if (!answered) {
                          cls += "hover:bg-muted border-border";
                        } else if (isCorrect) {
                          cls += "bg-green-50 dark:bg-green-900/20 border-green-400 text-green-700 dark:text-green-300";
                        } else if (isChosen) {
                          cls += "bg-red-50 dark:bg-red-900/20 border-red-400 text-red-700 dark:text-red-300";
                        } else {
                          cls += "border-border text-muted-foreground opacity-60";
                        }
                        return (
                          <div key={oi} className={cls} onClick={() => handleQuizAnswer(qi, opt)}>
                            <div className="flex items-center gap-2">
                              {answered && isCorrect && <CheckCircle className="w-3.5 h-3.5 text-green-500 shrink-0" />}
                              {answered && isChosen && !isCorrect && <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                              {opt}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {showExp && (
                      <>
                        <Separator />
                        <div className="bg-muted/50 rounded-lg p-3">
                          <p className="text-xs font-semibold text-muted-foreground mb-1">Explanation</p>
                          <p className="text-sm text-foreground leading-relaxed">{q.explanation}</p>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* ── Chat Tab ──────────────────────────────────────────────────────── */}
        <TabsContent value="chat">
          <Card className="flex flex-col h-[560px]">
            <CardHeader className="pb-2 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-teal-500" />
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
                <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-12">
                  <MessageCircle className="w-10 h-10 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">
                    Ask me anything about your notes.<br />
                    {notesSource ? "Your notes are loaded as context." : "Add content in the Input tab for context-aware answers."}
                  </p>
                  <div className="flex flex-wrap gap-2 justify-center mt-2">
                    {["Summarize the key concepts", "What are the most important points?", "Create a mnemonic for this"].map((s) => (
                      <button
                        key={s}
                        className="text-xs border rounded-full px-3 py-1 hover:bg-muted transition-colors text-muted-foreground"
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
                    <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        msg.role === "user"
                          ? "bg-teal-600 text-white rounded-br-sm"
                          : "bg-muted text-foreground rounded-bl-sm"
                      }`}>
                        {msg.role === "assistant" ? <SimpleMarkdown text={msg.content} /> : msg.content}
                      </div>
                    </div>
                  ))}
                  {chatMut.isPending && (
                    <div className="flex justify-start">
                      <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-2.5">
                        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}
            </ScrollArea>
            <div className="p-3 border-t flex gap-2">
              <Textarea
                placeholder="Ask your tutor anything…"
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
                className="bg-teal-600 hover:bg-teal-700 text-white shrink-0 self-end"
              >
                {chatMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Save to Deck Dialog ──────────────────────────────────────────────── */}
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
                <Plus className="w-3.5 h-3.5 mr-1.5" /> New Deck
              </Button>
              <Button
                size="sm"
                variant={saveDeckMode === "existing" ? "default" : "outline"}
                onClick={() => setSaveDeckMode("existing")}
                className="flex-1"
                disabled={!customDecks || customDecks.length === 0}
              >
                <BookOpen className="w-3.5 h-3.5 mr-1.5" /> Existing Deck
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
            <Button variant="outline" onClick={() => setSaveDeckOpen(false)}>Cancel</Button>
            <Button
              className="bg-teal-600 hover:bg-teal-700 text-white"
              onClick={confirmSaveToDeck}
              disabled={saveFlashcardsMut.isPending}
            >
              {saveFlashcardsMut.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…</>
              ) : (
                <><Save className="w-4 h-4 mr-2" /> Save Cards</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Save to Question Bank Dialog ─────────────────────────────────────── */}
      <Dialog open={saveQBOpen} onOpenChange={setSaveQBOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-teal-500" />
              Submit {quizQuestions.length} Questions to Question Bank
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Questions will be submitted for admin review before being added to the official question pool.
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
            <Button variant="outline" onClick={() => setSaveQBOpen(false)}>Cancel</Button>
            <Button
              className="bg-teal-600 hover:bg-teal-700 text-white"
              onClick={confirmSaveToQB}
              disabled={saveQuizMut.isPending || !selectedTopicId}
            >
              {saveQuizMut.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting…</>
              ) : (
                <><Save className="w-4 h-4 mr-2" /> Submit Questions</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </AppLayout>
  );
}

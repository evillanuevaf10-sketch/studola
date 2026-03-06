import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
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

// ─── Markdown renderer (simple, no dep) ──────────────────────────────────────
function SimpleMarkdown({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="prose prose-sm max-w-none dark:prose-invert space-y-1 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (line.startsWith("## "))
          return <h2 key={i} className="text-base font-bold mt-3 mb-1 text-foreground">{line.slice(3)}</h2>;
        if (line.startsWith("### "))
          return <h3 key={i} className="text-sm font-semibold mt-2 mb-0.5 text-foreground">{line.slice(4)}</h3>;
        if (line.startsWith("- ") || line.startsWith("* "))
          return <li key={i} className="ml-4 list-disc text-muted-foreground">{line.slice(2)}</li>;
        if (line.trim() === "") return <div key={i} className="h-1" />;
        // Bold
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="text-muted-foreground">
            {parts.map((p, j) =>
              p.startsWith("**") && p.endsWith("**")
                ? <strong key={j} className="text-foreground font-semibold">{p.slice(2, -2)}</strong>
                : p
            )}
          </p>
        );
      })}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AIStudyHubPage() {
  const [rawText, setRawText] = useState("");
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

  const notesSource = notes || rawText;
  const canGenerate = rawText.trim().length > 20;
  const canGenerateFromNotes = notesSource.trim().length > 20;

  function handleGenerateNotes() {
    if (!canGenerate) return toast.error("Please paste at least 20 characters of text first.");
    generateNotesMut.mutate({ rawText });
  }

  function handleGenerateFlashcards() {
    if (!canGenerateFromNotes) return toast.error("Generate notes first or paste text.");
    generateFlashcardsMut.mutate({ notesText: notesSource });
  }

  function handleGenerateQuiz() {
    if (!canGenerateFromNotes) return toast.error("Generate notes first or paste text.");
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
    if (quizAnswers[qi]) return; // already answered
    setQuizAnswers((prev) => ({ ...prev, [qi]: option }));
    setShowExplanations((prev) => new Set(Array.from(prev).concat(qi)));
  }

  const isLoading =
    generateNotesMut.isPending ||
    generateFlashcardsMut.isPending ||
    generateQuizMut.isPending;

  return (
    <div className="container py-6 max-w-5xl">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
            <Zap className="w-5 h-5 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">AI Study Hub</h1>
            <p className="text-sm text-muted-foreground">
              Powered by Claude Sonnet · Paste your notes and generate study materials instantly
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
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Upload className="w-4 h-4 text-violet-500" />
                Paste Your Lecture Notes or Textbook Excerpt
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Paste your lecture notes, textbook excerpt, or any MCAT study material here... (minimum 20 characters)"
                className="min-h-[280px] font-mono text-sm resize-y"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{rawText.length.toLocaleString()} / 50,000 characters</span>
                <div className="flex gap-2 flex-wrap justify-end">
                  <Button
                    onClick={handleGenerateNotes}
                    disabled={!canGenerate || isLoading}
                    className="bg-violet-600 hover:bg-violet-700 text-white"
                  >
                    {generateNotesMut.isPending ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating Notes…</>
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
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating…</>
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
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating…</>
                    ) : (
                      <><Zap className="w-4 h-4 mr-2" /> Quiz</>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Notes Tab ─────────────────────────────────────────────────────── */}
        <TabsContent value="notes">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4 text-violet-500" />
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
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{flashcards.length} flashcards · Click a card to flip it</p>
              <Button size="sm" variant="outline" onClick={() => setFlippedCards(new Set())}>
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Reset All
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {flashcards.map((card, i) => {
                const flipped = flippedCards.has(i);
                return (
                  <div
                    key={i}
                    onClick={() => toggleCard(i)}
                    className="cursor-pointer select-none"
                  >
                    <Card className={`min-h-[120px] transition-all duration-200 hover:shadow-md border-2 ${flipped ? "border-violet-400 bg-violet-50 dark:bg-violet-900/20" : "border-border"}`}>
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
            <p className="text-sm text-muted-foreground">
              {Object.keys(quizAnswers).length} / {quizQuestions.length} answered ·{" "}
              {Object.entries(quizAnswers).filter(([qi, ans]) => quizQuestions[+qi]?.correct_answer === ans[0]).length} correct
            </p>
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
                <MessageCircle className="w-4 h-4 text-violet-500" />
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
                    {notesSource ? "Your notes are loaded as context." : "Paste notes in the Input tab for context-aware answers."}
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
                          ? "bg-violet-600 text-white rounded-br-sm"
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
                className="bg-violet-600 hover:bg-violet-700 text-white shrink-0 self-end"
              >
                {chatMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

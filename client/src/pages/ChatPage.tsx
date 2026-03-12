import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useState, useRef, useEffect } from "react";
import { Send, Bot, User, Loader2, MessageSquare, Brain, Zap, AlertTriangle, Sparkles, Pill, Droplets, FlaskConical, BookOpen, Activity, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Streamdown } from "streamdown";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const QUICK_PROMPTS = [
  { label: "Explain ACE inhibitors", Icon: Pill },
  { label: "Type 1 vs Type 2 diabetes", Icon: Droplets },
  { label: "Coagulation cascade", Icon: FlaskConical },
  { label: "High-yield MCAT Biology topics", Icon: BookOpen },
  { label: "Explain the action potential", Icon: Activity },
  { label: "Krebs cycle simplified", Icon: RefreshCw },
];

export default function ChatPage() {
  const { data: history, isLoading } = trpc.chat.history.useQuery();
  const { data: weakTopics } = trpc.gamification.weakTopics.useQuery();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const sendMessage = trpc.chat.send.useMutation();
  const utils = trpc.useUtils();

  const [input, setInput] = useState("");
  const [localMessages, setLocalMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [xpGained, setXpGained] = useState(0);
  const [showXpBurst, setShowXpBurst] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const allMessages = history
    ? [...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })), ...localMessages.slice(history.length)]
    : localMessages;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [allMessages, isThinking]);

  const handleSend = async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || isThinking) return;
    setInput("");
    setIsThinking(true);
    setLocalMessages((prev) => [...prev, { role: "user", content: msg }]);
    try {
      const res = await sendMessage.mutateAsync({ message: msg });
      setLocalMessages((prev) => [...prev, { role: "assistant", content: res.message }]);
      utils.chat.history.invalidate();
      // Show XP burst
      setXpGained((prev) => prev + 5);
      setShowXpBurst(true);
      setTimeout(() => setShowXpBurst(false), 2000);
      utils.gamification.stats.invalidate();
    } catch {
      setLocalMessages((prev) => [...prev, { role: "assistant", content: "Sorry, I encountered an error. Please try again." }]);
    } finally {
      setIsThinking(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  usePageTitle("AI Assistant");
  return (
    <AppLayout>
      <div className="flex flex-col h-[calc(100vh-3.5rem)]">
        {/* Header */}
        <div className="border-b border-border px-4 py-3 flex items-center justify-between bg-card">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <Brain className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold tracking-tight text-foreground truncate">Studola AI Assistant</h1>
              <p className="text-sm text-muted-foreground truncate"><span className="hidden sm:inline">Personalized for your weak spots · </span>+5 XP per question</p>
            </div>
          </div>
          {/* XP counter */}
          <div className="flex items-center gap-2">
            <div className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all",
              showXpBurst ? "bg-amber-100 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 scale-110" : "bg-muted border border-border text-muted-foreground"
            )}>
              <Zap className="w-3 h-3" />
              {(stats?.xp ?? 0).toLocaleString()} XP
              {showXpBurst && <span className="text-amber-600 dark:text-amber-400 ml-1">+5!</span>}
            </div>
          </div>
        </div>

        {/* Weak Topics Banner */}
        {weakTopics && weakTopics.length > 0 && allMessages.length === 0 && (
          <div className="border-b border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 px-4 py-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-amber-800 dark:text-amber-300 mb-1">Your weak topics — I'll focus on these:</p>
                <div className="flex flex-wrap gap-1.5">
                  {weakTopics.slice(0, 4).map((t) => (
                    <button
                      key={t.topicId}
                      onClick={() => handleSend(`Explain ${t.topicName} in a high-yield way for exam prep. My average score is ${Math.round(t.avgScore)}%.`)}
                      className="text-xs bg-amber-100 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 px-2 py-1 rounded-full hover:bg-amber-200 transition-colors font-medium"
                    >
                      {t.topicName} ({Math.round(t.avgScore)}%)
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4 bg-muted/20">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : allMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-6">
              <div className="w-16 h-16 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center">
                <MessageSquare className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold tracking-tight text-foreground mb-2">Your AI Assistant is ready</h2>
                <p className="text-muted-foreground text-base max-w-sm">
                  Get clear, high-yield explanations for any medical concept. Optimized for MCAT, USMLE Step 1, Step 2, and shelf exams.
                  <br /><span className="text-amber-600 dark:text-amber-400 font-semibold">Earn +5 XP per question!</span>
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-lg">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q.label}
                    onClick={() => handleSend(q.label)}
                    className="studola-card text-left rounded-xl border border-border bg-card p-5 text-base text-muted-foreground hover:text-foreground hover:border-primary/30 hover:bg-primary/5 transition-all shadow-sm"
                  >
                    <q.Icon className="w-4 h-4 mr-1.5 text-primary inline" />{q.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {allMessages.map((msg, i) => (
                <div key={i} className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}>
                  {msg.role === "assistant" && (
                    <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 mt-1">
                      <Brain className="w-4 h-4 text-primary" />
                    </div>
                  )}
                  <div className={cn(
                    "max-w-[85%] rounded-xl studola-card px-4 py-3 text-sm",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-tr-sm"
                      : "bg-card border border-border text-foreground rounded-tl-sm shadow-sm"
                  )}>
                    {msg.role === "assistant" ? (
                      <Streamdown className="prose prose-sm max-w-none">{msg.content}</Streamdown>
                    ) : (
                      <p>{msg.content}</p>
                    )}
                  </div>
                  {msg.role === "user" && (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0 mt-1">
                      <User className="w-4 h-4 text-muted-foreground" />
                    </div>
                  )}
                </div>
              ))}
              {isThinking && (
                <div className="flex gap-3 justify-start">
                  <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                    <Brain className="w-4 h-4 text-primary" />
                  </div>
                  <div className="studola-card bg-card border border-border rounded-xl rounded-tl-sm px-4 py-3 shadow-sm">
                    <div className="flex gap-1 items-center h-5">
                      <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Quick Prompts (when there are messages) */}
        {allMessages.length > 0 && !isThinking && (
          <div className="border-t border-border px-4 py-2 bg-card flex gap-2 overflow-x-auto scrollbar-none">
            {QUICK_PROMPTS.slice(0, 4).map((q) => (
              <button
                key={q.label}
                onClick={() => handleSend(q.label)}
                className="flex-shrink-0 text-sm bg-muted hover:bg-primary/10 hover:text-primary border border-border hover:border-primary/30 text-muted-foreground px-3 py-1.5 rounded-full transition-colors"
              >
                <q.Icon className="w-3 h-3 mr-1 inline" />{q.label}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="border-t border-border p-6 bg-card">
          <div className="flex gap-3 items-end max-w-3xl mx-auto">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about any medical concept..."
              rows={1}
              className="studola-card flex-1 resize-none rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all min-h-[44px] max-h-32"
              style={{ height: "auto" }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "auto";
                target.style.height = `${Math.min(target.scrollHeight, 128)}px`;
              }}
            />
            <Button
              size="icon"
              className="h-11 w-11 flex-shrink-0"
              onClick={() => handleSend()}
              disabled={!input.trim() || isThinking}
            >
              {isThinking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
          <p className="text-center text-sm text-muted-foreground mt-2">
            <Sparkles className="w-3 h-3 inline mr-1 text-amber-500" />
            Earn +5 XP per question · Press Enter to send · Shift+Enter for new line
          </p>
        </div>
      </div>
    </AppLayout>
  );
}

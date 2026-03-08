import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Plus, Pencil, Trash2, BookOpen, ArrowLeft, Upload, X, RotateCcw, Check, Brain, Clock, Zap, Star, Share2, Download, Globe, Lock, Users, Copy, CalendarDays, CheckCircle2, ChevronRight, ChevronLeft, FileUp, AlertCircle, Loader2, Package } from "lucide-react";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useLocation } from "wouter";
import { LearnMode, FlashcardMode, QuizMode } from "@/components/DeckStudyModes";
import { DeckStats } from "@/components/DeckStats";

// ─── Types ────────────────────────────────────────────────────────────────────
type DeckCard = {
  id: number;
  front: string;
  back: string;
  frontImageUrl?: string | null;
  backImageUrl?: string | null;
  cardType?: "basic" | "cloze" | null;
};

type SRSDueCard = {
  id: number;
  customDeckCardId: number | null;
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewAt: Date;
  lastReviewedAt: Date | null;
  front: string;
  back: string;
  frontImageUrl?: string | null;
  backImageUrl?: string | null;
  deckId: number;
};

type Deck = {
  id: number;
  title: string;
  description?: string | null;
  cardCount: number;
  updatedAt: Date;
};

// SM-2 quality labels
const QUALITY_BUTTONS = [
  { quality: 0, label: "Again", sublabel: "< 1 min", color: "border-red-400 text-red-700 bg-red-50 hover:bg-red-100", key: "1" },
  { quality: 2, label: "Hard", sublabel: "~1 day", color: "border-orange-400 text-orange-700 bg-orange-50 hover:bg-orange-100", key: "2" },
  { quality: 4, label: "Good", sublabel: "~3 days", color: "border-teal-400 text-teal-700 bg-teal-50 hover:bg-teal-100", key: "3" },
  { quality: 5, label: "Easy", sublabel: "~7 days", color: "border-blue-400 text-blue-700 bg-blue-50 hover:bg-blue-100", key: "4" },
] as const;

// ─── SRS Study Mode ───────────────────────────────────────────────────────────
function SRSStudyMode({ deckId, deckTitle, onClose, onSwitchToBrowse }: { deckId: number; deckTitle: string; onClose: () => void; onSwitchToBrowse?: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const [sessionStats, setSessionStats] = useState({ reviewed: 0, correct: 0, xpGained: 0 });
  const [done, setDone] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const utils = trpc.useUtils();

  const { data: dueCards, isLoading } = trpc.customDecks.getDueCards.useQuery({ deckId, limit: 50 });
  const reviewCard = trpc.customDecks.reviewCard.useMutation({
    onSuccess: (result) => {
      setSessionStats((s) => ({
        reviewed: s.reviewed + 1,
        correct: s.correct + (result.xpGain >= 10 ? 1 : 0),
        xpGained: s.xpGained + result.xpGain,
      }));
      utils.customDecks.getDueCount.invalidate();
      utils.customDecks.getDueCards.invalidate({ deckId });
      utils.gamification.stats.invalidate();
    },
  });

    const handleRate = useCallback((quality: number) => {
    if (!dueCards) return;
    const card = dueCards[currentCardIndex];
    if (!card || card.customDeckCardId === null) return;
    reviewCard.mutate({ customDeckCardId: card.customDeckCardId, quality });
    setFlipped(false);
    setTimeout(() => {
      if (currentCardIndex + 1 >= dueCards.length) {
        setDone(true);
      } else {
        setCurrentCardIndex((i) => i + 1);
      }
    }, 150);
  }, [dueCards, currentCardIndex, reviewCard]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space") { e.preventDefault(); setFlipped((f) => !f); }
      if (flipped) {
        const btn = QUALITY_BUTTONS.find((b) => b.key === e.key);
        if (btn) handleRate(btn.quality);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [flipped, currentCardIndex, dueCards, handleRate]);

  usePageTitle(`Study: ${deckTitle}`);

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex items-center justify-center">
        <div className="text-muted-foreground animate-pulse">Loading due cards...</div>
      </div>
    );
  }

  if (!dueCards || dueCards.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center gap-6 p-6">
        <div className="w-20 h-20 rounded-full bg-teal-100 flex items-center justify-center">
          <Check className="w-10 h-10 text-teal-600" />
        </div>
        <h2 className="text-2xl font-bold">All Caught Up!</h2>
        <p className="text-muted-foreground text-center max-w-sm">
          No cards are due for spaced repetition right now. You can review all cards anyway to keep things fresh.
        </p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose}>Back to Deck</Button>
          {onSwitchToBrowse && (
            <Button onClick={onSwitchToBrowse} className="btn-gradient">
              <BookOpen className="w-4 h-4 mr-2" />Study All Cards
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center gap-6 p-6">
        <div className="w-20 h-20 rounded-full bg-teal-100 flex items-center justify-center">
          <Star className="w-10 h-10 text-teal-600" />
        </div>
        <h2 className="text-2xl font-bold">Session Complete!</h2>
        <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center">
          <div className="bg-card border rounded-xl p-4">
            <p className="text-2xl font-bold text-teal-600">{sessionStats.reviewed}</p>
            <p className="text-xs text-muted-foreground mt-1">Cards reviewed</p>
          </div>
          <div className="bg-card border rounded-xl p-4">
            <p className="text-2xl font-bold text-blue-600">{sessionStats.correct}</p>
            <p className="text-xs text-muted-foreground mt-1">Correct</p>
          </div>
          <div className="bg-card border rounded-xl p-4">
            <p className="text-2xl font-bold text-yellow-600">+{sessionStats.xpGained}</p>
            <p className="text-xs text-muted-foreground mt-1">XP earned</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => { setCurrentCardIndex(0); setFlipped(false); setSessionStats({ reviewed: 0, correct: 0, xpGained: 0 }); setDone(false); }}>
            <RotateCcw className="w-4 h-4 mr-2" />Study Again
          </Button>
          <Button onClick={onClose}>Back to Deck</Button>
        </div>
      </div>
    );
  }

  const card = dueCards[currentCardIndex];
  const progress = ((currentCardIndex) / dueCards.length) * 100;

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="w-4 h-4 mr-1" />Exit</Button>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-muted-foreground">{currentCardIndex + 1} / {dueCards.length}</span>
          <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50">
            <Zap className="w-3 h-3 mr-1" />+{sessionStats.xpGained} XP
          </Badge>
        </div>
        <Badge variant="secondary" className="text-xs">
          <Brain className="w-3 h-3 mr-1" />SRS
        </Badge>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-muted">
        <div className="h-full bg-teal-500 transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>

      {/* Card */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
        <div
          className={cn(
            "w-full max-w-lg min-h-[240px] rounded-xl border-2 bg-card shadow-lg flex flex-col items-center justify-center p-8 cursor-pointer select-none transition-all",
            flipped ? "border-teal-400" : "border-border hover:border-teal-300"
          )}
          onClick={() => setFlipped(!flipped)}
        >
          {!flipped ? (
            <>
              <span className="text-xs font-semibold text-teal-600 mb-4 uppercase tracking-wide">Question</span>
              {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-lg font-semibold text-center">{card.front}</p>
              <p className="text-xs text-muted-foreground mt-6">Space or tap to reveal</p>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-teal-600 mb-4 uppercase tracking-wide">Answer</span>
              {card.backImageUrl && <img src={card.backImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-base text-center">{card.back}</p>
            </>
          )}
        </div>

        {/* SRS Rating Buttons */}
        {flipped && (
          <div className="w-full max-w-lg space-y-2">
            <p className="text-xs text-center text-muted-foreground mb-3">How well did you know this? (keys 1–4)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUALITY_BUTTONS.map((btn) => (
                <button
                  key={btn.quality}
                  onClick={() => handleRate(btn.quality)}
                  disabled={reviewCard.isPending}
                  className={cn(
                    "flex flex-col items-center py-3 px-2 rounded-xl border-2 font-bold transition-all active:scale-95 disabled:opacity-50",
                    btn.color
                  )}
                >
                  <span className="text-sm font-bold">{btn.label}</span>
                  <span className="text-xs opacity-70 mt-0.5">{btn.sublabel}</span>
                  <span className="text-xs opacity-50 mt-1">[{btn.key}]</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Card interval info */}
        {card.repetitions > 0 && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>Last interval: {card.interval} day{card.interval !== 1 ? "s" : ""} · Ease: {card.easeFactor.toFixed(1)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Browse Study Mode (all cards, no SRS) ────────────────────────────────────
function BrowseStudyMode({ cards, onClose }: { cards: DeckCard[]; onClose: () => void }) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Set<number>>(new Set());
  const [done, setDone] = useState(false);

  const card = cards[idx];

  const handleAnswer = useCallback((correct: boolean) => {
    if (correct) setKnown((s) => { const n = new Set(s); n.add(cards[idx]?.id); return n; });
    setFlipped(false);
    setTimeout(() => {
      if (idx + 1 >= cards.length) setDone(true);
      else setIdx((i) => i + 1);
    }, 150);
  }, [idx, cards]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space") { e.preventDefault(); setFlipped((f) => !f); }
      if (flipped) {
        if (e.key === "1") handleAnswer(false);
        if (e.key === "2") handleAnswer(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [flipped, idx, handleAnswer]);

  if (done) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center gap-6 p-6">
        <div className="w-20 h-20 rounded-full bg-teal-100 flex items-center justify-center">
          <Star className="w-10 h-10 text-teal-600" />
        </div>
        <h2 className="text-2xl font-bold">Deck Complete!</h2>
        <p className="text-muted-foreground">{known.size} / {cards.length} marked as known</p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => { setIdx(0); setFlipped(false); setKnown(new Set()); setDone(false); }}>
            <RotateCcw className="w-4 h-4 mr-2" />Restart
          </Button>
          <Button onClick={onClose}>Back to Deck</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="w-4 h-4 mr-1" />Exit</Button>
        <span className="text-sm font-medium text-muted-foreground">{idx + 1} / {cards.length}</span>
        <Badge variant="secondary" className="text-xs">Browse</Badge>
      </div>
      <div className="h-1 bg-muted">
        <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${(idx / cards.length) * 100}%` }} />
      </div>
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
        <div
          className={cn(
            "w-full max-w-lg min-h-[240px] rounded-xl border-2 bg-card shadow-lg flex flex-col items-center justify-center p-8 cursor-pointer select-none transition-all",
            flipped ? "border-blue-400" : "border-border hover:border-blue-300"
          )}
          onClick={() => setFlipped(!flipped)}
        >
          {!flipped ? (
            <>
              <span className="text-xs font-semibold text-blue-600 mb-4 uppercase tracking-wide">Question</span>
              {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-lg font-semibold text-center">{card.front}</p>
              <p className="text-xs text-muted-foreground mt-6">Space or tap to reveal</p>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-blue-600 mb-4 uppercase tracking-wide">Answer</span>
              {card.backImageUrl && <img src={card.backImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-base text-center">{card.back}</p>
            </>
          )}
        </div>
        {flipped && (
          <div className="flex gap-3 w-full max-w-lg">
            <Button variant="outline" className="flex-1 border-red-300 text-red-700 hover:bg-red-50" onClick={() => handleAnswer(false)}>
              <X className="w-4 h-4 mr-2" />Still Learning [1]
            </Button>
            <Button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white" onClick={() => handleAnswer(true)}>
              <Check className="w-4 h-4 mr-2" />Got It [2]
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Share Modal ──────────────────────────────────────────────────────────────
function ShareModal({ deckId, deckTitle, onClose }: { deckId: number; deckTitle: string; onClose: () => void }) {
  const [isPublic, setIsPublic] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const shareDeck = trpc.customDecks.share.useMutation({
    onSuccess: (result) => {
      setShareToken(result.shareToken);
    },
    onError: () => toast.error("Failed to generate share link"),
  });

  const shareUrl = shareToken ? `${window.location.origin}/deck/${shareToken}` : null;

  const handleShare = () => {
    shareDeck.mutate({ deckId, isPublic });
  };

  const handleCopy = () => {
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard!");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-background rounded-xl border shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">Share "{deckTitle}"</h3>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="w-4 h-4" /></Button>
        </div>

        {!shareToken ? (
          <>
            <p className="text-sm text-muted-foreground mb-4">
              Generate a shareable link so others can import your deck into their own library.
            </p>

            {/* Visibility toggle */}
            <div className="border rounded-xl p-4 mb-4 space-y-3">
              <p className="text-sm font-semibold">Visibility</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setIsPublic(false)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-sm",
                    !isPublic ? "border-teal-500 bg-teal-50 text-teal-700" : "border-border text-muted-foreground hover:border-muted-foreground"
                  )}
                >
                  <Lock className="w-4 h-4" />
                  <span className="font-medium">Private</span>
                  <span className="text-xs opacity-70">Link only</span>
                </button>
                <button
                  onClick={() => setIsPublic(true)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-sm",
                    isPublic ? "border-blue-500 bg-blue-50 text-blue-700" : "border-border text-muted-foreground hover:border-muted-foreground"
                  )}
                >
                  <Globe className="w-4 h-4" />
                  <span className="font-medium">Public</span>
                  <span className="text-xs opacity-70">Community decks</span>
                </button>
              </div>
              {isPublic && (
                <p className="text-xs text-blue-600 bg-blue-50 rounded-lg p-2">
                  Public decks appear in the Community Decks tab for others to discover and import.
                </p>
              )}
            </div>

            <Button onClick={handleShare} disabled={shareDeck.isPending} className="w-full btn-gradient">
              <Share2 className="w-4 h-4 mr-2" />
              {shareDeck.isPending ? "Generating..." : "Generate Share Link"}
            </Button>
          </>
        ) : (
          <>
            <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <Check className="w-4 h-4 text-teal-600" />
                <p className="text-sm font-semibold text-teal-800">Share link ready!</p>
              </div>
              <p className="text-xs text-teal-600 mb-3">
                {isPublic ? "This deck is now public and visible in Community Decks." : "Only people with this link can import your deck."}
              </p>
              <div className="flex gap-2">
                <Input value={shareUrl!} readOnly className="text-xs font-mono bg-card" />
                <Button size="sm" onClick={handleCopy} variant="outline">
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <Button variant="outline" onClick={onClose} className="w-full">Done</Button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Card Editor ──────────────────────────────────────────────────────────────
// ─── Cloze helpers ───────────────────────────────────────────────────────────
function parseClozeText(text: string): { segments: Array<{ text: string; isCloze: boolean }>; clozeCount: number } {
  const parts = text.split(/(\{\{[^}]+\}\})/g);
  const segments = parts.map((p) => {
    if (/^\{\{[^}]+\}\}$/.test(p)) return { text: p.slice(2, -2), isCloze: true };
    return { text: p, isCloze: false };
  });
  return { segments, clozeCount: segments.filter((s) => s.isCloze).length };
}

function ClozePreview({ text, revealed }: { text: string; revealed: boolean }) {
  const { segments } = parseClozeText(text);
  return (
    <span>
      {segments.map((seg, i) =>
        seg.isCloze ? (
          <span key={i} className={revealed
            ? "bg-teal-100 text-teal-800 px-1 rounded font-semibold"
            : "bg-slate-200 text-transparent rounded px-3 select-none"
          }>{seg.text}</span>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </span>
  );
}

function CardEditor({ deckId, card, onSave, onCancel }: { deckId: number; card?: DeckCard; onSave: () => void; onCancel: () => void }) {
  const [cardType, setCardType] = useState<"basic" | "cloze">(card?.cardType === "cloze" ? "cloze" : "basic");
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [frontImageUrl, setFrontImageUrl] = useState(card?.frontImageUrl ?? "");
  const [backImageUrl, setBackImageUrl] = useState(card?.backImageUrl ?? "");
  const [uploading, setUploading] = useState<"front" | "back" | null>(null);
  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);
  const frontTextareaRef = useRef<HTMLTextAreaElement>(null);
  const utils = trpc.useUtils();

  const addCard = trpc.customDecks.addCard.useMutation({
    onSuccess: () => { utils.customDecks.get.invalidate({ deckId }); utils.customDecks.list.invalidate(); onSave(); },
    onError: () => toast.error("Failed to add card"),
  });
  const updateCard = trpc.customDecks.updateCard.useMutation({
    onSuccess: () => { utils.customDecks.get.invalidate({ deckId }); onSave(); },
    onError: () => toast.error("Failed to update card"),
  });
  const uploadImage = trpc.customDecks.uploadImage.useMutation();

  const handleImageUpload = useCallback(async (file: File, side: "front" | "back") => {
    setUploading(side);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = (e.target?.result as string).split(",")[1];
        const result = await uploadImage.mutateAsync({ base64, mimeType: file.type, side });
        if (side === "front") setFrontImageUrl(result.url);
        else setBackImageUrl(result.url);
        setUploading(null);
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error("Failed to upload image");
      setUploading(null);
    }
  }, [deckId]);

  const handleWrapCloze = () => {
    const ta = frontTextareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (start === end) { toast.error("Select text to wrap as cloze"); return; }
    const selected = front.slice(start, end);
    const newFront = front.slice(0, start) + `{{${selected}}}` + front.slice(end);
    setFront(newFront);
    setCardType("cloze");
  };

  const handleSave = () => {
    if (cardType === "cloze") {
      if (!front.trim()) { toast.error("Cloze text is required"); return; }
      const { clozeCount } = parseClozeText(front);
      if (clozeCount === 0) { toast.error("Add at least one {{cloze}} blank"); return; }
      // For cloze cards, back = full text (revealed answer)
      const saveBack = back.trim() || front;
      if (card) {
        updateCard.mutate({ cardId: card.id, front, back: saveBack, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined, cardType: "cloze" });
      } else {
        addCard.mutate({ deckId, front, back: saveBack, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined, cardType: "cloze" });
      }
      return;
    }
    if (!front.trim() || !back.trim()) { toast.error("Both front and back are required"); return; }
    if (card) {
      updateCard.mutate({ cardId: card.id, front, back, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined, cardType: "basic" });
    } else {
      addCard.mutate({ deckId, front, back, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined, cardType: "basic" });
    }
  };

  return (
    <div className="border rounded-xl p-4 bg-card space-y-3">
      {/* Card type toggle */}
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Card Type</span>
        <div className="flex rounded-lg border overflow-hidden">
          <button onClick={() => setCardType("basic")} className={`px-3 py-1 text-xs font-semibold transition-colors ${cardType === "basic" ? "bg-teal-600 text-white" : "bg-background text-muted-foreground hover:bg-muted"}`}>Basic</button>
          <button onClick={() => setCardType("cloze")} className={`px-3 py-1 text-xs font-semibold transition-colors ${cardType === "cloze" ? "bg-violet-600 text-white" : "bg-background text-muted-foreground hover:bg-muted"}`}>Cloze</button>
        </div>
        {cardType === "cloze" && (
          <button onClick={handleWrapCloze} className="text-xs px-2 py-1 rounded border border-violet-300 text-violet-700 hover:bg-violet-50 font-mono">
            {"{{wrap}}"}  
          </button>
        )}
        {cardType === "cloze" && <span className="text-xs text-muted-foreground">Select text then click wrap, or type {"{{blank}}"}  manually</span>}
      </div>
      <div className={cardType === "cloze" ? "space-y-2" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{cardType === "cloze" ? "Cloze Text (use {{blank}} for hidden words)" : "Front"}</label>
          <Textarea ref={frontTextareaRef} value={front} onChange={(e) => setFront(e.target.value)} placeholder={cardType === "cloze" ? "The {{mitochondria}} is the powerhouse of the {{cell}}" : "Question or term..."} rows={3} />
          <div className="flex items-center gap-2">
            {frontImageUrl ? (
              <div className="relative">
                <img src={frontImageUrl} alt="" className="h-16 rounded-lg object-cover border" />
                <button onClick={() => setFrontImageUrl("")} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs"><X className="w-2.5 h-2.5" /></button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => frontInputRef.current?.click()} disabled={uploading === "front"}>
                <Upload className="w-3.5 h-3.5 mr-1" />{uploading === "front" ? "Uploading..." : "Add Image"}
              </Button>
            )}
            <input ref={frontInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], "front")} />
          </div>
        </div>
        {cardType !== "cloze" && (
          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Back</label>
            <Textarea value={back} onChange={(e) => setBack(e.target.value)} placeholder="Answer or definition..." rows={3} />
            <div className="flex items-center gap-2">
              {backImageUrl ? (
                <div className="relative">
                  <img src={backImageUrl} alt="" className="h-16 rounded-lg object-cover border" />
                  <button onClick={() => setBackImageUrl("")} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs"><X className="w-2.5 h-2.5" /></button>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => backInputRef.current?.click()} disabled={uploading === "back"}>
                  <Upload className="w-3.5 h-3.5 mr-1" />{uploading === "back" ? "Uploading..." : "Add Image"}
                </Button>
              )}
              <input ref={backInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], "back")} />
            </div>
          </div>
        )}
        {cardType === "cloze" && front && parseClozeText(front).clozeCount > 0 && (
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Preview</label>
            <div className="p-3 rounded-lg bg-muted text-sm leading-relaxed">
              <ClozePreview text={front} revealed={false} />
            </div>
          </div>
        )}
      </div>
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" onClick={handleSave} disabled={addCard.isPending || updateCard.isPending}>
          {card ? "Save Changes" : "Add Card"}
        </Button>
      </div>
    </div>
  );
}

// ─── Deck Detail View ─────────────────────────────────────────────────────────
function DeckDetail({ deckId, onBack }: { deckId: number; onBack: () => void }) {
  const { data: deck, isLoading } = trpc.customDecks.get.useQuery({ deckId });
  const [, navigate] = useLocation();
  const [addingCard, setAddingCard] = useState(false);
  const [editingCardId, setEditingCardId] = useState<number | null>(null);
  const initialMode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const m = params.get("mode");
    if (m === "learn" || m === "flashcards" || m === "quiz") return m;
    return null;
  }, []);
  const initialTab = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tab");
    if (t === "study" || t === "cards" || t === "stats") return t;
    return "study" as const;
  }, []);
  const [studyMode, setStudyMode] = useState<"learn" | "flashcards" | "quiz" | null>(initialMode);
  const [showShareModal, setShowShareModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"study" | "cards" | "stats">(initialTab);
  const utils = trpc.useUtils();
  const deleteCard = trpc.customDecks.deleteCard.useMutation({
    onSuccess: () => utils.customDecks.get.invalidate({ deckId }),
    onError: () => toast.error("Failed to delete card"),
  });
  if (isLoading) return (
    <AppLayout>
      <div className="container py-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-muted-foreground animate-pulse">Loading deck...</div>
      </div>
    </AppLayout>
  );
  if (!deck) return null;
  // Study modes
  if (studyMode === "learn") {
    return (
      <AppLayout>
        <div className="container py-6 max-w-3xl">
          <LearnMode cards={deck.cards} deckId={deckId} onClose={() => setStudyMode(null)} />
        </div>
      </AppLayout>
    );
  }
  if (studyMode === "flashcards") {
    return (
      <AppLayout>
        <div className="container py-6 max-w-3xl">
          <FlashcardMode cards={deck.cards} deckId={deckId} onClose={() => setStudyMode(null)} />
        </div>
      </AppLayout>
    );
  }
  if (studyMode === "quiz") {
    return (
      <AppLayout>
        <div className="container py-6 max-w-3xl">
          <QuizMode cards={deck.cards} deckId={deckId} onClose={() => setStudyMode(null)} />
        </div>
      </AppLayout>
    );
  }
  return (
    <AppLayout>
      <div className="container py-6 max-w-3xl">
        {showShareModal && (
          <ShareModal deckId={deckId} deckTitle={deck.title} onClose={() => setShowShareModal(false)} />
        )}
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="w-4 h-4 mr-1" />My Decks</Button>
        </div>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">{(deck as any).examName || deck.title}</h1>
            {(deck as any).examName && (deck as any).examName !== deck.title && (
              <p className="text-sm text-muted-foreground mt-0.5">{deck.title}</p>
            )}
            {deck.description && <p className="text-muted-foreground mt-1">{deck.description}</p>}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge variant="secondary">{deck.cards.length} cards</Badge>
              {(deck as any).examDate && (() => {
                const daysLeft = Math.ceil((new Date((deck as any).examDate + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                return daysLeft <= 0
                  ? <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Exam Day!</Badge>
                  : <Badge className={daysLeft <= 7 ? "bg-orange-500/20 text-orange-400 border-orange-500/30" : "bg-teal-500/20 text-teal-400 border-teal-500/30"}><CalendarDays className="w-3 h-3 mr-1" />{daysLeft}d to exam</Badge>;
              })()}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowShareModal(true)}>
            <Share2 className="w-4 h-4 mr-1.5" />Share
          </Button>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 mb-6 border-b">
          {(["study", "cards", "stats"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
                activeTab === tab
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Study tab: three mode cards */}
        {activeTab === "study" && (
          <div className="space-y-4">
            {deck.cards.length === 0 ? (
              <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
                <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm font-medium">No cards yet</p>
                <p className="text-xs mt-1">Add cards below to start studying</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setActiveTab("cards")}>Add Cards</Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                {/* Learn — full-page adaptive session */}
                <button
                  onClick={() => navigate(`/decks/${deckId}/learn`)}
                  className="rounded-2xl border bg-card p-5 text-left hover:border-teal-400 hover:shadow-md transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center mb-3 group-hover:bg-teal-200 transition-colors">
                    <Brain className="w-5 h-5 text-teal-600" />
                  </div>
                  <p className="font-semibold">Learn</p>
                  <p className="text-xs text-muted-foreground mt-1">Adaptive SM-2 session — cards recycle until you master every one</p>
                  <Badge variant="secondary" className="mt-3 text-xs">Recommended</Badge>
                </button>
                {/* Flashcards */}
                <button
                  onClick={() => setStudyMode("flashcards")}
                  className="rounded-2xl border bg-card p-5 text-left hover:border-blue-400 hover:shadow-md transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center mb-3 group-hover:bg-blue-200 transition-colors">
                    <BookOpen className="w-5 h-5 text-blue-600" />
                  </div>
                  <p className="font-semibold">Flashcards</p>
                  <p className="text-xs text-muted-foreground mt-1">Flip through all cards at your own pace</p>
                </button>
                {/* Quiz */}
                <button
                  onClick={() => setStudyMode("quiz")}
                  className="rounded-2xl border bg-card p-5 text-left hover:border-purple-400 hover:shadow-md transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center mb-3 group-hover:bg-purple-200 transition-colors">
                    <Zap className="w-5 h-5 text-purple-600" />
                  </div>
                  <p className="font-semibold">Quiz</p>
                  <p className="text-xs text-muted-foreground mt-1">Multiple choice questions — includes Exam Mode with timer</p>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Stats tab */}
        {activeTab === "stats" && (
          <DeckStats deckId={deckId} totalCards={deck.cards.length} examDate={(deck as any).examDate} examName={(deck as any).examName} />
        )}

        {/* Cards tab */}
        {activeTab === "cards" && (
          <>
            <div className="space-y-3 mb-4">
              {deck.cards.map((card, i) => (
                editingCardId === card.id ? (
                  <CardEditor key={card.id} deckId={deckId} card={card} onSave={() => setEditingCardId(null)} onCancel={() => setEditingCardId(null)} />
                ) : (
                  <div key={card.id} className="border rounded-xl p-4 bg-card flex gap-4 items-start">
                    <span className="text-xs text-muted-foreground font-mono mt-0.5 w-5 shrink-0">{i + 1}</span>
                    <div className="flex-1 grid grid-cols-2 gap-4 min-w-0">
                      <div>
                        {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="h-12 rounded-lg object-cover mb-1 border" />}
                        <div className="flex items-center gap-1.5">
                          {(card as any).cardType === "cloze" && <span className="text-xs px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 font-semibold shrink-0">Cloze</span>}
                          <p className="text-sm font-medium truncate">{card.front}</p>
                        </div>
                      </div>
                      <div>
                        {card.backImageUrl && <img src={card.backImageUrl} alt="" className="h-12 rounded-lg object-cover mb-1 border" />}
                        <p className="text-sm text-muted-foreground truncate">{(card as any).cardType === "cloze" ? "(cloze card)" : card.back}</p>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingCardId(card.id)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600" onClick={() => deleteCard.mutate({ cardId: card.id })}><Trash2 className="w-3.5 h-3.5" /></Button>
                    </div>
                  </div>
                )
              ))}
            </div>
            {addingCard ? (
              <CardEditor deckId={deckId} onSave={() => setAddingCard(false)} onCancel={() => setAddingCard(false)} />
            ) : (
              <Button variant="outline" className="w-full" onClick={() => setAddingCard(true)}>
                <Plus className="w-4 h-4 mr-2" />Add Card
              </Button>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

// // ─── Create Deck Form ───────────────────────────────────────────────────────
function CreateDeckForm({ onCancel, onCreate }: { onCancel: () => void; onCreate: (id: number) => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [title, setTitle] = useState("");

  const createDeck = trpc.customDecks.create.useMutation({
    onSuccess: async (data) => {
      if (examName || examDate) {
        await updateExamMeta.mutateAsync({
          deckId: data.id,
          examName: examName || undefined,
          examDate: examDate || undefined,
        });
      }
      onCreate(data.id);
    },
    onError: () => toast.error("Failed to create deck"),
  });

  const updateExamMeta = trpc.customDecks.updateExamMeta.useMutation();

  function handleStep1Next() {
    if (!examName.trim()) { toast.error("Please enter your exam name"); return; }
    // Pre-fill deck title from exam name
    if (!title) setTitle(examName);
    setStep(2);
  }

  function handleCreate() {
    if (!title.trim()) { toast.error("Deck title is required"); return; }
    createDeck.mutate({ title });
  }

  // Step 1: Exam details
  if (step === 1) {
    return (
      <div className="border rounded-2xl p-6 bg-card mb-4">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center mx-auto mb-3">
            <CalendarDays className="w-6 h-6 text-teal-600" />
          </div>
          <h3 className="text-lg font-bold text-foreground">What's your next exam?</h3>
          <p className="text-sm text-muted-foreground mt-1">We'll build a study plan around your deadline.</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Exam or Class Name *</label>
            <Input
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="e.g. Biochemistry Final, MCAT, Step 1..."
              maxLength={128}
              className="mt-1"
              onKeyDown={(e) => e.key === "Enter" && handleStep1Next()}
              autoFocus
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Exam Date</label>
            <Input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="mt-1"
              min={new Date().toISOString().split("T")[0]}
            />
            {examDate && (
              <p className="text-xs text-teal-600 mt-1.5 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                We'll create a study plan for this date
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-2 justify-end mt-6">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button size="sm" onClick={handleStep1Next} className="bg-teal-600 hover:bg-teal-700 text-white">
            Next <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  // Step 2: Deck name
  return (
    <div className="border rounded-2xl p-6 bg-card mb-4">
      <button onClick={() => setStep(1)} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-4 transition-colors">
        <ChevronLeft className="w-3.5 h-3.5" /> Back
      </button>
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mx-auto mb-3">
          <BookOpen className="w-6 h-6 text-blue-600" />
        </div>
        <h3 className="text-lg font-bold text-foreground">Name your deck</h3>
        <p className="text-sm text-muted-foreground mt-1">This is how it'll appear in your library.</p>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Deck Title *</label>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Biochemistry Final"
          maxLength={128}
          className="mt-1"
          onKeyDown={(e) => e.key === "Enter" && handleCreate()}
          autoFocus
        />
      </div>

      <div className="flex gap-2 justify-end mt-6">
        <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" onClick={handleCreate} disabled={createDeck.isPending || updateExamMeta.isPending} className="bg-teal-600 hover:bg-teal-700 text-white">
          {createDeck.isPending ? "Creating..." : "Let's prepare"}
        </Button>
      </div>
    </div>
  );
}

// ─── Anki Import Modal ───────────────────────────────────────────────────────
type AnkiImportStep = "pick" | "preview" | "configure" | "importing" | "done";

function AnkiImportModal({ onClose, onImported }: { onClose: () => void; onImported: (deckId: number) => void }) {
  const [step, setStep] = useState<AnkiImportStep>("pick");
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [previewData, setPreviewData] = useState<{ decks: { name: string; cardCount: number }[]; totalCards: number; warnings: string[] } | null>(null);
  const [selectedDeckNames, setSelectedDeckNames] = useState<string[]>([]);
  const [deckName, setDeckName] = useState("");
  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [importResult, setImportResult] = useState<{ deckId: number; imported: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const utils = trpc.useUtils();

  const previewMutation = trpc.anki.preview.useMutation({
    onSuccess: (data) => {
      setPreviewData(data);
      // Pre-select all decks
      setSelectedDeckNames(data.decks.map((d) => d.name));
      // Pre-fill deck name from first deck name
      if (data.decks.length === 1) {
        setDeckName(data.decks[0].name);
      } else if (data.decks.length > 1) {
        setDeckName(fileName.replace(/\.apkg$/i, ""));
      }
      setStep("preview");
    },
    onError: (err) => toast.error(err.message || "Failed to read .apkg file"),
  });

  const importMutation = trpc.anki.importDeck.useMutation({
    onSuccess: (data) => {
      setImportResult({ deckId: data.deckId, imported: data.imported });
      utils.customDecks.list.invalidate();
      setStep("done");
    },
    onError: (err) => {
      toast.error(err.message || "Import failed");
      setStep("configure");
    },
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".apkg")) {
      toast.error("Please select an .apkg file (Anki deck export)");
      return;
    }
    if (file.size > 52_428_800) {
      toast.error("File must be under 50 MB");
      return;
    }
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      // result is data:application/octet-stream;base64,XXXX
      const base64 = result.split(",")[1];
      setFileBase64(base64);
      setStep("preview");
      previewMutation.mutate({ fileBase64: base64, fileName: file.name });
    };
    reader.readAsDataURL(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const fakeEvent = { target: { files: [file] } } as any;
    handleFileChange(fakeEvent);
  }

  function toggleDeck(name: string) {
    setSelectedDeckNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  }

  function handleImport() {
    if (!fileBase64) return;
    if (!deckName.trim()) { toast.error("Please enter a deck name"); return; }
    setStep("importing");
    importMutation.mutate({
      fileBase64,
      deckName: deckName.trim(),
      examName: examName.trim() || undefined,
      examDate: examDate || undefined,
      selectedDeckNames: selectedDeckNames.length > 0 ? selectedDeckNames : undefined,
    });
  }

  const selectedCardCount = previewData?.decks
    .filter((d) => selectedDeckNames.includes(d.name))
    .reduce((sum, d) => sum + d.cardCount, 0) ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}>
      <div className="relative w-full max-w-lg rounded-2xl overflow-hidden" style={{ background: 'oklch(0.118 0.022 264)', border: '1px solid oklch(0.255 0.028 264)', boxShadow: '0 24px 80px rgba(0,0,0,0.6)' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: '1px solid oklch(0.255 0.028 264)' }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'oklch(0.760 0.145 181 / 0.15)' }}>
              <Package className="w-4 h-4 text-teal-400" />
            </div>
            <div>
              <h2 className="font-bold text-foreground text-sm">Import from Anki</h2>
              <p className="text-[11px] text-muted-foreground">
                {step === "pick" && "Select your .apkg file"}
                {step === "preview" && (previewMutation.isPending ? "Reading deck..." : `Found ${previewData?.totalCards ?? 0} cards`)}
                {step === "configure" && `Importing ${selectedCardCount} cards`}
                {step === "importing" && "Importing cards..."}
                {step === "done" && `${importResult?.imported ?? 0} cards imported!`}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors" style={{ background: 'oklch(0.18 0.022 264)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          {/* Step: Pick file */}
          {step === "pick" && (
            <div
              className="border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center cursor-pointer transition-colors"
              style={{ borderColor: 'oklch(0.35 0.028 264)', background: 'oklch(0.10 0.022 264)' }}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
            >
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: 'oklch(0.760 0.145 181 / 0.12)' }}>
                <FileUp className="w-7 h-7 text-teal-400" />
              </div>
              <p className="font-semibold text-foreground mb-1">Drop your .apkg file here</p>
              <p className="text-sm text-muted-foreground mb-4">or click to browse</p>
              <div className="px-4 py-1.5 rounded-lg text-xs font-medium text-teal-400" style={{ background: 'oklch(0.760 0.145 181 / 0.12)', border: '1px solid oklch(0.760 0.145 181 / 0.25)' }}>
                Select .apkg file
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">Max 50 MB · Anki 2.0 and 2.1 decks supported</p>
              <input ref={fileInputRef} type="file" accept=".apkg" className="hidden" onChange={handleFileChange} />
            </div>
          )}

          {/* Step: Preview (loading) */}
          {step === "preview" && previewMutation.isPending && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-teal-400 animate-spin mb-4" />
              <p className="text-sm text-muted-foreground">Reading {fileName}...</p>
            </div>
          )}

          {/* Step: Preview (loaded) */}
          {step === "preview" && !previewMutation.isPending && previewData && (
            <div className="space-y-4">
              <div className="rounded-xl p-4" style={{ background: 'oklch(0.10 0.022 264)', border: '1px solid oklch(0.255 0.028 264)' }}>
                <div className="flex items-center gap-2 mb-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Decks found</p>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-teal-500/15 text-teal-400 font-medium">{previewData.decks.length} deck{previewData.decks.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {previewData.decks.map((deck) => (
                    <label key={deck.name} className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white/5 transition-colors">
                      <input
                        type="checkbox"
                        checked={selectedDeckNames.includes(deck.name)}
                        onChange={() => toggleDeck(deck.name)}
                        className="w-4 h-4 rounded accent-teal-500"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{deck.name}</p>
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">{deck.cardCount} cards</span>
                    </label>
                  ))}
                </div>
              </div>
              {previewData.warnings.length > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: 'oklch(0.75 0.15 65 / 0.08)', border: '1px solid oklch(0.75 0.15 65 / 0.2)' }}>
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    {previewData.warnings.map((w, i) => <p key={i} className="text-xs text-amber-300">{w}</p>)}
                  </div>
                </div>
              )}
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => { setStep("pick"); setPreviewData(null); setFileBase64(null); }}>Back</Button>
                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white"
                  disabled={selectedDeckNames.length === 0}
                  onClick={() => setStep("configure")}
                >
                  Continue <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* Step: Configure */}
          {step === "configure" && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Deck Name *</label>
                <Input
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                  placeholder="e.g. Pharmacology, Biochemistry..."
                  maxLength={100}
                  className="mt-1"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Exam Name (optional)</label>
                <Input
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="e.g. Biochemistry Final, USMLE Step 1..."
                  maxLength={128}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Exam Date (optional)</label>
                <Input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="mt-1"
                  min={new Date().toISOString().split("T")[0]}
                />
              </div>
              <div className="rounded-xl p-3" style={{ background: 'oklch(0.760 0.145 181 / 0.08)', border: '1px solid oklch(0.760 0.145 181 / 0.2)' }}>
                <p className="text-xs text-teal-300">
                  <span className="font-semibold">{selectedCardCount} cards</span> from {selectedDeckNames.length} deck{selectedDeckNames.length !== 1 ? "s" : ""} will be imported into MedPass with spaced repetition scheduling.
                </p>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setStep("preview")}>Back</Button>
                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white"
                  onClick={handleImport}
                  disabled={!deckName.trim()}
                >
                  Import {selectedCardCount} Cards
                </Button>
              </div>
            </div>
          )}

          {/* Step: Importing */}
          {step === "importing" && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-teal-400 animate-spin mb-4" />
              <p className="font-semibold text-foreground mb-1">Importing cards...</p>
              <p className="text-sm text-muted-foreground">This may take a moment for large decks</p>
            </div>
          )}

          {/* Step: Done */}
          {step === "done" && importResult && (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: 'oklch(0.760 0.145 181 / 0.15)' }}>
                <Check className="w-8 h-8 text-teal-400" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-1">Import Complete!</h3>
              <p className="text-muted-foreground text-sm mb-6">
                <span className="text-teal-400 font-semibold">{importResult.imported} cards</span> imported into "{deckName}"
              </p>
              <div className="flex gap-3">
                <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white"
                  onClick={() => { onImported(importResult.deckId); onClose(); }}
                >
                  Study Now <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Community Decks Tab ──────────────────────────────────────────────
function CommunityDecksTab() {
  const [, navigate] = useLocation();
  const { data: decks, isLoading } = trpc.customDecks.communityDecks.useQuery({ limit: 20 });
  const importDeck = trpc.customDecks.importByToken.useMutation({
    onSuccess: (result) => {
      toast.success(`Imported ${result.imported} cards into your library!`);
    },
    onError: (err) => toast.error(err.message || "Failed to import deck"),
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />)}
      </div>
    );
  }

  if (!decks || decks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <Users className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-lg mb-1">No community decks yet</h3>
        <p className="text-muted-foreground text-sm">Be the first to share a public deck!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {decks.map((deck) => (
        <div key={deck.id} className="border rounded-xl p-4 bg-card flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{deck.title}</p>
            {deck.description && <p className="text-sm text-muted-foreground truncate">{deck.description}</p>}
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs text-muted-foreground">{deck.cardCount} cards</span>
              {deck.importCount > 0 && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Download className="w-3 h-3" />{deck.importCount} imports
                </span>
              )}
              {deck.creatorName && (
                <span className="text-xs text-muted-foreground">by {deck.creatorName}</span>
              )}
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/deck/${deck.shareToken}`)}
            >
              Preview
            </Button>
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={() => importDeck.mutate({ token: deck.shareToken })}
              disabled={importDeck.isPending}
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />Import
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CustomDecksPage() {
  const [location, navigate] = useLocation();
  const urlDeckId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("deckId");
    return id ? parseInt(id) : null;
  }, [location]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: decks, isLoading } = trpc.customDecks.list.useQuery();
  const { data: totalDueCount } = trpc.customDecks.getDueCount.useQuery();
  const { data: allDeckDueCounts } = trpc.learnMode.allDeckDueCounts.useQuery();
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(urlDeckId);
  const [creating, setCreating] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [activeTab, setActiveTab] = useState<"my-decks" | "community">("my-decks");
  const [sharingDeckId, setSharingDeckId] = useState<number | null>(null);
  const [showAnkiImport, setShowAnkiImport] = useState(false);
  const utils = trpc.useUtils();

  usePageTitle("My Decks");

  const createDeck = trpc.customDecks.create.useMutation({
    onSuccess: (data) => {
      utils.customDecks.list.invalidate();
      setCreating(false);
      setNewTitle("");
      setNewDesc("");
      setSelectedDeckId(data.id);
    },
    onError: () => toast.error("Failed to create deck"),
  });

  const updateDeck = trpc.customDecks.update.useMutation({
    onSuccess: () => { utils.customDecks.list.invalidate(); setEditingDeck(null); },
    onError: () => toast.error("Failed to update deck"),
  });

  const deleteDeck = trpc.customDecks.delete.useMutation({
    onSuccess: () => utils.customDecks.list.invalidate(),
    onError: () => toast.error("Failed to delete deck"),
  });

  if (selectedDeckId !== null) {
    return <DeckDetail deckId={selectedDeckId} onBack={() => setSelectedDeckId(null)} />;
  }

  const sharingDeck = sharingDeckId !== null ? decks?.find((d) => d.id === sharingDeckId) : null;

  return (
    <AppLayout>
      <div className="container py-6 max-w-3xl">
        {sharingDeck && (
          <ShareModal
            deckId={sharingDeck.id}
            deckTitle={sharingDeck.title}
            onClose={() => setSharingDeckId(null)}
          />
        )}
        {showAnkiImport && (
          <AnkiImportModal
            onClose={() => setShowAnkiImport(false)}
            onImported={(deckId) => { setSelectedDeckId(deckId); setShowAnkiImport(false); }}
          />
        )}

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">My Decks</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Create and study your own custom flashcard decks with spaced repetition
            </p>
          </div>
          {activeTab === "my-decks" && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAnkiImport(true)}
                className="text-teal-400 border-teal-500/30 hover:bg-teal-500/10"
              >
                <Package className="w-4 h-4 mr-1.5" />Import Anki
              </Button>
              <Button onClick={() => navigate("/ai-study-hub")} className="btn-gradient">
                <Plus className="w-4 h-4 mr-2" />New Exam
              </Button>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-muted rounded-xl mb-5">
          <button
            onClick={() => setActiveTab("my-decks")}
            className={cn(
              "flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all",
              activeTab === "my-decks" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            My Decks {decks && decks.length > 0 && <span className="ml-1 text-xs text-muted-foreground">({decks.length})</span>}
          </button>
          <button
            onClick={() => setActiveTab("community")}
            className={cn(
              "flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-1.5",
              activeTab === "community" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Globe className="w-3.5 h-3.5" />Community Decks
          </button>
        </div>

        {activeTab === "community" ? (
          <CommunityDecksTab />
        ) : (
          <>
            {/* Due count banner */}
            {totalDueCount !== undefined && totalDueCount > 0 && (
              <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 mb-4 flex items-center gap-3">
                <Clock className="w-4 h-4 text-teal-600 shrink-0" />
                <p className="text-sm text-teal-800">
                  <span className="font-bold">{totalDueCount} card{totalDueCount !== 1 ? "s" : ""}</span> due for review across all decks
                </p>
              </div>
            )}

            {/* Create form */}
            {creating && (
              <CreateDeckForm
                onCancel={() => { setCreating(false); setNewTitle(""); setNewDesc(""); }}
                onCreate={(id) => { utils.customDecks.list.invalidate(); setCreating(false); setNewTitle(""); setNewDesc(""); setSelectedDeckId(id); }}
              />
            )}

            {/* Edit form */}
            {editingDeck && (
              <div className="border rounded-xl p-4 bg-card mb-4 space-y-3">
                <h3 className="font-semibold">Edit Deck</h3>
                <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Deck title..." maxLength={128} />
                <Textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Description (optional)..." rows={2} />
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" size="sm" onClick={() => setEditingDeck(null)}>Cancel</Button>
                  <Button size="sm" onClick={() => { if (!newTitle.trim()) { toast.error("Title is required"); return; } updateDeck.mutate({ deckId: editingDeck.id, title: newTitle, description: newDesc || undefined }); }} disabled={updateDeck.isPending}>
                    Save Changes
                  </Button>
                </div>
              </div>
            )}

            {/* Deck list */}
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />)}
              </div>
            ) : decks && decks.length > 0 ? (
              <div className="space-y-3">
                {decks.map((deck) => {
                  const deckAny = deck as any;
                  const daysLeft = deckAny.examDate
                    ? Math.ceil((new Date(deckAny.examDate + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                    : null;
                  const masteryPct = (deck as any).masteryPct ?? 0;
                  const dueCount = allDeckDueCounts?.[deck.id] ?? 0;
                  const urgency = daysLeft !== null ? (daysLeft <= 7 ? "red" : daysLeft <= 21 ? "amber" : "teal") : "teal";
                  const urgencyBorder = urgency === "red" ? "border-red-500/25" : urgency === "amber" ? "border-amber-500/20" : "border-white/8";
                  const urgencyText = urgency === "red" ? "text-red-400" : urgency === "amber" ? "text-amber-400" : "text-teal-400";
                  const gradeColor = masteryPct >= 80 ? "from-emerald-400 to-teal-400" : masteryPct >= 60 ? "from-blue-400 to-cyan-400" : masteryPct >= 40 ? "from-amber-400 to-yellow-400" : "from-white/20 to-white/10";
                  const gradeText = masteryPct >= 80 ? "text-emerald-400" : masteryPct >= 60 ? "text-blue-400" : masteryPct >= 40 ? "text-amber-400" : "text-muted-foreground";
                  const gradeLabel = masteryPct >= 80 ? "A" : masteryPct >= 60 ? "B" : masteryPct >= 40 ? "C" : masteryPct > 0 ? "D" : "—";
                  return (
                    <div
                      key={deck.id}
                      className="relative rounded-2xl cursor-pointer overflow-hidden group transition-all duration-200"
                      style={{
                        background: 'oklch(0.118 0.022 264)',
                        border: `1px solid ${urgency === 'red' ? 'oklch(0.55 0.18 25 / 0.30)' : urgency === 'amber' ? 'oklch(0.75 0.15 65 / 0.25)' : 'oklch(0.255 0.028 264)'}`,
                        boxShadow: '0 2px 12px rgba(0,0,0,0.25)'
                      }}
                      onClick={() => setSelectedDeckId(deck.id)}
                    >
                      {/* Top accent line */}
                      <div className="absolute top-0 left-0 right-0 h-px" style={{ background: urgency === 'red' ? 'linear-gradient(90deg, transparent, oklch(0.55 0.18 25 / 0.5), transparent)' : urgency === 'amber' ? 'linear-gradient(90deg, transparent, oklch(0.75 0.15 65 / 0.4), transparent)' : 'linear-gradient(90deg, transparent, oklch(0.760 0.145 181 / 0.25), transparent)' }} />
                      {/* Hover glow */}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" style={{ background: 'radial-gradient(ellipse at top right, oklch(0.760 0.145 181 / 0.05), transparent 60%)' }} />
                      <div className="relative p-4">
                        <div className="flex items-start gap-3">
                          {/* Grade badge */}
                          <div className={`relative w-12 h-12 rounded-xl bg-gradient-to-br ${gradeColor} p-[1.5px] shrink-0`}>
                            <div className="w-full h-full rounded-[10px] flex items-center justify-center" style={{ background: 'oklch(0.088 0.022 264)' }}>
                              <span className={`text-lg font-black ${gradeText}`}>{gradeLabel}</span>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground truncate leading-tight">{deckAny.examName || deck.title}</p>
                            {deckAny.examName && deckAny.examName !== deck.title && (
                              <p className="text-xs text-muted-foreground truncate">{deck.title}</p>
                            )}
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-[10px] text-muted-foreground">{deck.cardCount} cards</span>
                              {dueCount > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/15 text-primary border border-primary/20">
                                  {dueCount} due
                                </span>
                              )}
                              {daysLeft !== null && (
                                daysLeft <= 0
                                  ? <span className="text-[10px] font-bold text-red-400 bg-red-500/15 px-1.5 py-0.5 rounded-md">Exam Day!</span>
                                  : <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${urgency === "red" ? "bg-red-500/15 text-red-400" : urgency === "amber" ? "bg-amber-500/15 text-amber-400" : "bg-teal-500/15 text-teal-400"}`}>{daysLeft}d left</span>
                              )}
                            </div>
                          </div>

                          {/* Countdown number */}
                          {daysLeft !== null && daysLeft > 0 && (
                            <div className="text-right shrink-0">
                              <p className={`text-2xl font-black leading-none ${urgencyText}`}>{daysLeft}</p>
                              <p className="text-[9px] text-muted-foreground">days</p>
                            </div>
                          )}

                          {/* Action buttons */}
                          <div className="flex gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="Share deck" onClick={() => setSharingDeckId(deck.id)}>
                              <Share2 className="w-3 h-3" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingDeck(deck as Deck); setNewTitle(deck.title); setNewDesc(deck.description ?? ""); }}>
                              <Pencil className="w-3 h-3" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600" onClick={() => { if (confirm("Delete this deck and all its cards?")) deleteDeck.mutate({ deckId: deck.id }); }}>
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>

                        {/* Mastery bar */}
                        <div className="mt-3">
                          <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                            <span>Mastery</span>
                            <span className={gradeText}>{masteryPct}%</span>
                          </div>
                          <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-700 ${masteryPct >= 80 ? "bg-gradient-to-r from-emerald-500 to-teal-400" : masteryPct >= 60 ? "bg-gradient-to-r from-blue-500 to-cyan-400" : masteryPct >= 40 ? "bg-gradient-to-r from-amber-500 to-yellow-400" : "bg-white/20"}`}
                              style={{ width: `${masteryPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                  <BookOpen className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-lg mb-1">No decks yet</h3>
                <p className="text-muted-foreground text-sm mb-4">Create your first custom flashcard deck to get started.</p>
                <Button onClick={() => setCreating(true)} className="btn-gradient"><Plus className="w-4 h-4 mr-2" />Create Deck</Button>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

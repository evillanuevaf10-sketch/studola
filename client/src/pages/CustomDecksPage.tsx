import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Plus, Pencil, Trash2, BookOpen, ArrowLeft, Upload, X, RotateCcw, Check, Brain, Clock, Zap, Star, Share2, Download, Globe, Lock, Users, Copy } from "lucide-react";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useLocation } from "wouter";

// ─── Types ────────────────────────────────────────────────────────────────────
type DeckCard = {
  id: number;
  front: string;
  back: string;
  frontImageUrl?: string | null;
  backImageUrl?: string | null;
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
function CardEditor({ deckId, card, onSave, onCancel }: { deckId: number; card?: DeckCard; onSave: () => void; onCancel: () => void }) {
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [frontImageUrl, setFrontImageUrl] = useState(card?.frontImageUrl ?? "");
  const [backImageUrl, setBackImageUrl] = useState(card?.backImageUrl ?? "");
  const [uploading, setUploading] = useState<"front" | "back" | null>(null);
  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);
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

  const handleSave = () => {
    if (!front.trim() || !back.trim()) { toast.error("Both front and back are required"); return; }
    if (card) {
      updateCard.mutate({ cardId: card.id, front, back, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined });
    } else {
      addCard.mutate({ deckId, front, back, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined });
    }
  };

  return (
    <div className="border rounded-xl p-4 bg-card space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Front</label>
          <Textarea value={front} onChange={(e) => setFront(e.target.value)} placeholder="Question or term..." rows={3} />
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
  const { data: dueCount } = trpc.customDecks.getDueCards.useQuery({ deckId, limit: 1 });
  const [addingCard, setAddingCard] = useState(false);
  const [editingCardId, setEditingCardId] = useState<number | null>(null);
  const [studyMode, setStudyMode] = useState<"srs" | "browse" | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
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
  if (studyMode === "srs") {
    return <SRSStudyMode deckId={deckId} deckTitle={deck.title} onClose={() => setStudyMode(null)} onSwitchToBrowse={() => setStudyMode("browse")} />;
  }
  if (studyMode === "browse") {
    return <BrowseStudyMode cards={deck.cards} onClose={() => setStudyMode(null)} />;
  }
  const dueCardCount = dueCount?.length ?? 0;
  return (
    <AppLayout>
      <div className="container py-6 max-w-3xl">
        {showShareModal && (
          <ShareModal deckId={deckId} deckTitle={deck.title} onClose={() => setShowShareModal(false)} />
        )}
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="w-4 h-4 mr-1" />My Decks</Button>
        </div>
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">{deck.title}</h1>
            {deck.description && <p className="text-muted-foreground mt-1">{deck.description}</p>}
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="secondary">{deck.cards.length} cards</Badge>
              {dueCardCount > 0 && (
                <Badge className="bg-teal-100 text-teal-700 border-teal-300">
                  <Clock className="w-3 h-3 mr-1" />{dueCardCount} due
                </Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowShareModal(true)}
            >
              <Share2 className="w-4 h-4 mr-1.5" />Share
            </Button>
            <Button
              variant="outline"
              onClick={() => setStudyMode("browse")}
              disabled={deck.cards.length === 0}
              size="sm"
            >
              Browse All
            </Button>
            <Button
              onClick={() => setStudyMode("srs")}
              disabled={deck.cards.length === 0}
              className="btn-gradient"
            >
              <Brain className="w-4 h-4 mr-2" />
              {dueCardCount > 0 ? `Study (${dueCardCount} due)` : "Study"}
            </Button>
          </div>
        </div>

        {/* SRS info banner */}
        {deck.cards.length > 0 && (
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 mb-4 flex items-start gap-3">
            <Brain className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-teal-800">Smart Spaced Repetition</p>
              <p className="text-xs text-teal-600 mt-0.5">
                Cards are scheduled using the SM-2 algorithm. Rate each card (Again/Hard/Good/Easy) and the system will show it again at the optimal time.
              </p>
            </div>
          </div>
        )}

        {/* Card list */}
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
                    <p className="text-sm font-medium truncate">{card.front}</p>
                  </div>
                  <div>
                    {card.backImageUrl && <img src={card.backImageUrl} alt="" className="h-12 rounded-lg object-cover mb-1 border" />}
                    <p className="text-sm text-muted-foreground truncate">{card.back}</p>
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
      </div>
    </AppLayout>
  );
}

// ─── Community Decks Tab ──────────────────────────────────────────────────────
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
  const [location] = useLocation();
  const urlDeckId = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("deckId");
    return id ? parseInt(id) : null;
  }, [location]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: decks, isLoading } = trpc.customDecks.list.useQuery();
  const { data: totalDueCount } = trpc.customDecks.getDueCount.useQuery();
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(urlDeckId);
  const [creating, setCreating] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [activeTab, setActiveTab] = useState<"my-decks" | "community">("my-decks");
  const [sharingDeckId, setSharingDeckId] = useState<number | null>(null);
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

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">My Decks</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Create and study your own custom flashcard decks with spaced repetition
            </p>
          </div>
          {activeTab === "my-decks" && (
            <Button onClick={() => setCreating(true)} className="btn-gradient">
              <Plus className="w-4 h-4 mr-2" />New Deck
            </Button>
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
              <div className="border rounded-xl p-4 bg-card mb-4 space-y-3">
                <h3 className="font-semibold">New Deck</h3>
                <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Deck title..." maxLength={128} />
                <Textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Description (optional)..." rows={2} />
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" size="sm" onClick={() => { setCreating(false); setNewTitle(""); setNewDesc(""); }}>Cancel</Button>
                  <Button size="sm" onClick={() => { if (!newTitle.trim()) { toast.error("Title is required"); return; } createDeck.mutate({ title: newTitle, description: newDesc || undefined }); }} disabled={createDeck.isPending}>
                    Create Deck
                  </Button>
                </div>
              </div>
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
                {decks.map((deck) => (
                  <div key={deck.id} className="border rounded-xl p-4 bg-card hover:shadow-md transition-shadow flex items-center gap-4 cursor-pointer" onClick={() => setSelectedDeckId(deck.id)}>
                    <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5 text-teal-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">{deck.title}</p>
                      {deck.description && <p className="text-sm text-muted-foreground truncate">{deck.description}</p>}
                      <p className="text-xs text-muted-foreground mt-0.5">{deck.cardCount} cards</p>
                    </div>
                    <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Share deck" onClick={() => setSharingDeckId(deck.id)}>
                        <Share2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditingDeck(deck as Deck); setNewTitle(deck.title); setNewDesc(deck.description ?? ""); }}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => { if (confirm("Delete this deck and all its cards?")) deleteDeck.mutate({ deckId: deck.id }); }}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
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

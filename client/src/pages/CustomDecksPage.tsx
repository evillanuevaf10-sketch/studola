import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Plus, Pencil, Trash2, BookOpen, ArrowLeft, Upload, X, RotateCcw, Check, Brain, Clock, Zap, Star, Share2, Download, Globe, Lock, Users, Copy, CalendarDays, CheckCircle2, ChevronRight, ChevronLeft, ShoppingBag, AlertTriangle, FileUp, Loader2, FileText } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useLocation } from "wouter";
import { FlashcardMode, QuizMode } from "@/components/DeckStudyModes";
import { DeckStats } from "@/components/DeckStats";
import { parseMatchingPairs, matchingPairsToString, parseOcclusionData } from "@shared/types";
import type { OcclusionData } from "@shared/types";
import ImageOcclusionEditor from "@/components/ImageOcclusionEditor";

// ─── Types ────────────────────────────────────────────────────────────────────
type DeckCard = {
  id: number;
  front: string;
  back: string;
  frontImageUrl?: string | null;
  backImageUrl?: string | null;
  cardType?: "basic" | "cloze" | "matching" | "image_occlusion" | null;
  occlusionData?: string | null;
};
type MatchingPair = { term: string; definition: string };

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
  { quality: 0, label: "Again", sublabel: "< 1 min", color: "border-red-400 text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:bg-red-900/30", key: "1" },
  { quality: 2, label: "Hard", sublabel: "~1 day", color: "border-orange-400 text-orange-700 bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:bg-orange-900/30", key: "2" },
  { quality: 4, label: "Good", sublabel: "~3 days", color: "border-violet-400 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:bg-violet-900/30", key: "3" },
  { quality: 5, label: "Easy", sublabel: "~7 days", color: "border-blue-400 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:bg-blue-900/30", key: "4" },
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
        <div className="w-20 h-20 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
          <Check className="w-10 h-10 text-violet-600 dark:text-violet-400" />
        </div>
        <h2 className="text-2xl font-display font-bold tracking-tight">All Caught Up!</h2>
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
        <div className="w-20 h-20 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
          <Star className="w-10 h-10 text-violet-600 dark:text-violet-400" />
        </div>
        <h2 className="text-2xl font-display font-bold tracking-tight">Session Complete!</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 text-center">
          <div className="studola-card bg-card border rounded-xl p-6">
            <p className="text-2xl font-bold text-violet-600 dark:text-violet-400">{sessionStats.reviewed}</p>
            <p className="text-sm text-muted-foreground mt-1">Cards reviewed</p>
          </div>
          <div className="studola-card bg-card border rounded-xl p-6">
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{sessionStats.correct}</p>
            <p className="text-sm text-muted-foreground mt-1">Correct</p>
          </div>
          <div className="studola-card bg-card border rounded-xl p-6">
            <p className="text-2xl font-bold text-yellow-600">+{sessionStats.xpGained}</p>
            <p className="text-sm text-muted-foreground mt-1">XP earned</p>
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
          <span className="text-base font-medium text-muted-foreground">{currentCardIndex + 1} / {dueCards.length}</span>
          <Badge variant="outline" className="text-yellow-600 border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20">
            <Zap className="w-3 h-3 mr-1" />+{sessionStats.xpGained} XP
          </Badge>
        </div>
        <Badge variant="secondary" className="text-xs">
          <Brain className="w-3 h-3 mr-1" />SRS
        </Badge>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-muted">
        <div className="h-full bg-violet-500 transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>

      {/* Card */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
        <div
          className={cn(
            "w-full max-w-lg min-h-[240px] rounded-xl studola-card border-2 bg-card shadow-lg flex flex-col items-center justify-center p-8 cursor-pointer select-none transition-all",
            flipped ? "border-violet-400" : "border-border hover:border-violet-300 dark:border-violet-700"
          )}
          onClick={() => setFlipped(!flipped)}
        >
          {!flipped ? (
            <>
              <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 mb-4 uppercase tracking-wide">Question</span>
              {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-lg font-semibold text-center">{card.front}</p>
              <p className="text-sm text-muted-foreground mt-6">Space or tap to reveal</p>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 mb-4 uppercase tracking-wide">Answer</span>
              {card.backImageUrl && <img src={card.backImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-base text-center">{card.back}</p>
            </>
          )}
        </div>

        {/* SRS Rating Buttons */}
        {flipped && (
          <div className="w-full max-w-lg space-y-2">
            <p className="text-sm text-center text-muted-foreground mb-3">How well did you know this? (keys 1–4)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUALITY_BUTTONS.map((btn) => (
                <button
                  key={btn.quality}
                  onClick={() => handleRate(btn.quality)}
                  disabled={reviewCard.isPending}
                  className={cn(
                    "flex flex-col items-center py-3 px-2 rounded-xl studola-card border-2 font-bold transition-all active:scale-95 disabled:opacity-50",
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
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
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
        <div className="w-20 h-20 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
          <Star className="w-10 h-10 text-violet-600 dark:text-violet-400" />
        </div>
        <h2 className="text-2xl font-display font-bold tracking-tight">Deck Complete!</h2>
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
        <span className="text-base font-medium text-muted-foreground">{idx + 1} / {cards.length}</span>
        <Badge variant="secondary" className="text-xs">Browse</Badge>
      </div>
      <div className="h-1 bg-muted">
        <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${(idx / cards.length) * 100}%` }} />
      </div>
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
        <div
          className={cn(
            "w-full max-w-lg min-h-[240px] rounded-xl studola-card border-2 bg-card shadow-lg flex flex-col items-center justify-center p-8 cursor-pointer select-none transition-all",
            flipped ? "border-blue-400" : "border-border hover:border-blue-300 dark:border-blue-700"
          )}
          onClick={() => setFlipped(!flipped)}
        >
          {!flipped ? (
            <>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-4 uppercase tracking-wide">Question</span>
              {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-lg font-semibold text-center">{card.front}</p>
              <p className="text-sm text-muted-foreground mt-6">Space or tap to reveal</p>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-4 uppercase tracking-wide">Answer</span>
              {card.backImageUrl && <img src={card.backImageUrl} alt="" className="max-h-32 rounded-xl object-contain mb-3" />}
              <p className="text-base text-center">{card.back}</p>
            </>
          )}
        </div>
        {flipped && (
          <div className="flex gap-3 w-full max-w-lg">
            <Button variant="outline" className="flex-1 border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20" onClick={() => handleAnswer(false)}>
              <X className="w-4 h-4 mr-2" />Still Learning [1]
            </Button>
            <Button className="flex-1 bg-violet-600 hover:bg-violet-700 text-white" onClick={() => handleAnswer(true)}>
              <Check className="w-4 h-4 mr-2" />Got It [2]
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Share Modal ──────────────────────────────────────────────────────────────
function ShareModal({ deckId, deckTitle, cardCount, onClose }: { deckId: number; deckTitle: string; cardCount: number; onClose: () => void }) {
  const [tab, setTab] = useState<"link" | "marketplace">("link");
  // Link share state
  const [isPublic, setIsPublic] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  // Marketplace state
  const [examTag, setExamTag] = useState<string>("");
  const [subjectTag, setSubjectTag] = useState("");
  const [publishDone, setPublishDone] = useState(false);

  const shareDeck = trpc.customDecks.share.useMutation({
    onSuccess: (result) => {
      if (tab === "marketplace") {
        setPublishDone(true);
        toast.success("Deck published to Community Decks!");
      } else {
        setShareToken(result.shareToken);
      }
    },
    onError: (err) => toast.error(err.message || "Failed to share deck"),
  });

  const shareUrl = shareToken ? `${window.location.origin}/deck/${shareToken}` : null;

  const handleShare = () => {
    shareDeck.mutate({ deckId, isPublic });
  };

  const handlePublishToMarketplace = () => {
    if (cardCount < 3) {
      toast.error("Add at least 3 cards before publishing to Community Decks.");
      return;
    }
    shareDeck.mutate({
      deckId,
      isPublic: true,
      examTag: examTag ? (examTag as "mcat" | "step1" | "step2" | "premed" | "other") : undefined,
      subjectTag: subjectTag.trim() || undefined,
    });
  };

  const handleCopy = () => {
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to clipboard!");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-background rounded-xl studola-card border shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-display font-bold">Share "{deckTitle}"</h3>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="w-4 h-4" /></Button>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-1 p-1 bg-muted rounded-lg mb-5">
          <button
            onClick={() => setTab("link")}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-sm font-medium transition-colors",
              tab === "link" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Share2 className="w-3.5 h-3.5" />Share Link
          </button>
          <button
            onClick={() => setTab("marketplace")}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-sm font-medium transition-colors",
              tab === "marketplace" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ShoppingBag className="w-3.5 h-3.5" />Community
          </button>
        </div>

        {/* ── Link Share Tab ── */}
        {tab === "link" && (
          !shareToken ? (
            <>
              <p className="text-base text-muted-foreground mb-4">
                Generate a shareable link so others can import your deck into their own library.
              </p>
              <div className="border rounded-xl studola-card p-6 mb-4 space-y-3">
                <p className="text-base font-semibold">Visibility</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setIsPublic(false)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-4 rounded-xl studola-card border-2 transition-all text-sm",
                      !isPublic ? "border-violet-500 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300" : "border-border text-muted-foreground hover:border-muted-foreground"
                    )}
                  >
                    <Lock className="w-4 h-4" />
                    <span className="font-medium">Private</span>
                    <span className="text-xs opacity-70">Link only</span>
                  </button>
                  <button
                    onClick={() => setIsPublic(true)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-4 rounded-xl studola-card border-2 transition-all text-sm",
                      isPublic ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400" : "border-border text-muted-foreground hover:border-muted-foreground"
                    )}
                  >
                    <Globe className="w-4 h-4" />
                    <span className="font-medium">Public</span>
                    <span className="text-xs opacity-70">Community decks</span>
                  </button>
                </div>
                {isPublic && (
                  <p className="text-sm text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2">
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
              <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card p-6 mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Check className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <p className="text-base font-semibold text-violet-800 dark:text-violet-300">Share link ready!</p>
                </div>
                <p className="text-sm text-violet-600 dark:text-violet-400 mb-3">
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
          )
        )}

        {/* ── Community Tab ── */}
        {tab === "marketplace" && (
          publishDone ? (
            <>
              <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card p-6 mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Check className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <p className="text-base font-semibold text-violet-800 dark:text-violet-300">Published to Community Decks!</p>
                </div>
                <p className="text-sm text-violet-600 dark:text-violet-400 mb-3">
                  Your deck is now live. Others can browse, clone, and rate it.
                </p>
                <a
                  href="/community-decks"
                  className="text-xs font-semibold text-violet-700 dark:text-violet-300 hover:text-violet-800 dark:text-violet-300 underline underline-offset-2 flex items-center gap-2"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />View in Community Decks
                </a>
              </div>
              <Button variant="outline" onClick={onClose} className="w-full">Done</Button>
            </>
          ) : (
            <>
              <p className="text-base text-muted-foreground mb-4">
                Publish this deck to Community Decks so others can discover, clone, and rate it.
              </p>

              {cardCount < 10 && (
                <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg p-3 mb-4 text-xs text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{cardCount < 3 ? "Add at least 3 cards before publishing to Community Decks." : `This deck has only ${cardCount} cards. Consider adding more for a better experience.`}</span>
                </div>
              )}

              <div className="space-y-3 mb-5">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">Exam Tag</label>
                  <Select value={examTag} onValueChange={setExamTag}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select exam (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mcat">MCAT</SelectItem>
                      <SelectItem value="step1">USMLE Step 1</SelectItem>
                      <SelectItem value="step2">USMLE Step 2</SelectItem>
                      <SelectItem value="premed">Pre-Med</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">Subject / Topic Tag</label>
                  <Input
                    placeholder="e.g. Biochemistry, Cardiology…"
                    value={subjectTag}
                    onChange={(e) => setSubjectTag(e.target.value)}
                    maxLength={64}
                  />
                  <p className="text-sm text-muted-foreground mt-1">Helps students find your deck when searching.</p>
                </div>
              </div>

              <Button
                onClick={handlePublishToMarketplace}
                disabled={shareDeck.isPending || cardCount < 3}
                className="w-full btn-gradient"
              >
                <ShoppingBag className="w-4 h-4 mr-2" />
                {shareDeck.isPending ? "Publishing..." : "Publish to Community Decks"}
              </Button>
            </>
          )
        )}
      </div>
    </div>
  );
}

// ─── Card Editor ──────────────────────────────────────────────────────────────
function CardEditor({ deckId, card, onSave, onCancel }: { deckId: number; card?: DeckCard; onSave: () => void; onCancel: () => void }) {
  // Determine initial cardType from the existing card
  const initialCardType = (card?.cardType as "basic" | "cloze" | "matching" | "image_occlusion" | undefined) ?? "basic";
  const [cardType, setCardType] = useState<"basic" | "cloze" | "matching" | "image_occlusion">(initialCardType);
  const [occlusionData, setOcclusionData] = useState<OcclusionData | null>(
    card?.cardType === "image_occlusion" ? parseOcclusionData(card.occlusionData ?? null) : null
  );
  const [front, setFront] = useState(card?.front ?? "");
  // For basic/cloze: back is plain text. For matching: back is serialized JSON (parsed into pairs).
  const [back, setBack] = useState(
    card?.cardType === "matching" ? "" : (card?.back ?? "")
  );
  const initPairs = (): MatchingPair[] => {
    if (card?.cardType === "matching") {
      const parsed = parseMatchingPairs(card.back);
      if (parsed.length >= 4) return parsed;
      return [...parsed, ...Array.from({ length: Math.max(0, 4 - parsed.length) }, () => ({ term: "", definition: "" }))];
    }
    return [{ term: "", definition: "" }, { term: "", definition: "" }, { term: "", definition: "" }, { term: "", definition: "" }];
  };
  const [matchingPairs, setMatchingPairs] = useState<MatchingPair[]>(initPairs);
  const [frontImageUrl, setFrontImageUrl] = useState(card?.frontImageUrl ?? "");
  const [backImageUrl, setBackImageUrl] = useState(card?.backImageUrl ?? "");
  const [uploading, setUploading] = useState<"front" | "back" | null>(null);
  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);
  const utils = trpc.useUtils();
  const addCard = trpc.customDecks.addCard.useMutation({
    onSuccess: () => { utils.customDecks.get.invalidate({ deckId }); utils.customDecks.list.invalidate(); onSave(); },
    onError: (e) => toast.error(e.message || "Failed to add card"),
  });
  const updateCard = trpc.customDecks.updateCard.useMutation({
    onSuccess: () => { utils.customDecks.get.invalidate({ deckId }); onSave(); },
    onError: (e) => toast.error(e.message || "Failed to update card"),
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
  const updatePair = (index: number, field: "term" | "definition", value: string) => {
    setMatchingPairs((prev) => prev.map((p, i) => i === index ? { ...p, [field]: value } : p));
  };
  const addPair = () => {
    if (matchingPairs.length >= 8) { toast.error("Maximum 8 pairs allowed"); return; }
    setMatchingPairs((prev) => [...prev, { term: "", definition: "" }]);
  };
  const removePair = (index: number) => {
    if (matchingPairs.length <= 4) { toast.error("Minimum 4 pairs required"); return; }
    setMatchingPairs((prev) => prev.filter((_, i) => i !== index));
  };
  const handleSave = () => {
    if (!front.trim()) { toast.error("Front (prompt) is required"); return; }
    if (cardType === "matching") {
      const validPairs = matchingPairs.filter((p) => p.term.trim() && p.definition.trim());
      if (validPairs.length < 4) { toast.error("At least 4 complete pairs are required"); return; }
      if (validPairs.length > 8) { toast.error("Maximum 8 pairs allowed"); return; }
      const payload = { front, back: matchingPairsToString(validPairs), cardType: "matching" as const, matchingPairs: validPairs };
      if (card) {
        updateCard.mutate({ cardId: card.id, ...payload, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined });
      } else {
        addCard.mutate({ deckId, ...payload, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined });
      }
    } else if (cardType === "image_occlusion") {
      if (!occlusionData?.imageUrl) { toast.error("Please upload an image for the occlusion card"); return; }
      if (!occlusionData.boxes || occlusionData.boxes.length === 0) { toast.error("Please draw at least one occlusion box"); return; }
      const serialized = JSON.stringify(occlusionData);
      // back is set to front for image_occlusion (not used for study, but required by schema)
      const payload = { front, back: front, cardType: "image_occlusion" as const, occlusionData: serialized };
      if (card) {
        updateCard.mutate({ cardId: card.id, ...payload, frontImageUrl: occlusionData.imageUrl || undefined });
      } else {
        addCard.mutate({ deckId, ...payload, frontImageUrl: occlusionData.imageUrl || undefined });
      }
    } else {
      if (!back.trim()) { toast.error("Both front and back are required"); return; }
      if (card) {
        updateCard.mutate({ cardId: card.id, front, back, cardType, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined });
      } else {
        addCard.mutate({ deckId, front, back, cardType, frontImageUrl: frontImageUrl || undefined, backImageUrl: backImageUrl || undefined });
      }
    }
  };
  return (
    <div className="studola-card border rounded-xl p-6 bg-card space-y-4">
      {/* Card type selector */}
      <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit flex-wrap">
        {(["basic", "cloze", "matching", "image_occlusion"] as const).map((t) => (
          <button
            key={t}
            onClick={() => {
              if (cardType === "matching" && t !== "matching") {
                if (!confirm("Switching away from Matching will clear all your pairs. Continue?")) return;
                setMatchingPairs([{ term: "", definition: "" }, { term: "", definition: "" }, { term: "", definition: "" }, { term: "", definition: "" }]);
              }
              if (t === "image_occlusion" && cardType !== "image_occlusion") {
                setOcclusionData(null);
              }
              setCardType(t);
            }}
            className={cn(
              "px-3 py-1 rounded-md text-xs font-semibold capitalize transition-all",
              cardType === t ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t === "matching" ? "Matching" : t === "cloze" ? "Cloze" : t === "image_occlusion" ? "Image Occlusion" : "Basic"}
          </button>
        ))}
      </div>
      {/* Front field (always shown) */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          {cardType === "matching" ? "Prompt / Title" : cardType === "image_occlusion" ? "Card Title / Hint" : "Front"}
        </label>
        <Textarea value={front} onChange={(e) => setFront(e.target.value)} placeholder={cardType === "matching" ? "e.g. Cell Organelles" : cardType === "image_occlusion" ? "e.g. Heart Anatomy" : "Question or term..."} rows={2} />
        {cardType !== "image_occlusion" && (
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
        )}
      </div>
      {/* Image Occlusion Editor */}
      {cardType === "image_occlusion" && (
        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Image &amp; Occlusion Boxes</label>
          <p className="text-sm text-muted-foreground">Upload an image, then draw boxes over the areas you want to hide during study.</p>
          <ImageOcclusionEditor value={occlusionData} onChange={setOcclusionData} />
        </div>
      )}
      {/* Back field: shown for basic/cloze only */}
      {cardType !== "matching" && cardType !== "image_occlusion" && (
        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Back</label>
          <Textarea value={back} onChange={(e) => setBack(e.target.value)} placeholder={cardType === "cloze" ? "Answer with {{cloze}} blanks..." : "Answer or definition..."} rows={3} />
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
      {/* Matching pairs editor */}
      {cardType === "matching" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Pairs ({matchingPairs.length}/8) — min 4
            </label>
            <Button variant="outline" size="sm" onClick={addPair} disabled={matchingPairs.length >= 8}>
              <Plus className="w-3.5 h-3.5 mr-1" />Add Pair
            </Button>
          </div>
          <div className="space-y-2">
            {matchingPairs.map((pair, i) => (
              <div key={i} className="flex gap-2 items-start">
                <span className="text-xs text-muted-foreground font-mono mt-2.5 w-5 shrink-0">{i + 1}</span>
                <Input
                  value={pair.term}
                  onChange={(e) => updatePair(i, "term", e.target.value)}
                  placeholder="Term"
                  className="flex-1 text-sm"
                />
                <Input
                  value={pair.definition}
                  onChange={(e) => updatePair(i, "definition", e.target.value)}
                  placeholder="Definition"
                  className="flex-1 text-sm"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-red-500 hover:text-red-600 dark:text-red-400 shrink-0"
                  onClick={() => removePair(i)}
                  disabled={matchingPairs.length <= 4}
                  title={matchingPairs.length <= 4 ? "Minimum 4 pairs required" : "Remove pair"}
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">Students will drag-and-drop terms to match their definitions.</p>
        </div>
      )}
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
    if (t === "study" || t === "cards" || t === "stats" || t === "notes") return t;
    return "study" as const;
  }, []);
  const [studyMode, setStudyMode] = useState<"learn" | "flashcards" | "quiz" | null>(initialMode);
  const [showShareModal, setShowShareModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"study" | "cards" | "stats" | "notes">(initialTab);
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
    // Bug 7 fix: always use the unified LearnModePage instead of inline LearnMode
    navigate(`/decks/${deckId}/learn`);
    return null;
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
          <ShareModal deckId={deckId} deckTitle={deck.title} cardCount={deck.cards.length} onClose={() => setShowShareModal(false)} />
        )}
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="w-4 h-4 mr-1" />My Decks</Button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
          <div>
            <h1 className="text-3xl font-display font-bold tracking-tight">{(deck as any).examName || deck.title}</h1>
            {(deck as any).examName && (deck as any).examName !== deck.title && (
              <p className="text-base text-muted-foreground mt-0.5">{deck.title}</p>
            )}
            {deck.description && <p className="text-muted-foreground mt-1">{deck.description}</p>}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge variant="secondary">{deck.cards.length} cards</Badge>
              {(deck as any).examDate && (() => {
                const daysLeft = Math.ceil((new Date((deck as any).examDate + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                return daysLeft <= 0
                  ? <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Exam Day!</Badge>
                  : <Badge className={daysLeft <= 7 ? "bg-orange-500/20 text-orange-400 border-orange-500/30" : "bg-violet-500/20 text-violet-400 border-violet-500/30"}><CalendarDays className="w-3 h-3 mr-1" />{daysLeft}d to exam</Badge>;
              })()}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowShareModal(true)}>
            <Share2 className="w-4 h-4 mr-1.5" />Share
          </Button>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1 mb-6 border-b overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {(["study", "cards", "stats", ...((deck as any).notes ? ["notes" as const] : [])] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`shrink-0 px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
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
              <div className="rounded-xl studola-card border border-dashed p-8 text-center text-muted-foreground">
                <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-base font-medium">No cards yet</p>
                <p className="text-sm mt-1">Add cards below to start studying</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setActiveTab("cards")}>Add Cards</Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                {/* Learn — full-page adaptive session */}
                <button
                  onClick={() => navigate(`/decks/${deckId}/learn`)}
                  className="studola-card rounded-2xl border bg-card p-5 text-left hover:border-violet-400 hover:shadow-md transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mb-3 group-hover:bg-violet-200 transition-colors">
                    <Brain className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                  </div>
                  <p className="font-semibold">Learn</p>
                  <p className="text-sm text-muted-foreground mt-1">Adaptive SM-2 session — cards recycle until you master every one</p>
                  <Badge variant="secondary" className="mt-3 text-xs">Recommended</Badge>
                </button>
                {/* Flashcards */}
                <button
                  onClick={() => setStudyMode("flashcards")}
                  className="studola-card rounded-2xl border bg-card p-5 text-left hover:border-blue-400 hover:shadow-md transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-3 group-hover:bg-blue-200 transition-colors">
                    <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <p className="font-semibold">Flashcards</p>
                  <p className="text-sm text-muted-foreground mt-1">Flip through all cards at your own pace</p>
                </button>
                {/* Quiz */}
                <button
                  onClick={() => setStudyMode("quiz")}
                  className="studola-card rounded-2xl border bg-card p-5 text-left hover:border-purple-400 hover:shadow-md transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-3 group-hover:bg-purple-200 transition-colors">
                    <Zap className="w-5 h-5 text-purple-600" />
                  </div>
                  <p className="font-semibold">Quiz</p>
                  <p className="text-sm text-muted-foreground mt-1">Multiple choice questions — includes Exam Mode with timer</p>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Notes tab */}
        {activeTab === "notes" && (deck as any).notes && (
          <div className="studola-card rounded-2xl border bg-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="w-5 h-5 text-violet-500" />
              <h2 className="text-lg font-semibold">Deck Notes</h2>
            </div>
            <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
              {(deck as any).notes}
            </div>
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
                  <div key={card.id} className="studola-card border rounded-xl p-4 bg-card flex gap-4 items-start">
                    <span className="text-xs text-muted-foreground font-mono mt-0.5 w-5 shrink-0">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {card.cardType === "matching" && (
                          <Badge variant="secondary" className="text-xs px-1.5 py-0 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200">Matching</Badge>
                        )}
                        {card.cardType === "cloze" && (
                          <Badge variant="secondary" className="text-xs px-1.5 py-0 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-700">Cloze</Badge>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="h-12 rounded-lg object-cover mb-1 border" />}
                          <p className="text-base font-medium truncate">{card.front}</p>
                        </div>
                        <div>
                          {card.cardType === "matching" ? (
                            <p className="text-base text-muted-foreground italic">
                              {parseMatchingPairs(card.back).length} matching pairs
                            </p>
                          ) : (
                            <>
                              {card.backImageUrl && <img src={card.backImageUrl} alt="" className="h-12 rounded-lg object-cover mb-1 border" />}
                              <p className="text-base text-muted-foreground truncate">{card.back}</p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingCardId(card.id)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600 dark:text-red-400" onClick={() => deleteCard.mutate({ cardId: card.id })}><Trash2 className="w-3.5 h-3.5" /></Button>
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
      <div className="studola-card border rounded-2xl p-6 bg-card mb-4">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto mb-3">
            <CalendarDays className="w-6 h-6 text-violet-600 dark:text-violet-400" />
          </div>
          <h3 className="text-xl font-display font-700 text-foreground">What's your next exam?</h3>
          <p className="text-base text-muted-foreground mt-1">We'll build a study plan around your deadline.</p>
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
              <p className="text-sm text-violet-600 dark:text-violet-400 mt-1.5 flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                We'll create a study plan for this date
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-2 justify-end mt-6">
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button size="sm" onClick={handleStep1Next} className="bg-violet-600 hover:bg-violet-700 text-white">
            Next <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  // Step 2: Deck name
  return (
    <div className="studola-card border rounded-2xl p-6 bg-card mb-4">
      <button onClick={() => setStep(1)} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-4 transition-colors">
        <ChevronLeft className="w-3.5 h-3.5" /> Back
      </button>
      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mx-auto mb-3">
          <BookOpen className="w-6 h-6 text-blue-600 dark:text-blue-400" />
        </div>
        <h3 className="text-xl font-display font-700 text-foreground">Name your deck</h3>
        <p className="text-base text-muted-foreground mt-1">This is how it'll appear in your library.</p>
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
        <Button size="sm" onClick={handleCreate} disabled={createDeck.isPending || updateExamMeta.isPending} className="bg-violet-600 hover:bg-violet-700 text-white">
          {createDeck.isPending ? "Creating..." : "Let's prepare"}
        </Button>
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
        <h3 className="font-display font-semibold text-lg mb-1">No community decks yet</h3>
        <p className="text-muted-foreground text-base">Be the first to share a public deck!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {decks.map((deck) => (
        <div key={deck.id} className="studola-card border rounded-xl p-4 bg-card flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{deck.title}</p>
            {deck.description && <p className="text-base text-muted-foreground truncate">{deck.description}</p>}
            <div className="flex items-center gap-3 mt-1">
              <span className="text-sm text-muted-foreground">{deck.cardCount} cards</span>
              {deck.importCount > 0 && (
                <span className="text-sm text-muted-foreground flex items-center gap-2">
                  <Download className="w-3 h-3" />{deck.importCount} imports
                </span>
              )}
              {deck.creatorName && (
                <span className="text-sm text-muted-foreground">by {deck.creatorName}</span>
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
  const [ankiImporting, setAnkiImporting] = useState(false);
  const [ankiProgress, setAnkiProgress] = useState("");
  const ankiFileRef = useRef<HTMLInputElement>(null);
  const utils = trpc.useUtils();

  usePageTitle("My Decks");

  // ── Anki .apkg import handler ──────────────────────────────────────────────
  const handleAnkiImport = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".apkg")) {
      toast.error("Please select a valid .apkg file");
      return;
    }
    // No file size limit — server handles large files

    setAnkiImporting(true);
    setAnkiProgress("Uploading and parsing...");

    // 5-minute timeout for large decks
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5 * 60 * 1000);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/import-anki", {
        method: "POST",
        body: formData,
        credentials: "include",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Import failed" }));
        throw new Error(err.error || "Import failed");
      }

      const data = await res.json().catch(() => { throw new Error("Invalid response from server"); });

      if (data.success && data.decks.length > 0) {
        utils.customDecks.list.invalidate();
        const totalCards = data.decks.reduce((sum: number, d: any) => sum + d.cardCount, 0);
        toast.success(
          `Imported ${data.decks.length} deck${data.decks.length > 1 ? "s" : ""} with ${totalCards} cards!`
        );
        if (data.warnings && data.warnings.length > 0) {
          data.warnings.forEach((w: string) => toast.warning(w));
        }
        // Auto-select the first imported deck
        setSelectedDeckId(data.decks[0].id);
      } else {
        toast.error("No cards found in the file");
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        toast.error("Import timed out — the file may be too large. Try a smaller deck.");
      } else {
        toast.error(err.message || "Failed to import Anki deck");
      }
    } finally {
      setAnkiImporting(false);
      setAnkiProgress("");
      if (ankiFileRef.current) ankiFileRef.current.value = "";
    }
  }, [utils, setSelectedDeckId]);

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
            cardCount={sharingDeck.cardCount}
            onClose={() => setSharingDeckId(null)}
          />
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-display font-bold tracking-tight">My Decks</h1>
            <p className="text-muted-foreground text-base mt-1">
              Create and study your own custom flashcard decks with spaced repetition
            </p>
          </div>
          {activeTab === "my-decks" && (
            <div className="flex gap-2 shrink-0">
              <Button
                variant="outline"
                onClick={() => ankiFileRef.current?.click()}
                disabled={ankiImporting}
                className="gap-2"
              >
                {ankiImporting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /><span className="hidden sm:inline">{ankiProgress || "Importing..."}</span></>
                ) : (
                  <><FileUp className="w-4 h-4" /><span className="hidden sm:inline">Import from Anki</span></>
                )}
              </Button>
              <Button onClick={() => navigate("/ai-study-hub")} className="btn-gradient">
                <Plus className="w-4 h-4 sm:mr-2" /><span className="hidden sm:inline">New Exam</span>
              </Button>
              {/* Hidden file input for Anki .apkg upload */}
              <input
                ref={ankiFileRef}
                type="file"
                accept=".apkg"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAnkiImport(file);
                }}
              />
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-muted rounded-xl studola-card mb-5">
          <button
            onClick={() => setActiveTab("my-decks")}
            className={cn(
              "flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all",
              activeTab === "my-decks" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            My Decks {decks && decks.length > 0 && <span className="ml-1 text-sm text-muted-foreground">({decks.length})</span>}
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
              <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl p-3 mb-4 flex items-center gap-3">
                <Clock className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                <p className="text-base text-violet-800 dark:text-violet-300">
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
              <div className="studola-card border rounded-xl p-6 bg-card mb-4 space-y-3">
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
                  const urgency = daysLeft !== null ? (daysLeft <= 7 ? "red" : daysLeft <= 21 ? "amber" : "default") : "default";
                  const urgencyBorder = urgency === "red" ? "border-red-500/25" : urgency === "amber" ? "border-amber-500/20" : "border-white/8";
                  const urgencyText = urgency === "red" ? "text-red-400" : urgency === "amber" ? "text-amber-400" : "text-violet-400";
                  const gradeColor = masteryPct >= 80 ? "from-emerald-400 to-violet-400" : masteryPct >= 60 ? "from-blue-400 to-violet-300" : masteryPct >= 40 ? "from-amber-400 to-yellow-400" : "from-white/20 to-white/10";
                  const gradeText = masteryPct >= 80 ? "text-emerald-400" : masteryPct >= 60 ? "text-blue-400" : masteryPct >= 40 ? "text-amber-400" : "text-muted-foreground";
                  const gradeLabel = masteryPct >= 80 ? "A" : masteryPct >= 60 ? "B" : masteryPct >= 40 ? "C" : masteryPct > 0 ? "D" : "—";
                  return (
                    <div
                      key={deck.id}
                      
                      className={`relative rounded-2xl cursor-pointer overflow-hidden group transition-all duration-200 bg-card shadow-md ${urgency === 'red' ? 'border border-rose-500/30' : urgency === 'amber' ? 'border border-amber-500/25' : 'border border-border'}`}
                      onClick={() => setSelectedDeckId(deck.id)}
                    >
                      {/* Top accent line */}
                      <div className={`absolute top-0 left-0 right-0 h-px ${urgency === 'red' ? 'bg-gradient-to-r from-transparent via-rose-500/50 to-transparent' : urgency === 'amber' ? 'bg-gradient-to-r from-transparent via-amber-500/40 to-transparent' : 'bg-gradient-to-r from-transparent via-primary/25 to-transparent'}`} />
                      {/* Hover glow */}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-[radial-gradient(ellipse_at_top_right,_hsl(var(--primary)/0.05),_transparent_60%)]" />
                      <div className="relative p-4">
                        <div className="flex items-start gap-3">
                          {/* Grade badge */}
                          <div className={`relative w-12 h-12 rounded-xl bg-gradient-to-br ${gradeColor} p-[1.5px] shrink-0`}>
                            <div className="w-full h-full rounded-[10px] flex items-center justify-center bg-background">
                              <span className={`text-lg font-black ${gradeText}`}>{gradeLabel}</span>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground truncate leading-tight">{deckAny.examName || deck.title}</p>
                            {deckAny.examName && deckAny.examName !== deck.title && (
                              <p className="text-sm text-muted-foreground truncate">{deck.title}</p>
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
                                  : <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${urgency === "red" ? "bg-red-500/15 text-red-400" : urgency === "amber" ? "bg-amber-500/15 text-amber-400" : "bg-violet-500/15 text-violet-400"}`}>{daysLeft}d left</span>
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
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-red-500 hover:text-red-600 dark:text-red-400" onClick={() => { if (confirm("Delete this deck and all its cards?")) deleteDeck.mutate({ deckId: deck.id }); }}>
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
                              className={`h-full rounded-full transition-all duration-700 ${masteryPct >= 80 ? "bg-gradient-to-r from-emerald-500 to-violet-400" : masteryPct >= 60 ? "bg-gradient-to-r from-blue-500 to-violet-300" : masteryPct >= 40 ? "bg-gradient-to-r from-amber-500 to-yellow-400" : "bg-white/20"}`}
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
                <h3 className="font-display font-semibold text-lg mb-1">No decks yet</h3>
                <p className="text-muted-foreground text-base mb-4">Create your first custom flashcard deck to get started.</p>
                <div className="flex gap-2">
                  <Button onClick={() => setCreating(true)} className="btn-gradient"><Plus className="w-4 h-4 mr-2" />Create Deck</Button>
                  <Button
                    variant="outline"
                    onClick={() => ankiFileRef.current?.click()}
                    disabled={ankiImporting}
                    className="gap-2"
                  >
                    <FileUp className="w-4 h-4" />Import from Anki
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}

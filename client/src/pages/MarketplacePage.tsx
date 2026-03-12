import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Star, Copy, BookOpen, Users, Filter, Search, ChevronDown } from "lucide-react";
import AppLayout from "@/components/AppLayout";

// ─── Types ────────────────────────────────────────────────────────────────────
type ExamTag = "mcat" | "step1" | "step2" | "premed" | "other";
type SortOption = "newest" | "top" | "most_cloned";

interface MarketplaceDeck {
  id: number;
  title: string;
  description: string | null;
  cardCount: number;
  cloneCount: number;
  avgRating: number | null;
  ratingCount: number;
  examTag: ExamTag | null;
  subjectTag: string | null;
  createdAt: Date;
  creatorName: string | null;
}

// ─── Star Rating Display ──────────────────────────────────────────────────────
function StarRating({ rating, count, size = "sm" }: { rating: number | null; count: number; size?: "sm" | "md" }) {
  const stars = rating ?? 0;
  const starSize = size === "md" ? "w-5 h-5" : "w-3.5 h-3.5";
  return (
    <div className="flex items-center gap-2">
      <div className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={`${starSize} ${i <= Math.round(stars) ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground"}`}
          />
        ))}
      </div>
      <span className="text-sm text-muted-foreground">
        {rating ? rating.toFixed(1) : "—"} ({count})
      </span>
    </div>
  );
}

// ─── Interactive Star Picker ──────────────────────────────────────────────────
function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(i)}
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover(0)}
          className="focus:outline-none"
        >
          <Star
            className={`w-7 h-7 transition-colors ${
              i <= (hover || value)
                ? "fill-amber-400 text-amber-400"
                : "fill-muted text-muted-foreground"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

// ─── Exam Tag Badge ───────────────────────────────────────────────────────────
const EXAM_LABELS: Record<ExamTag, string> = {
  mcat: "MCAT",
  step1: "Step 1",
  step2: "Step 2",
  premed: "Pre-Med",
  other: "Other",
};

const EXAM_COLORS: Record<ExamTag, string> = {
  mcat: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  step1: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  step2: "bg-violet-500/15 text-violet-400 border-violet-500/30",
  premed: "bg-green-500/15 text-green-400 border-green-500/30",
  other: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

function ExamBadge({ tag }: { tag: ExamTag | null }) {
  if (!tag) return null;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${EXAM_COLORS[tag]}`}>
      {EXAM_LABELS[tag]}
    </span>
  );
}

// ─── Deck Card ────────────────────────────────────────────────────────────────
function DeckCard({
  deck,
  onClone,
  onOpen,
  isCloning,
  alreadyCloned,
  isLoggedIn,
}: {
  deck: MarketplaceDeck;
  onClone: () => void;
  onOpen: () => void;
  isCloning: boolean;
  alreadyCloned: boolean;
  isLoggedIn: boolean;
}) {
  return (
    <div
      className="studola-card bg-card border border-border rounded-xl p-5 flex flex-col gap-3 hover:border-primary/40 transition-colors cursor-pointer group"
      onClick={onOpen}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-foreground truncate group-hover:text-primary transition-colors">
            {deck.title}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            by {deck.creatorName ?? "Anonymous"}
          </p>
        </div>
        <ExamBadge tag={deck.examTag} />
      </div>

      {/* Description */}
      {deck.description && (
        <p className="text-base text-muted-foreground line-clamp-2">{deck.description}</p>
      )}

      {/* Subject tag */}
      {deck.subjectTag && (
        <Badge variant="outline" className="self-start text-xs">
          {deck.subjectTag}
        </Badge>
      )}

      {/* Stats row */}
      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5" />
          {deck.cardCount} cards
        </span>
        <span className="flex items-center gap-2">
          <Copy className="w-3.5 h-3.5" />
          {deck.cloneCount} clones
        </span>
      </div>

      {/* Rating */}
      <StarRating rating={deck.avgRating} count={deck.ratingCount} />

      {/* Clone button */}
      <div onClick={(e) => e.stopPropagation()}>
        {!isLoggedIn ? (
          <Button variant="outline" size="sm" className="w-full" disabled>
            Sign in to clone
          </Button>
        ) : alreadyCloned ? (
          <Button variant="outline" size="sm" className="w-full" disabled>
            ✓ Already Cloned
          </Button>
        ) : (
          <Button
            size="sm"
            className="w-full"
            onClick={onClone}
            disabled={isCloning}
          >
            {isCloning ? "Cloning…" : "Clone Deck"}
          </Button>
        )}
      </div>
    </div>
  );
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────
function DeckDetailDrawer({
  deck,
  open,
  onClose,
  onClone,
  isCloning,
  alreadyCloned,
  isLoggedIn,
}: {
  deck: MarketplaceDeck | null;
  open: boolean;
  onClose: () => void;
  onClone: () => void;
  isCloning: boolean;
  alreadyCloned: boolean;
  isLoggedIn: boolean;
}) {
  const [ratingValue, setRatingValue] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [hasRated, setHasRated] = useState(false);

  const sampleCards = trpc.sharedDecks.sampleCards.useQuery(
    { sharedDeckId: deck?.id ?? 0 },
    { enabled: !!deck && open }
  );

  const deckRatings = trpc.sharedDecks.deckRatings.useQuery(
    { sharedDeckId: deck?.id ?? 0 },
    { enabled: !!deck && open }
  );

  const rateMutation = trpc.sharedDecks.rate.useMutation({
    onSuccess: () => {
      toast.success("Rating submitted!");
      setHasRated(true);
      deckRatings.refetch();
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const handleRate = () => {
    if (!deck || ratingValue < 1) {
      toast.error("Please select a star rating (1–5)");
      return;
    }
    rateMutation.mutate({
      sharedDeckId: deck.id,
      rating: ratingValue,
      reviewText: reviewText.trim() || undefined,
    });
  };

  if (!deck) return null;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-4">
          <SheetTitle className="text-xl">{deck.title}</SheetTitle>
          <SheetDescription className="text-base text-muted-foreground">
            by {deck.creatorName ?? "Anonymous"}
          </SheetDescription>
        </SheetHeader>

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mb-4">
          <ExamBadge tag={deck.examTag} />
          {deck.subjectTag && (
            <Badge variant="outline">{deck.subjectTag}</Badge>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center gap-6 text-base text-muted-foreground mb-4">
          <span className="flex items-center gap-1.5">
            <BookOpen className="w-4 h-4" /> {deck.cardCount} cards
          </span>
          <span className="flex items-center gap-1.5">
            <Copy className="w-4 h-4" /> {deck.cloneCount} clones
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="w-4 h-4" /> {deck.ratingCount} ratings
          </span>
        </div>

        <StarRating rating={deck.avgRating} count={deck.ratingCount} size="md" />

        {/* Description */}
        {deck.description && (
          <p className="mt-4 text-base text-foreground/80 leading-relaxed">{deck.description}</p>
        )}

        {/* Sample cards */}
        <div className="mt-6">
          <h4 className="text-base font-semibold text-foreground mb-3">Sample Cards</h4>
          {sampleCards.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : sampleCards.data && sampleCards.data.length > 0 ? (
            <div className="space-y-2">
              {sampleCards.data.map((card, i) => (
                <div key={i} className="rounded-lg border border-border bg-muted/30 p-3 text-base">
                  <p className="font-medium text-foreground">{card.front}</p>
                  <p className="text-muted-foreground mt-1">{card.back}</p>
                  {card.cardType && card.cardType !== "basic" && (
                    <Badge variant="outline" className="mt-1 text-xs">{card.cardType}</Badge>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No preview available.</p>
          )}
        </div>

        {/* Clone button */}
        <div className="mt-6">
          {!isLoggedIn ? (
            <Button variant="outline" className="w-full" disabled>
              Sign in to clone this deck
            </Button>
          ) : alreadyCloned ? (
            <Button variant="outline" className="w-full" disabled>
              ✓ Already Cloned
            </Button>
          ) : (
            <Button className="w-full" onClick={onClone} disabled={isCloning}>
              {isCloning ? "Cloning…" : "Clone Deck"}
            </Button>
          )}
        </div>

        {/* Rate this deck */}
        {isLoggedIn && !hasRated && (
          <div className="mt-8 border-t border-border pt-6">
            <h4 className="text-base font-semibold text-foreground mb-3">Rate this Deck</h4>
            <StarPicker value={ratingValue} onChange={setRatingValue} />
            <Textarea
              className="mt-3"
              placeholder="Write a review (optional)…"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              rows={3}
              maxLength={500}
            />
            <Button
              className="mt-3 w-full"
              variant="outline"
              onClick={handleRate}
              disabled={ratingValue < 1 || rateMutation.isPending}
            >
              {rateMutation.isPending ? "Submitting…" : "Submit Rating"}
            </Button>
          </div>
        )}

        {/* Recent reviews */}
        {deckRatings.data && deckRatings.data.length > 0 && (
          <div className="mt-8 border-t border-border pt-6">
            <h4 className="text-base font-semibold text-foreground mb-3">Reviews</h4>
            <div className="space-y-3">
              {deckRatings.data.map((r) => (
                <div key={r.id} className="text-sm">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i <= r.rating ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground"}`}
                        />
                      ))}
                    </div>
                    <span className="text-sm text-muted-foreground font-medium">
                      {r.reviewerName ?? "Anonymous"}
                    </span>
                  </div>
                  {r.reviewText && (
                    <p className="mt-1 text-muted-foreground">{r.reviewText}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MarketplacePage() {
  usePageTitle("Community Decks");
  const { user } = useAuth();
  const [, navigate] = useLocation();

  // Filters
  const [examTag, setExamTag] = useState<string>("all");
  const [subjectTag, setSubjectTag] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [searchInput, setSearchInput] = useState("");

  // Detail drawer
  const [selectedDeck, setSelectedDeck] = useState<MarketplaceDeck | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Track cloned deck IDs in this session
  const [clonedIds, setClonedIds] = useState<Set<number>>(new Set());
  const utils = trpc.useUtils();

  // Build query input — subject tag doubles as a search filter
  const activeSubjectTag = searchInput.trim() || (subjectTag.trim() || undefined);

  const { data: decks, isLoading, refetch } = trpc.sharedDecks.browse.useQuery({
    examTag: examTag === "all" ? undefined : examTag,
    subjectTag: activeSubjectTag,
    sort,
    limit: 30,
    offset: 0,
  });

  const cloneMutation = trpc.sharedDecks.clone.useMutation({
    onSuccess: (_data: { newDeckId: number }, variables: { sharedDeckId: number }) => {
      toast.success("Deck cloned! Find it in My Decks.", {
        action: { label: "Go to My Decks", onClick: () => navigate("/my-decks") },
      });
      setClonedIds((prev) => new Set(prev).add(variables.sharedDeckId));
      utils.customDecks.list.invalidate();
      refetch();
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const handleClone = (deck: MarketplaceDeck) => {
    if (!user) return;
    cloneMutation.mutate({ sharedDeckId: deck.id });
  };

  const openDrawer = (deck: MarketplaceDeck) => {
    setSelectedDeck(deck);
    setDrawerOpen(true);
  };

  const EXAM_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
    { value: "all", label: "All" },
    { value: "mcat", label: "MCAT" },
    { value: "step1", label: "Step 1" },
    { value: "step2", label: "Step 2" },
    { value: "premed", label: "Pre-Med" },
    { value: "other", label: "Other" },
  ];

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Community Decks</h1>
          <p className="text-muted-foreground mt-1">
            Browse, clone, and rate community-created study decks.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by subject or topic…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          {/* Exam tag pills */}
          <div className="flex gap-1.5 flex-wrap">
            {EXAM_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setExamTag(opt.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  examTag === opt.value
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-transparent text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Sort */}
          <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
            <SelectTrigger className="w-40">
              <Filter className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="top">Top Rated</SelectItem>
              <SelectItem value="most_cloned">Most Cloned</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Deck Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="studola-card bg-card border border-border rounded-xl p-5 h-52 animate-pulse" />
            ))}
          </div>
        ) : !decks || decks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-display font-semibold text-foreground mb-1">No decks found</h3>
            <p className="text-muted-foreground text-base max-w-sm">
              {examTag !== "all" || searchInput
                ? "Try adjusting your filters."
                : "Be the first to share one! Go to My Decks and publish a deck to the community."}
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => navigate("/my-decks")}
            >
              Go to My Decks
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {decks.map((deck: MarketplaceDeck) => (
              <DeckCard
                key={deck.id}
                deck={deck as MarketplaceDeck}
                onClone={() => handleClone(deck as MarketplaceDeck)}
                onOpen={() => openDrawer(deck as MarketplaceDeck)}
                isCloning={cloneMutation.isPending && cloneMutation.variables?.sharedDeckId === deck.id}
                alreadyCloned={clonedIds.has(deck.id)}
                isLoggedIn={!!user}
              />
            ))}
          </div>
        )}
      </div>

      {/* Detail Drawer */}
      <DeckDetailDrawer
        deck={selectedDeck}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onClone={() => selectedDeck && handleClone(selectedDeck)}
        isCloning={cloneMutation.isPending && cloneMutation.variables?.sharedDeckId === selectedDeck?.id}
        alreadyCloned={selectedDeck ? clonedIds.has(selectedDeck.id) : false}
        isLoggedIn={!!user}
      />
    </AppLayout>
  );
}

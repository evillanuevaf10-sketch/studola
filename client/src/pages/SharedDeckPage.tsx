import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useParams, useLocation } from "wouter";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Download, User, Calendar, ArrowLeft, CheckCircle, Lock, Layers } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageTitle } from "@/hooks/usePageTitle";

// ─── Topic Deck View (existing behaviour) ────────────────────────────────────
function TopicDeckView({ token }: { token: string }) {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [imported, setImported] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const { data: deck, isLoading, error } = trpc.sharedDecks.getByToken.useQuery(
    { token },
    { retry: false }
  );

  const importDeck = trpc.sharedDecks.import.useMutation({
    onSuccess: () => { setImported(true); setImportError(null); },
    onError: (err) => { setImportError(err.message); },
  });

  const handleImport = () => {
    if (!user) { window.location.href = "/login"; return; }
    importDeck.mutate({ token });
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-16 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground animate-pulse">Loading deck...</div>
        </div>
      </AppLayout>
    );
  }

  if (error || !deck) {
    return (
      <AppLayout>
        <div className="container py-16 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto">
          <div className="w-20 h-20 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-6">
            <BookOpen className="w-10 h-10 text-red-300" />
          </div>
          <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-2">Deck Not Found</h2>
          <p className="text-muted-foreground mb-6">This share link may have expired or the deck was removed.</p>
          <Button variant="outline" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Go to Dashboard
          </Button>
        </div>
      </AppLayout>
    );
  }

  const createdDate = deck.createdAt
    ? new Date(deck.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : null;

  usePageTitle("Shared Deck");

  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl mx-auto">
        <button onClick={() => navigate("/dashboard")} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>
        <div className="studola-card bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-violet-500 to-blue-500 px-6 py-8 text-white">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge className="bg-white/20 text-white border-white/30 mb-3 text-xs">Shared Deck</Badge>
                <h1 className="text-3xl font-display font-bold tracking-tight mb-1">{deck.title}</h1>
                {deck.description && <p className="text-white/80 text-base">{deck.description}</p>}
              </div>
              <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                <BookOpen className="w-7 h-7 text-white" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-4 text-white/80 text-sm">
              {deck.creatorName && <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" />{deck.creatorName}</span>}
              {createdDate && <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />{createdDate}</span>}
              <span className="flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5" />{deck.cardCount} cards</span>
              {deck.importCount > 0 && <span className="flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />{deck.importCount} import{deck.importCount !== 1 ? "s" : ""}</span>}
            </div>
          </div>
          {deck.previewCards && deck.previewCards.length > 0 && (
            <div className="px-6 py-5 border-b border-border">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Preview ({deck.previewCards.length} of {deck.cardCount})</h2>
              <div className="space-y-3">
                {deck.previewCards.map((card, i) => (
                  <div key={i} className="bg-muted/50 rounded-xl studola-card p-6">
                    <p className="text-base font-medium text-foreground mb-1.5 line-clamp-2">{card.front}</p>
                    <p className="text-sm text-muted-foreground line-clamp-2">{card.back}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="px-6 py-5">
            {imported ? (
              <div className="flex flex-col items-center text-center py-4">
                <div className="w-14 h-14 rounded-full bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center mb-3">
                  <CheckCircle className="w-7 h-7 text-violet-500" />
                </div>
                <h3 className="font-semibold text-foreground mb-1">Deck Added to Your SRS Queue!</h3>
                <p className="text-base text-muted-foreground mb-4">All {deck.cardCount} cards are now in your spaced repetition review queue.</p>
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => navigate("/review")}>Start Reviewing</Button>
                  <Button onClick={() => navigate("/dashboard")}>Go to Dashboard</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-foreground">Add to Your Study Queue</h3>
                  <p className="text-base text-muted-foreground mt-0.5">Import all {deck.cardCount} cards into your spaced repetition queue.</p>
                  {importError && <p className="text-sm text-red-500 mt-1">{importError}</p>}
                </div>
                <Button onClick={handleImport} disabled={importDeck.isPending} className="shrink-0 bg-violet-600 hover:bg-violet-700 text-white">
                  {!user ? <><Lock className="w-4 h-4 mr-2" /> Sign in to Import</> : importDeck.isPending ? "Importing..." : <><Download className="w-4 h-4 mr-2" /> Import Deck</>}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

// ─── Custom Deck View ─────────────────────────────────────────────────────────
function CustomDeckView({ token }: { token: string }) {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [imported, setImported] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const { data: deck, isLoading, error } = trpc.customDecks.getSharedByToken.useQuery(
    { token },
    { retry: false }
  );

  const importDeck = trpc.customDecks.importByToken.useMutation({
    onSuccess: () => { setImported(true); setImportError(null); },
    onError: (err) => { setImportError(err.message); },
  });

  const handleImport = () => {
    if (!user) { window.location.href = "/login"; return; }
    importDeck.mutate({ token });
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-16 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground animate-pulse">Loading deck...</div>
        </div>
      </AppLayout>
    );
  }

  if (error || !deck) {
    return (
      <AppLayout>
        <div className="container py-16 flex flex-col items-center justify-center min-h-[60vh] text-center max-w-md mx-auto">
          <div className="w-20 h-20 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-6">
            <BookOpen className="w-10 h-10 text-red-300" />
          </div>
          <h2 className="text-xl font-display font-semibold tracking-tight text-foreground mb-2">Deck Not Found</h2>
          <p className="text-muted-foreground mb-6">This share link may have expired or the deck was removed.</p>
          <Button variant="outline" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Go to Dashboard
          </Button>
        </div>
      </AppLayout>
    );
  }

  const createdDate = deck.createdAt
    ? new Date(deck.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : null;

  usePageTitle(`${deck.title} — Shared Deck`);

  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl mx-auto">
        <button onClick={() => navigate("/my-decks")} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to My Decks
        </button>
        <div className="studola-card bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-blue-500 to-purple-500 px-6 py-8 text-white">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge className="bg-white/20 text-white border-white/30 mb-3 text-xs"><Layers className="w-3 h-3 mr-1" />Custom Deck</Badge>
                <h1 className="text-3xl font-display font-bold tracking-tight mb-1">{deck.title}</h1>
                {deck.description && <p className="text-white/80 text-base">{deck.description}</p>}
              </div>
              <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                <Layers className="w-7 h-7 text-white" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-4 text-white/80 text-sm">
              {deck.creatorName && <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" />{deck.creatorName}</span>}
              {createdDate && <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />{createdDate}</span>}
              <span className="flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5" />{deck.cardCount} cards</span>
              {deck.importCount > 0 && <span className="flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />{deck.importCount} import{deck.importCount !== 1 ? "s" : ""}</span>}
            </div>
          </div>
          {deck.previewCards && deck.previewCards.length > 0 && (
            <div className="px-6 py-5 border-b border-border">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Preview ({deck.previewCards.length} of {deck.cardCount})</h2>
              <div className="space-y-3">
                {deck.previewCards.map((card, i) => (
                  <div key={i} className="bg-muted/50 rounded-xl studola-card p-6">
                    <p className="text-base font-medium text-foreground mb-1.5 line-clamp-2">{card.front}</p>
                    <p className="text-sm text-muted-foreground line-clamp-2">{card.back}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="px-6 py-5">
            {imported ? (
              <div className="flex flex-col items-center text-center py-4">
                <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mb-3">
                  <CheckCircle className="w-7 h-7 text-blue-500" />
                </div>
                <h3 className="font-semibold text-foreground mb-1">Deck Added to My Decks!</h3>
                <p className="text-base text-muted-foreground mb-4">All {deck.cardCount} cards are now in your custom deck library with SRS scheduling.</p>
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => navigate("/my-decks")}>Go to My Decks</Button>
                  <Button onClick={() => navigate("/dashboard")}>Dashboard</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-foreground">Add to My Decks</h3>
                  <p className="text-base text-muted-foreground mt-0.5">Import all {deck.cardCount} cards into your custom deck library with spaced repetition.</p>
                  {importError && <p className="text-sm text-red-500 mt-1">{importError}</p>}
                </div>
                <Button onClick={handleImport} disabled={importDeck.isPending} className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white">
                  {!user ? <><Lock className="w-4 h-4 mr-2" /> Sign in to Import</> : importDeck.isPending ? "Importing..." : <><Download className="w-4 h-4 mr-2" /> Import Deck</>}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

// ─── Router: detect deck type by trying both endpoints ───────────────────────
export default function SharedDeckPage() {
  const params = useParams<{ token: string }>();

  const { data: customDeck, isLoading: customLoading } = trpc.customDecks.getSharedByToken.useQuery(
    { token: params.token },
    { retry: false }
  );

  const { data: topicDeck, isLoading: topicLoading } = trpc.sharedDecks.getByToken.useQuery(
    { token: params.token },
    { retry: false }
  );

  if (customLoading && topicLoading) {
    return (
      <AppLayout>
        <div className="container py-16 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground animate-pulse">Loading deck...</div>
        </div>
      </AppLayout>
    );
  }

  if (customDeck) {
    return <CustomDeckView token={params.token} />;
  }

  return <TopicDeckView token={params.token} />;
}

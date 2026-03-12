import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useState, useDeferredValue } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, BookOpen } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function FlashcardSearchPage() {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const { data: results, isLoading, isFetching } = trpc.flashcards.search.useQuery(
    { query: deferredQuery },
    { enabled: deferredQuery.trim().length >= 2 }
  );

  const [flippedId, setFlippedId] = useState<number | null>(null);

  usePageTitle("Search Flashcards");
  return (
    <AppLayout>
      <div className="container py-6 max-w-3xl">
        <div className="mb-6">
          <h1 className="text-3xl font-display font-bold tracking-tight mb-1">Flashcard Search</h1>
          <p className="text-muted-foreground text-base">Search across all flashcards by keyword</p>
        </div>

        {/* Search input */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search flashcards..."
            className="pl-9"
            autoFocus
          />
        </div>

        {/* Results */}
        {deferredQuery.trim().length < 2 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Search className="w-10 h-10 text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Type at least 2 characters to search</p>
          </div>
        ) : isLoading || isFetching ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />)}
          </div>
        ) : results && results.length > 0 ? (
          <div className="space-y-3">
            <p className="text-base text-muted-foreground mb-2">{results.length} result{results.length !== 1 ? "s" : ""} for &ldquo;{deferredQuery}&rdquo;</p>
            {results.map((card) => (
              <div
                key={card.id}
                className="studola-card border rounded-xl p-6 bg-card hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => setFlippedId(flippedId === card.id ? null : card.id)}
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Badge variant="secondary" className="text-xs">{card.subjectName}</Badge>
                      <span className="text-sm text-muted-foreground">{card.topicName}</span>
                    </div>
                    {card.frontImageUrl && <img src={card.frontImageUrl} alt="" className="h-16 rounded-lg object-cover mb-2 border" />}
                    <p className="font-medium text-base">{card.front}</p>
                    {flippedId === card.id && (
                      <div className="mt-3 pt-3 border-t">
                        {card.backImageUrl && <img src={card.backImageUrl} alt="" className="h-16 rounded-lg object-cover mb-2 border" />}
                        <p className="text-base text-muted-foreground">{card.back}</p>
                        {card.hint && <p className="text-sm text-muted-foreground italic mt-1">Hint: {card.hint}</p>}
                      </div>
                    )}
                  </div>
                  <span className="text-sm text-muted-foreground shrink-0 mt-0.5">{flippedId === card.id ? "Hide" : "Show answer"}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <BookOpen className="w-10 h-10 text-muted-foreground mb-3" />
            <p className="font-medium mb-1">No results found</p>
            <p className="text-muted-foreground text-base">Try a different search term</p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Trophy, Flame, Star, Medal } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LeaderboardPage() {
  const { user } = useAuth();
  const { data: leaderboard, isLoading } = trpc.gamification.leaderboard.useQuery();

  const medalColors = ["text-yellow-400", "text-gray-400", "text-amber-600"];
  const medalBgs = ["bg-yellow-400/10", "bg-gray-400/10", "bg-amber-600/10"];

  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl mx-auto">
        <div className="mb-8 text-center">
          <div className="w-16 h-16 rounded-full bg-yellow-400/20 flex items-center justify-center mx-auto mb-4">
            <Trophy className="w-8 h-8 text-yellow-400" />
          </div>
          <h1 className="text-3xl font-display font-bold text-foreground">Leaderboard</h1>
          <p className="text-muted-foreground mt-1">Top students ranked by XP earned</p>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {leaderboard?.map((entry, index) => {
              const isCurrentUser = entry.name === user?.name;
              const rank = index + 1;
              const isTop3 = rank <= 3;

              return (
                <div
                  key={entry.id}
                  className={cn(
                    "flex items-center gap-4 rounded-xl border px-5 py-4 transition-all",
                    isCurrentUser ? "border-primary/40 bg-primary/10" : "border-border bg-card",
                    isTop3 && !isCurrentUser && "border-border"
                  )}
                >
                  {/* Rank */}
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-display font-bold", isTop3 ? medalBgs[rank - 1] : "bg-muted")}>
                    {isTop3 ? (
                      <Medal className={cn("w-5 h-5", medalColors[rank - 1])} />
                    ) : (
                      <span className="text-sm text-muted-foreground">{rank}</span>
                    )}
                  </div>

                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-primary">{(entry.name || "?")[0].toUpperCase()}</span>
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground truncate">{entry.name || "Anonymous"}</span>
                      {isCurrentUser && <span className="text-xs text-primary font-medium">(You)</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-muted-foreground">Level {entry.level}</span>
                      {(entry.streakDays || 0) > 0 && (
                        <span className="flex items-center gap-1 text-xs text-orange-400">
                          <Flame className="w-3 h-3" /> {entry.streakDays}d
                        </span>
                      )}
                    </div>
                  </div>

                  {/* XP */}
                  <div className="flex items-center gap-1.5 text-yellow-400 flex-shrink-0">
                    <Star className="w-4 h-4" />
                    <span className="font-display font-bold text-sm">{entry.xp?.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}

            {(!leaderboard || leaderboard.length === 0) && (
              <div className="text-center py-16 text-muted-foreground">
                <Trophy className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>No rankings yet. Be the first to earn XP!</p>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

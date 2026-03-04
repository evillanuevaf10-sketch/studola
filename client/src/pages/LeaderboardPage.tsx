import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Trophy, Flame, Star, Medal } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LeaderboardPage() {
  const { user } = useAuth();
  const { data: leaderboard, isLoading } = trpc.gamification.leaderboard.useQuery();

  const medalColors = ["text-yellow-400", "text-slate-300", "text-amber-600"];
  const medalBgs   = ["bg-yellow-400/15 border border-yellow-400/30", "bg-slate-400/15 border border-slate-400/30", "bg-amber-600/15 border border-amber-600/30"];

  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl mx-auto">
        <div className="mb-8 text-center">
          <div className="w-16 h-16 rounded-full bg-yellow-400/15 border border-yellow-400/30 flex items-center justify-center mx-auto mb-4">
            <Trophy className="w-8 h-8 text-yellow-400" />
          </div>
          <h1 className="text-3xl font-black gradient-text">Leaderboard</h1>
          <p className="text-muted-foreground mt-1 text-sm">Top students ranked by XP earned</p>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-16 rounded-2xl bg-secondary/60 animate-pulse" />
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
                    "flex items-center gap-4 rounded-2xl border px-5 py-4 transition-all",
                    isCurrentUser
                      ? "border-purple-500/50 bg-purple-500/10"
                      : "glass-card"
                  )}
                >
                  {/* Rank */}
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-black", isTop3 ? medalBgs[rank - 1] : "bg-secondary")}>
                    {isTop3 ? (
                      <Medal className={cn("w-5 h-5", medalColors[rank - 1])} />
                    ) : (
                      <span className="text-sm text-muted-foreground">{rank}</span>
                    )}
                  </div>

                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full btn-gradient flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-white">{(entry.name || "?")[0].toUpperCase()}</span>
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground truncate">{entry.name || "Anonymous"}</span>
                      {isCurrentUser && (
                        <span className="text-xs text-purple-400 font-semibold px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30">
                          You
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-muted-foreground">Level {entry.level}</span>
                      {(entry.streakDays || 0) > 0 && (
                        <span className="flex items-center gap-1 text-xs text-orange-400 font-semibold">
                          <Flame className="w-3 h-3" /> {entry.streakDays}d
                        </span>
                      )}
                    </div>
                  </div>

                  {/* XP */}
                  <div className="flex items-center gap-1.5 text-yellow-400 flex-shrink-0">
                    <Star className="w-4 h-4" />
                    <span className="font-black text-sm">{entry.xp?.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}

            {(!leaderboard || leaderboard.length === 0) && (
              <div className="text-center py-16 text-muted-foreground glass-card">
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

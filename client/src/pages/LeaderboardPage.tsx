import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Trophy, Flame, Star, Medal } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LeaderboardPage() {
  const { user } = useAuth();
  const { data: leaderboard, isLoading } = trpc.gamification.leaderboard.useQuery();

  const medalColors = ["text-amber-500", "text-slate-400", "text-amber-700"];
  const medalBgs = [
    "bg-amber-50 border border-amber-300",
    "bg-slate-100 border border-slate-300",
    "bg-orange-50 border border-orange-300",
  ];

  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl mx-auto">
        <div className="mb-8 text-center">
          <div className="w-16 h-16 rounded-full bg-amber-50 border-2 border-amber-300 flex items-center justify-center mx-auto mb-4">
            <Trophy className="w-8 h-8 text-amber-500" />
          </div>
          <h1 className="text-3xl font-display font-800 text-foreground">Leaderboard</h1>
          <p className="text-muted-foreground mt-1 text-sm">Top students ranked by XP earned</p>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-16 rounded-2xl bg-slate-100 animate-pulse" />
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
                    "flex items-center gap-4 rounded-2xl border px-5 py-4 transition-all shadow-sm",
                    isCurrentUser
                      ? "border-teal-300 bg-teal-50"
                      : "bg-white border-border hover:border-slate-300"
                  )}
                >
                  {/* Rank */}
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-bold",
                    isTop3 ? medalBgs[rank - 1] : "bg-slate-100 border border-slate-200"
                  )}>
                    {isTop3 ? (
                      <Medal className={cn("w-5 h-5", medalColors[rank - 1])} />
                    ) : (
                      <span className="text-sm text-muted-foreground">{rank}</span>
                    )}
                  </div>

                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-white">{(entry.name || "?")[0].toUpperCase()}</span>
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground truncate">{entry.name || "Anonymous"}</span>
                      {isCurrentUser && (
                        <span className="text-xs text-teal-700 font-semibold px-2 py-0.5 rounded-full bg-teal-100 border border-teal-200">
                          You
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-muted-foreground">Level {entry.level}</span>
                      {(entry.streakDays || 0) > 0 && (
                        <span className="flex items-center gap-1 text-xs text-orange-500 font-semibold">
                          <Flame className="w-3 h-3" /> {entry.streakDays}d
                        </span>
                      )}
                    </div>
                  </div>

                  {/* XP */}
                  <div className="flex items-center gap-1.5 text-amber-500 flex-shrink-0">
                    <Star className="w-4 h-4" />
                    <span className="font-bold text-sm">{entry.xp?.toLocaleString()}</span>
                  </div>
                </div>
              );
            })}

            {(!leaderboard || leaderboard.length === 0) && (
              <div className="text-center py-16 text-muted-foreground bg-white border border-dashed border-border rounded-2xl">
                <Trophy className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p>No rankings yet. Be the first to earn XP!</p>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

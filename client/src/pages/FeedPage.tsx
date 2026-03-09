import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Flame, Dumbbell, Brain, Zap, Trophy, BookOpen, Star, Users, Target } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";

const ACTIVITY_LABELS: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  quiz_completed: { label: "completed a quiz", icon: <BookOpen className="w-4 h-4" />, color: "text-blue-400" },
  flashcard_completed: { label: "studied flashcards", icon: <Star className="w-4 h-4" />, color: "text-yellow-400" },
  battle_won: { label: "won a study battle", icon: <Trophy className="w-4 h-4" />, color: "text-amber-400" },
  boss_battle_completed: { label: "completed a Boss Battle", icon: <Zap className="w-4 h-4" />, color: "text-purple-400" },
  badge_earned: { label: "earned a badge", icon: <Star className="w-4 h-4" />, color: "text-green-400" },
  spin_wheel: { label: "spun the wheel", icon: <Target className="w-4 h-4" />, color: "text-pink-400" },
  group_challenge_submitted: { label: "submitted a group challenge", icon: <Users className="w-4 h-4" />, color: "text-violet-300" },
  daily_challenge_completed: { label: "completed the daily challenge", icon: <Flame className="w-4 h-4" />, color: "text-orange-400" },
};

const KUDO_EMOJIS = [
  { key: "fire" as const, emoji: "🔥", label: "Fire" },
  { key: "strong" as const, emoji: "💪", label: "Strong" },
  { key: "brain" as const, emoji: "🧠", label: "Brain" },
];

function timeAgo(date: Date | string) {
  const d = new Date(date);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function getActivityDetail(type: string, payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const p = payload as Record<string, unknown>;
  if (type === "quiz_completed" && p.score !== undefined && p.total !== undefined) {
    return `${p.score}/${p.total} correct`;
  }
  if (type === "flashcard_completed" && p.count !== undefined) {
    return `${p.count} cards`;
  }
  if (type === "spin_wheel" && p.score !== undefined && p.total !== undefined) {
    return `${p.score}/${p.total} correct`;
  }
  if (type === "badge_earned" && p.badgeName) {
    return `"${p.badgeName}"`;
  }
  if (type === "boss_battle_completed" && p.score !== undefined) {
    return `Score: ${p.score}`;
  }
  return "";
}

export default function FeedPage() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: feedItems = [], isLoading } = trpc.feed.list.useQuery({ limit: 40 });

  const givekudo = trpc.feed.giveKudo.useMutation({
    onMutate: async ({ activityId, reaction }) => {
      await utils.feed.list.cancel();
      const prev = utils.feed.list.getData({ limit: 40 });
      utils.feed.list.setData({ limit: 40 }, (old) =>
        old?.map(item => {
          if (item.id !== activityId) return item;
          const k = { fire: item.kudos.fire, strong: item.kudos.strong, brain: item.kudos.brain, myReaction: item.kudos.myReaction };
          const wasMyReaction = k.myReaction === reaction;
          if (wasMyReaction) {
            k[reaction] = Math.max(0, k[reaction] - 1);
            k.myReaction = null;
          } else {
            if (k.myReaction === "fire" || k.myReaction === "strong" || k.myReaction === "brain") {
              k[k.myReaction] = Math.max(0, k[k.myReaction] - 1);
            }
            k[reaction] = k[reaction] + 1;
            k.myReaction = reaction;
          }
          return { ...item, kudos: k };
        })
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) utils.feed.list.setData({ limit: 40 }, ctx.prev);
    },
    onSettled: () => utils.feed.list.invalidate(),
  });
  usePageTitle("Activity Feed");

  if (isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900">
          <div className="max-w-xl mx-auto px-4 py-8 space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white/5 animate-pulse" />
          ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900">
      <div className="max-w-xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-display font-bold tracking-tight text-white">Study Feed</h1>
          <p className="text-white/50 text-base mt-1">Activity from people you follow</p>
        </div>

        {feedItems.length === 0 && (
          <Card className="bg-white/5 border-white/10">
            <CardContent className="py-12 text-center">
              <Users className="w-12 h-12 text-white/20 mx-auto mb-3" />
              <p className="text-white/60 font-medium">Nothing here yet</p>
              <p className="text-white/40 text-base mt-1">Follow other students on the Leaderboard to see their activity here.</p>
              <Button variant="outline" className="mt-4" onClick={() => navigate("/leaderboard")}>
                Browse Leaderboard
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="space-y-3">
          {feedItems.map((item) => {
            const meta = ACTIVITY_LABELS[item.type] ?? { label: item.type.replace(/_/g, " "), icon: <Star className="w-4 h-4" />, color: "text-white/60" };
            const detail = getActivityDetail(item.type, item.payload);
            const totalKudos = (item.kudos.fire ?? 0) + (item.kudos.strong ?? 0) + (item.kudos.brain ?? 0);

            return (
              <Card key={item.id} className="bg-white/5 border-white/10 hover:bg-white/8 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <button onClick={() => navigate(`/u/${item.userId}`)}>
                      <Avatar className="w-10 h-10 flex-shrink-0">
                        <AvatarImage src={item.userAvatarUrl ?? undefined} />
                        <AvatarFallback className="bg-purple-600 text-white text-sm">
                          {(item.userName ?? "?")[0]?.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => navigate(`/u/${item.userId}`)}
                          className="font-semibold text-white hover:text-purple-300 transition-colors text-sm"
                        >
                          {item.userName ?? item.userUsername}
                        </button>
                        <span className={`flex items-center gap-1 text-sm ${meta.color}`}>
                          {meta.icon}
                          {meta.label}
                        </span>
                        {detail && (
                          <Badge variant="outline" className="text-xs border-white/20 text-white/60">
                            {detail}
                          </Badge>
                        )}
                      </div>
                      <p className="text-white/40 text-sm mt-0.5">{timeAgo(item.createdAt)}</p>

                      {/* Kudo reactions */}
                      <div className="flex items-center gap-2 mt-3">
                        {KUDO_EMOJIS.map(({ key, emoji, label }) => {
                          const count = item.kudos[key] ?? 0;
                          const isActive = item.kudos.myReaction === key;
                          return (
                            <button
                              key={key}
                              onClick={() => givekudo.mutate({ activityId: item.id, reaction: key })}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-all border ${
                                isActive
                                  ? "bg-purple-600/30 border-purple-500 text-purple-300"
                                  : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:border-white/20"
                              }`}
                              title={label}
                            >
                              <span>{emoji}</span>
                              {count > 0 && <span>{count}</span>}
                            </button>
                          );
                        })}
                        {totalKudos > 0 && (
                          <span className="text-white/30 text-xs ml-1">{totalKudos} reaction{totalKudos !== 1 ? "s" : ""}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
      </div>
    </AppLayout>
  );
}

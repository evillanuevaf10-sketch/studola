import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Trophy, Flame, Star, Medal, Zap, Swords, Search, X, PartyPopper, Crown, Users, Brain, BookOpen, Handshake } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";

type Tab = "weekly" | "alltime" | "friends" | "groups" | "feynman" | "passages";

function getTier(xp: number): { name: string; color: string; bg: string; border: string } {
  if (xp >= 5000) return { name: "Diamond", color: "text-violet-400", bg: "bg-violet-50 dark:bg-violet-900/20", border: "border-violet-300 dark:border-violet-700" };
  if (xp >= 2000) return { name: "Gold",    color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-900/20", border: "border-amber-300 dark:border-amber-700" };
  if (xp >= 500)  return { name: "Silver",  color: "text-slate-500", bg: "bg-slate-100 dark:bg-slate-800/50", border: "border-slate-300 dark:border-slate-700" };
  return              { name: "Bronze",  color: "text-orange-700", bg: "bg-orange-50 dark:bg-orange-900/20", border: "border-orange-300 dark:border-orange-700" };
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("weekly");
  const [, navigate] = useLocation();

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  usePageTitle("Leaderboard");
  useEffect(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => setSearchQuery(searchInput.trim()), 300);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [searchInput]);

  const { data: allTime, isLoading: loadingAll } = trpc.gamification.leaderboard.useQuery(undefined, { staleTime: 0 });
  const { data: feynmanLb, isLoading: loadingFeynman } = trpc.gamification.feynmanLeaderboard.useQuery(undefined, { enabled: tab === "feynman" });
  const { data: hardestPassages, isLoading: loadingPassages } = trpc.passageLeaderboard.hardest.useQuery(undefined, { enabled: tab === "passages" });
  const { data: groupsLb, isLoading: loadingGroups } = trpc.groupsLeaderboard.list.useQuery(
    undefined,
    { enabled: tab === "groups" }
  );
  const { data: weekly, isLoading: loadingWeekly } = trpc.gamification.weeklyLeaderboard.useQuery(undefined, { staleTime: 0 });
  const { data: friends, isLoading: loadingFriends } = trpc.gamification.friendsLeaderboard.useQuery(
    undefined,
    { enabled: !!user }
  );
  const { data: searchResults, isLoading: loadingSearch } = trpc.gamification.searchUsers.useQuery(
    { query: searchQuery },
    { enabled: searchQuery.length >= 1 }
  );

  const { data: suggestions } = trpc.social.followSuggestions.useQuery(
    undefined,
    { enabled: !!user && tab === "friends" }
  );

  const { data: seasonEnd } = trpc.leaderboard.getSeasonEnd.useQuery(undefined, { refetchOnWindowFocus: false });
  const [showCeremony, setShowCeremony] = useState(false);
  useEffect(() => {
    if (!seasonEnd) return;
    const s = seasonEnd as any;
    if (s.daysLeft <= 2 && s.daysLeft >= 0) {
      const key = `ceremony-dismissed-${s.resetDate}`;
      if (!sessionStorage.getItem(key)) setShowCeremony(true);
    }
  }, [seasonEnd]);
  const dismissCeremony = () => {
    if (seasonEnd) sessionStorage.setItem(`ceremony-dismissed-${(seasonEnd as any).resetDate}`, "1");
    setShowCeremony(false);
  };

  const isSearching = searchQuery.length >= 1;
  const isLoading = isSearching ? loadingSearch : (tab === "weekly" ? loadingWeekly : tab === "friends" ? loadingFriends : loadingAll);
  const leaderboard = isSearching ? searchResults : (tab === "weekly" ? weekly : tab === "friends" ? friends : allTime);

  const medalColors = ["text-amber-500", "text-slate-400", "text-amber-700 dark:text-amber-400"];
  const medalBgs = [
    "bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700",
    "bg-muted/50 dark:bg-muted/30 border border-border",
    "bg-orange-50 dark:bg-orange-900/20 border border-orange-300 dark:border-orange-700",
  ];

  return (
    <AppLayout>
      {/* Monthly Ceremony Modal */}
      {showCeremony && seasonEnd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="glass-card shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="bg-gradient-to-br from-amber-400 to-orange-500 p-8 text-center">
              <PartyPopper className="w-16 h-16 text-white mx-auto mb-3" />
              <h2 className="text-2xl font-display font-black tracking-tight text-white mb-1">Season Ending Soon!</h2>
              <p className="text-white/80 text-base">
                {(seasonEnd as any).daysLeft === 0 ? "Today is the last day!" : `${(seasonEnd as any).daysLeft} day${(seasonEnd as any).daysLeft !== 1 ? "s" : ""} left`}
              </p>
            </div>
            <div className="p-6">
              <p className="text-base text-muted-foreground text-center mb-4">
                The weekly leaderboard resets on <strong>{new Date((seasonEnd as any).resetDate).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</strong>. Push hard to lock in your rank!
              </p>
              {weekly && weekly.length > 0 && (
                <div className="space-y-2 mb-4">
                  {weekly.slice(0, 3).map((entry, i) => (
                    <div key={entry.id} className="flex items-center gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl px-3 py-2">
                      <Crown className={cn("w-4 h-4", i === 0 ? "text-amber-500" : i === 1 ? "text-slate-400" : "text-orange-600 dark:text-orange-400")} />
                      <span className="flex-1 text-base font-semibold text-foreground truncate">{entry.name}</span>
                      <span className="text-xs font-bold text-amber-600 dark:text-amber-400">{((entry as any).weeklyXp ?? 0).toLocaleString()} XP</span>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={dismissCeremony} className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl transition-colors">
                Let's go!
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="container py-8 max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-700 flex items-center justify-center mx-auto mb-4">
            <Trophy className="w-8 h-8 text-amber-500" />
          </div>
          <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Leaderboard</h1>
          <p className="text-muted-foreground mt-1 text-base">Compete with fellow students. Resets every Monday.</p>
        </div>

        {/* Search Bar */}
        <div className="relative mb-5">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name or @username…"
            className="studola-card w-full pl-10 pr-9 py-2.5 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
          />
          {searchInput && (
            <button
              onClick={() => { setSearchInput(""); setSearchQuery(""); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* League Tier Legend */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
          {[
            { name: "Bronze", xp: "0–499 XP", color: "text-orange-700", bg: "bg-orange-50 dark:bg-orange-900/20", border: "border-orange-200 dark:border-orange-700" },
            { name: "Silver", xp: "500–1999 XP", color: "text-slate-500", bg: "bg-slate-100 dark:bg-slate-800/50", border: "border-slate-300 dark:border-slate-700" },
            { name: "Gold",   xp: "2000–4999 XP", color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-900/20", border: "border-amber-300 dark:border-amber-700" },
            { name: "Diamond", xp: "5000+ XP", color: "text-violet-400", bg: "bg-violet-50 dark:bg-violet-900/20", border: "border-violet-300 dark:border-violet-700" },
          ].map((tier) => (
            <div key={tier.name} className={cn("rounded-xl studola-card p-2 text-center border", tier.bg, tier.border)}>
              <div className={cn("text-xs font-bold", tier.color)}>{tier.name}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">{tier.xp}</div>
            </div>
          ))}
        </div>

        {/* Search results label */}
        {isSearching && (
          <p className="text-sm text-muted-foreground mb-3">
            {isLoading ? "Searching…" : `${leaderboard?.length ?? 0} result${leaderboard?.length !== 1 ? "s" : ""} for "${searchQuery}"`}
          </p>
        )}

        {/* Tabs — hidden while searching */}
        {!isSearching && (
        <div className="flex bg-muted/50 dark:bg-muted/30 rounded-xl studola-card p-1 mb-6">
          <button
            onClick={() => setTab("weekly")}
            className={cn(
              "flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
              tab === "weekly" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Zap className="w-3.5 h-3.5 inline mr-1.5" />
            This Week
          </button>
          <button
            onClick={() => setTab("alltime")}
            className={cn(
              "flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
              tab === "alltime" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Trophy className="w-3.5 h-3.5 inline mr-1.5" />
            All Time
          </button>
          {user && (
            <button
              onClick={() => setTab("friends")}
              className={cn(
                "flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
                tab === "friends" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Users className="w-3.5 h-3.5 inline mr-1.5" />
              Friends
            </button>
          )}
          <button
            onClick={() => setTab("groups")}
            className={cn(
              "flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
              tab === "groups" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Trophy className="w-3.5 h-3.5 inline mr-1.5" />
            Groups
          </button>
          <button
            onClick={() => setTab("feynman")}
            className={cn(
              "flex-1 py-2 rounded-lg text-sm font-semibold transition-all",
              tab === "feynman" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Brain className="w-3.5 h-3.5 inline mr-1.5" />
            Feynman
          </button>
          <button
            onClick={() => setTab("passages")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
              tab === "passages" ? "bg-card shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <BookOpen className="w-3.5 h-3.5 inline mr-1.5" />Passages
          </button>
        </div>
        )}
        {!isSearching && tab === "friends" && !loadingFriends && (!friends || friends.length <= 1) && (
          <div className="mb-6">
            <div className="text-center py-6 px-6 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl studola-card mb-4">
              <p className="text-base font-semibold text-violet-700 dark:text-violet-300 mb-1">No friends yet</p>
              <p className="text-sm text-violet-600 dark:text-violet-400">Follow classmates to compete on a private leaderboard.</p>
            </div>
            {suggestions && suggestions.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">People you might know</p>
                <div className="space-y-2">
                  {suggestions.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => navigate(`/u/${s.username ?? s.id}`)}
                      className="studola-card w-full flex items-center gap-3 bg-card border border-border rounded-xl p-3 hover:border-primary/30 hover:shadow-sm transition-all text-left"
                    >
                      <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800/50 border border-border flex items-center justify-center text-sm font-semibold flex-shrink-0">
                        {(s.name ?? "?").charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-base font-semibold text-foreground truncate">{s.name}</p>
                        {s.username && <p className="text-sm text-muted-foreground">@{s.username}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-0.5">
                        <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">{(s.xp ?? 0).toLocaleString()} XP</span>
                        <span className="text-[10px] text-primary bg-primary/10 border border-primary/20 rounded-full px-2 py-0.5">Follow</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* List */}
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {leaderboard?.map((entry, index) => {
              const isCurrentUser = entry.name === user?.name;
              const rank = index + 1;
              const isTop3 = rank <= 3;
              const xpForTier = tab === "weekly" ? (entry as { weeklyXp?: number }).weeklyXp ?? 0 : (entry as { xp?: number }).xp ?? 0;
              const tier = getTier(xpForTier);

              return (
                <div
                  key={entry.id}
                  onClick={() => navigate(`/u/${(entry as any).username || entry.id}`)}
                  className={cn(
                    "flex items-center gap-5 rounded-xl studola-card border px-5 py-4 transition-all shadow-sm cursor-pointer hover:shadow-md",
                    isCurrentUser ? "border-primary/30 bg-primary/5" : "bg-card border-border hover:border-slate-300 dark:border-slate-700"
                  )}
                >
                  {/* Rank */}
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-bold",
                    isTop3 ? medalBgs[rank - 1] : "bg-muted/50 border border-border"
                  )}>
                    {isTop3 ? (
                      <Medal className={cn("w-5 h-5", medalColors[rank - 1])} />
                    ) : (
                      <span className="text-base text-muted-foreground">{rank}</span>
                    )}
                  </div>

                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800/50 border border-border flex items-center justify-center flex-shrink-0">
                    <span className="text-base font-semibold text-foreground">{(entry.name || "?")[0].toUpperCase()}</span>
                  </div>

                  {/* Name + Tier */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-foreground truncate">{entry.name || "Anonymous"}</span>
                      {isCurrentUser && (
                        <span className="text-xs text-primary font-semibold px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20">You</span>
                      )}
                      <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full border", tier.color, tier.bg, tier.border)}>
                        {tier.name}
                      </span>
                      {tab === "friends" && !isCurrentUser && (entry as { isMutual?: boolean }).isMutual && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 text-violet-600 dark:text-violet-400">
                          <Handshake className="w-3 h-3 inline mr-0.5" /> Mutual
                        </span>
                      )}
                      {(entry as { instagramHandle?: string | null }).instagramHandle && (
                        <a
                          href={`https://instagram.com/${(entry as { instagramHandle?: string | null }).instagramHandle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border border-pink-200 dark:border-pink-700 bg-pink-50 dark:bg-pink-900/20 text-pink-600 hover:bg-pink-100 transition-colors"
                        >
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                          </svg>
                          @{(entry as { instagramHandle?: string | null }).instagramHandle}
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-sm text-muted-foreground">Level {entry.level}</span>
                      {(entry.streakDays || 0) > 0 && (
                        <span className="flex items-center gap-1 text-xs text-orange-500 font-semibold">
                          <Flame className="w-3 h-3" /> {entry.streakDays}d
                        </span>
                      )}
                    </div>
                  </div>

                  {/* XP + Challenge */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <div className="flex items-center gap-1.5 text-amber-500">
                      <Star className="w-4 h-4" />
                      <span className="font-bold text-sm">
                        {tab === "weekly"
                          ? ((entry as { weeklyXp?: number }).weeklyXp ?? 0).toLocaleString()
                          : ((entry as { xp?: number }).xp ?? 0).toLocaleString()}
                      </span>
                    </div>
                    {!isCurrentUser && (
                      <button
                        onClick={() => navigate(`/battles?challenge=${encodeURIComponent(entry.name || "")}`)}
                        title={`Challenge ${entry.name}`}
                        className="p-1.5 rounded-lg border border-red-200 dark:border-red-700 text-red-500 hover:bg-red-50 dark:bg-red-900/20 hover:border-red-400 transition-all"
                      >
                        <Swords className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {(!leaderboard || leaderboard.length === 0) && tab !== "friends" && tab !== "groups" && (
              <div className="text-center py-16 text-muted-foreground bg-card border border-dashed border-border rounded-xl studola-card">
                <Trophy className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="font-semibold text-foreground mb-1">No rankings yet</p>
                <p className="text-base mb-4">Complete quizzes and flashcards to earn XP and appear here.</p>
                <button
                  onClick={() => navigate("/exam/mcat")}
                  className="px-4 py-2 rounded-xl studola-card bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
                >
                  Start Studying
                </button>
              </div>
            )}
          </div>
        )}

        {/* Groups Leaderboard Tab */}
        {!isSearching && tab === "groups" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground text-center mb-4">Groups ranked by total XP earned by all members</p>
            {loadingGroups ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" /></div>
            ) : (!groupsLb || groupsLb.length === 0) ? (
              <div className="text-center py-16 text-muted-foreground bg-card border border-dashed border-border rounded-xl studola-card">
                <Trophy className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="font-semibold text-foreground mb-1">No groups yet</p>
                <p className="text-base mb-4">Create or join a study group to compete together.</p>
                <button
                  onClick={() => navigate("/groups")}
                  className="px-4 py-2 rounded-xl studola-card bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
                >
                  Browse Study Groups
                </button>
              </div>
            ) : groupsLb.map((g, idx) => (
              <div key={g.groupId} className={cn(
                "flex items-center gap-3 p-5 rounded-xl studola-card border transition-all",
                idx === 0 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700" : idx === 1 ? "bg-slate-100 dark:bg-slate-800/50 border-slate-300 dark:border-slate-700" : idx === 2 ? "bg-orange-50 dark:bg-orange-900/20 border-orange-300 dark:border-orange-700" : "bg-card border-border"
              )}>
                <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-sm font-black",
                  idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-slate-400 text-white" : idx === 2 ? "bg-orange-500 text-white" : "bg-muted/50 dark:bg-muted/30 text-muted-foreground"
                )}>{idx + 1}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-base text-foreground truncate">{g.name}</p>
                  <p className="text-sm text-muted-foreground">{Number(g.memberCount)} member{Number(g.memberCount) !== 1 ? "s" : ""}</p>
                </div>
                <div className="text-right">
                  <p className="font-black text-sm text-violet-600 dark:text-violet-400">{Number(g.totalXp).toLocaleString()} XP</p>
                  {idx < 3 && <Medal className={cn("w-4 h-4 inline", idx === 0 ? "text-amber-500" : idx === 1 ? "text-slate-400" : "text-orange-500")} />}
                </div>
              </div>
            ))}
          </div>
        )}
        {/* Passage Difficulty Leaderboard Tab */}
        {!isSearching && tab === "passages" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground text-center mb-4">Passages ranked hardest by community difficulty ratings</p>
            {loadingPassages ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" /></div>
            ) : (!hardestPassages || hardestPassages.length === 0) ? (
              <div className="text-center py-16 text-muted-foreground bg-card border border-dashed border-border rounded-xl studola-card">
                <BookOpen className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="font-semibold text-foreground mb-1">No passage ratings yet</p>
                <p className="text-base">Rate passages after completing them to build this leaderboard.</p>
              </div>
            ) : hardestPassages.map((p, idx) => {
              const total = Number(p.totalRatings);
              const hardPct = total > 0 ? Math.round((Number(p.hardCount) / total) * 100) : 0;
              return (
                <div key={p.passageId} className="studola-card flex items-center gap-3 p-5 rounded-xl border bg-card border-border">
                  <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-sm font-black flex-shrink-0",
                    idx === 0 ? "bg-red-500 text-white" : idx === 1 ? "bg-orange-500 text-white" : idx === 2 ? "bg-amber-500 text-white" : "bg-muted/50 dark:bg-muted/30 text-muted-foreground"
                  )}>{idx + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-base text-foreground">Passage #{p.passageId}</p>
                    <p className="text-sm text-muted-foreground">{p.topicName} · {total} rating{total !== 1 ? "s" : ""}</p>
                    <div className="mt-1.5 flex gap-1 items-center">
                      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full bg-red-400 rounded-full" style={{ width: `${hardPct}%` }} />
                      </div>
                      <span className="text-[10px] text-red-400 font-semibold flex-shrink-0">{hardPct}% hard</span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="flex gap-1 text-[10px] font-medium">
                      <span className="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400">{p.hardCount}H</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">{p.mediumCount}M</span>
                      <span className="px-1.5 py-0.5 rounded bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400">{p.easyCount}E</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {/* Feynman Leaderboard Tab */}
        {!isSearching && tab === "feynman" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground text-center mb-4">Ranked by average AI score across all Feynman teaching attempts</p>
            {loadingFeynman ? (
              <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" /></div>
            ) : (!feynmanLb || feynmanLb.length === 0) ? (
              <div className="text-center py-16 text-muted-foreground bg-card border border-dashed border-border rounded-xl studola-card">
                <Brain className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="font-semibold text-foreground mb-1">No Feynman attempts yet</p>
                <p className="text-base mb-4">Use Feynman Mode to teach concepts back and earn a score.</p>
                <button
                  onClick={() => navigate("/feynman-home")}
                  className="px-4 py-2 rounded-xl studola-card bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 transition-colors"
                >
                  Try Feynman Mode
                </button>
              </div>
            ) : feynmanLb.map((entry, idx) => {
              const isCurrentUser = user && entry.name === user.name;
              return (
                <div key={entry.userId} className={cn(
                  "flex items-center gap-3 p-5 rounded-xl studola-card border transition-all",
                  isCurrentUser ? "bg-violet-50 dark:bg-violet-900/20 border-violet-300 dark:border-violet-700 ring-1 ring-violet-400" :
                  idx === 0 ? "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700" : idx === 1 ? "bg-slate-100 dark:bg-slate-800/50 border-slate-300 dark:border-slate-700" : idx === 2 ? "bg-orange-50 dark:bg-orange-900/20 border-orange-300 dark:border-orange-700" : "bg-card border-border"
                )}>
                  <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-sm font-black",
                    idx === 0 ? "bg-amber-400 text-white" : idx === 1 ? "bg-slate-400 text-white" : idx === 2 ? "bg-orange-500 text-white" : "bg-muted/50 dark:bg-muted/30 text-muted-foreground"
                  )}>{idx + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-base text-foreground truncate">{entry.name}{isCurrentUser && <span className="ml-1.5 text-sm text-violet-600 dark:text-violet-400 font-semibold">(you)</span>}</p>
                    <p className="text-sm text-muted-foreground">{Number(entry.attempts)} attempt{Number(entry.attempts) !== 1 ? "s" : ""} · Best: {entry.bestScore ?? "—"}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-sm text-violet-600 dark:text-violet-400">{entry.avgScore ?? "—"}<span className="text-xs font-normal text-muted-foreground ml-0.5">/100</span></p>
                    <p className="text-sm text-muted-foreground">{Number(entry.totalXp)} XP</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { Flame, Star, Zap, Trophy, ExternalLink, ArrowLeft, Share2, Check, UserPlus, UserMinus, Eye, Heart, CheckCircle, Target, Swords, Moon, Activity, Brain, Medal, ArrowUp, CalendarCheck, Handshake, FileText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";

function getBadgeIcon(slug: string): LucideIcon {
  if (slug.includes("streak")) return Flame;
  if (slug.includes("xp-1000") || slug.includes("xp-500")) return Star;
  if (slug.includes("xp-100")) return Zap;
  if (slug.includes("perfect")) return CheckCircle;
  if (slug.includes("first")) return Target;
  if (slug.includes("boss")) return Swords;
  if (slug.includes("night")) return Moon;
  if (slug.includes("speed")) return Activity;
  if (slug.includes("feynman")) return Brain;
  if (slug.includes("master")) return Trophy;
  return Medal;
}

export default function PublicProfilePage() {
  // The route param is named "userId" but can be a username slug or numeric id
  const { userId: slug } = useParams<{ userId: string }>();
  const [, navigate] = useLocation();
  const { user: me } = useAuth();
  const [copied, setCopied] = useState(false);
  const utils = trpc.useUtils();

  // Determine if slug is numeric (id) or a username string
  const isNumeric = /^\d+$/.test(slug || "");
  const queryInput = isNumeric
    ? { userId: parseInt(slug || "0", 10) }
    : { username: slug || "" };

  const { data: profile, isLoading, error } = trpc.auth.publicProfile.useQuery(queryInput, {
    enabled: !!slug,
  });

  const { data: activityFeed } = trpc.social.activityFeed.useQuery(
    { userId: profile?.id ?? 0 },
    { enabled: !!profile?.id }
  );

  const recordView = trpc.profile.recordView.useMutation();
  const { data: endorsementCount } = trpc.endorsements.count.useQuery(
    { userId: profile?.id ?? 0 },
    { enabled: !!profile?.id }
  );
  const { data: hasGivenEndorsement } = trpc.endorsements.hasEndorsed.useQuery(
    { toUserId: profile?.id ?? 0 },
    { enabled: !!profile?.id && !!me }
  );
  const giveEndorsement = trpc.endorsements.toggle.useMutation({
    onSuccess: () => {
      utils.endorsements.count.invalidate({ userId: profile?.id ?? 0 });
      utils.endorsements.hasEndorsed.invalidate({ toUserId: profile?.id ?? 0 });
      toast.success("Endorsement given!");
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  // Record profile view once on load
  const viewRecorded = useState(false);

  const follow = trpc.auth.follow.useMutation({
    onSuccess: () => {
      toast.success("Following!");
      utils.auth.publicProfile.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const unfollow = trpc.auth.unfollow.useMutation({
    onSuccess: () => {
      toast.success("Unfollowed");
      utils.auth.publicProfile.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Profile link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  // Record profile view once when profile loads
  if (profile && !viewRecorded[0] && me && me.id !== profile.id) {
    viewRecorded[1](true);
    recordView.mutate({ userId: profile.id });
  }

  usePageTitle("Profile");

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-800/30 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-violet-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-800/30 flex flex-col items-center justify-center gap-4">
        <Trophy className="w-16 h-16 text-slate-300" />
        <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Profile not found</h1>
        <p className="text-muted-foreground">This student profile doesn't exist or has been removed.</p>
        <button onClick={() => navigate("/")} className="mt-2 px-5 py-2 rounded-full bg-violet-500 text-white font-semibold hover:bg-violet-600 transition-colors">
          Go to Studola
        </button>
      </div>
    );
  }

  const initials = (profile.name || "?")[0].toUpperCase();
  const memberSince = new Date(profile.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const isOwnProfile = me?.id === profile.id;
  const isFollowing = profile.isFollowing;
  const isMutual = profile.isMutual;

  return (
    <AppLayout>
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b border-border">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <button onClick={() => navigate("/")} className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Studola
          </button>
          <div className="flex items-center gap-2">
            {/* Follow / Unfollow button — only for logged-in users viewing someone else's profile */}
            {me && !isOwnProfile && (
              <div className="flex flex-col items-end gap-1">
                <button
                  onClick={() => isFollowing
                    ? unfollow.mutate({ userId: profile.id })
                    : follow.mutate({ userId: profile.id })
                  }
                  disabled={follow.isPending || unfollow.isPending}
                  className={cn(
                    "flex items-center gap-1.5 text-sm font-semibold px-4 py-1.5 rounded-full transition-all border",
                    isFollowing
                      ? "bg-slate-100 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:bg-red-900/20 hover:text-red-600 dark:text-red-400 hover:border-red-200 dark:border-red-700"
                      : "bg-violet-500 text-white border-violet-500 hover:bg-violet-600"
                  )}
                >
                  {follow.isPending || unfollow.isPending ? (
                    <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : isFollowing ? (
                    <><UserMinus className="w-3.5 h-3.5" /> Following</>
                  ) : (
                    <><UserPlus className="w-3.5 h-3.5" /> Follow</>
                  )}
                </button>
                {isMutual && (
                  <span className="text-[10px] font-semibold text-violet-500 flex items-center gap-0.5">
                    <Handshake className="w-3 h-3 inline" /> Follows you back
                  </span>
                )}
              </div>
            )}
            <button
              onClick={handleShare}
              className={cn(
                "flex items-center gap-1.5 text-sm font-semibold px-4 py-1.5 rounded-full transition-all border",
                copied
                  ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-700"
                  : "bg-slate-100 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200"
              )}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Share"}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-10">
        {/* Profile Card */}
        <div className="glass-card shadow-sm p-8 mb-6 text-center">
          {/* Avatar */}
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-violet-400 to-violet-400 flex items-center justify-center mx-auto mb-4 shadow-md">
            <span className="text-4xl font-bold text-white">{initials}</span>
          </div>
          <div className="flex items-center justify-center gap-2 mb-1">
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">{profile.name || "Student"}</h1>
            {profile.lastActiveAt && (Date.now() - new Date(profile.lastActiveAt).getTime() < 86400000) && (
              <span className="w-2.5 h-2.5 rounded-full bg-green-400 border-2 border-white flex-shrink-0" title="Active in last 24h" />
            )}
          </div>
          {profile.username && (
            <p className="text-base font-semibold text-violet-500 mb-1">@{profile.username}</p>
          )}
          {profile.bio && (
            <p className="text-base text-muted-foreground italic mb-1">&ldquo;{profile.bio}&rdquo;</p>
          )}
          <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground mb-2">
            <span>Member since {memberSince}</span>
            {(profile.profileViews ?? 0) > 0 && (
              <span className="flex items-center gap-2"><Eye className="w-3 h-3" /> {profile.profileViews} view{profile.profileViews !== 1 ? "s" : ""}</span>
            )}
          </div>

          {/* Follower counts */}
          {(profile.following !== undefined || profile.followers !== undefined) && (
            <div className="flex items-center justify-center gap-4 mb-5">
              <span className="text-sm text-muted-foreground"><span className="font-bold text-foreground">{profile.following ?? 0}</span> Following</span>
              <span className="text-sm text-muted-foreground"><span className="font-bold text-foreground">{profile.followers ?? 0}</span> Followers</span>
            </div>
          )}

          {/* Level + Streak pills */}
          <div className="flex items-center justify-center gap-3 flex-wrap mb-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 text-violet-700 dark:text-violet-300 text-sm font-bold">
              <Zap className="w-4 h-4" /> Level {profile.level}
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-400 text-sm font-bold">
              <Star className="w-4 h-4" /> {(profile.xp || 0).toLocaleString()} XP
            </div>
            {(profile.streakDays || 0) > 0 && (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 text-orange-700 text-sm font-bold">
                <Flame className="w-4 h-4" /> {profile.streakDays}d streak
              </div>
            )}
          </div>

          {/* Social Links */}
          {(profile.instagramHandle || profile.twitterHandle || profile.linkedinHandle) && (
            <div className="flex items-center justify-center gap-3 flex-wrap">
              {profile.instagramHandle && (
                <a href={`https://instagram.com/${profile.instagramHandle}`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold border border-pink-200 dark:border-pink-700 bg-pink-50 dark:bg-pink-900/20 text-pink-600 hover:bg-pink-100 transition-colors">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                  </svg>
                  @{profile.instagramHandle}
                </a>
              )}
              {profile.twitterHandle && (
                <a href={`https://x.com/${profile.twitterHandle}`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/30 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:bg-slate-800/50 transition-colors">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.259 5.63zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                  @{profile.twitterHandle}
                </a>
              )}
              {profile.linkedinHandle && (
                <a href={`https://linkedin.com/in/${profile.linkedinHandle}`} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 text-[#0A66C2] hover:bg-blue-100 dark:bg-blue-900/30 transition-colors">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                  </svg>
                  {profile.linkedinHandle}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Endorsements */}
        {me && !isOwnProfile && (
          <div className="glass-card shadow-sm p-5 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-foreground flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-500" /> Endorsements
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {endorsementCount ?? 0} &ldquo;Great study partner&rdquo; endorsement{(endorsementCount ?? 0) !== 1 ? "s" : ""}
                </p>
              </div>
              <button
                onClick={() => giveEndorsement.mutate({ toUserId: profile.id })}
                disabled={giveEndorsement.isPending || !!hasGivenEndorsement}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold border transition-all",
                  hasGivenEndorsement
                    ? "bg-rose-50 dark:bg-rose-900/20 text-rose-500 border-rose-200 cursor-not-allowed"
                    : "bg-card text-rose-600 dark:text-rose-400 border-rose-200 hover:bg-rose-50 dark:bg-rose-900/20"
                )}
              >
                <Heart className="w-3.5 h-3.5" />
                {hasGivenEndorsement ? "Endorsed" : "Endorse"}
              </button>
            </div>
          </div>
        )}
        {isOwnProfile && (endorsementCount ?? 0) > 0 && (
          <div className="bg-rose-50 dark:bg-rose-900/20 border border-rose-200 rounded-xl studola-card p-5 mb-6 text-center">
            <Heart className="w-6 h-6 text-rose-500 mx-auto mb-1" />
            <p className="font-bold text-rose-700 dark:text-rose-300">{endorsementCount} &ldquo;Great study partner&rdquo; endorsement{(endorsementCount ?? 0) !== 1 ? "s" : ""}</p>
          </div>
        )}

        {/* Badges */}
        {profile.badges && profile.badges.length > 0 && (
          <div className="glass-card shadow-sm p-6 mb-6">
            <h2 className="font-bold text-foreground mb-4 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              Badges Earned
              <span className="text-sm font-normal text-muted-foreground ml-1">({profile.badges.length})</span>
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {profile.badges.map((b) => (
                <div key={b.badge.id} className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card p-3 text-center">
                  {(() => { const BadgeIcon = getBadgeIcon(b.badge.slug); return <BadgeIcon className="w-6 h-6 text-amber-500 mx-auto mb-1" />; })()}
                  <p className="text-sm font-semibold text-foreground leading-tight">{b.badge.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {new Date(b.earnedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Activity Feed */}
        {activityFeed && activityFeed.length > 0 && (
          <div className="glass-card p-6">
            <h3 className="font-bold text-base text-foreground mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-violet-500" /> Recent Activity
            </h3>
            <div className="space-y-2">
              {activityFeed.map((entry) => {
                const payload = entry.payload as Record<string, unknown> | null;
                const PUB_ICONS: Record<string, React.ReactNode> = {
                  badge_earned: <Trophy className="w-4 h-4 text-amber-500" />,
                  level_up: <ArrowUp className="w-4 h-4 text-blue-500" />,
                  streak: <Flame className="w-4 h-4 text-orange-500" />,
                  topic_passed: <CheckCircle className="w-4 h-4 text-green-500" />,
                  daily_challenge: <CalendarCheck className="w-4 h-4 text-violet-500" />,
                };
                let iconEl = PUB_ICONS[entry.type] ?? <Medal className="w-4 h-4 text-muted-foreground" />; let label = entry.type;
                if (entry.type === "badge_earned") { label = `Earned badge: ${payload?.name ?? ""}`; }
                else if (entry.type === "level_up") { label = `Leveled up to Level ${payload?.level ?? ""}`; }
                else if (entry.type === "streak") { label = `${payload?.days ?? ""}-day streak!`; }
                else if (entry.type === "topic_passed") { label = `Passed: ${payload?.topic ?? ""}`; }
                else if (entry.type === "daily_challenge") { label = `Completed Daily Challenge`; }
                return (
                  <div key={entry.id} className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/30 rounded-xl studola-card px-4 py-2.5">
                    <span className="text-base flex items-center justify-center">{iconEl}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-base text-foreground">{label}</p>
                    </div>
                    <p className="text-sm text-muted-foreground flex-shrink-0">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CTA */}
        <div className="bg-gradient-to-r from-violet-500 to-violet-400 rounded-xl studola-card p-6 text-center text-white shadow-md">
          <h3 className="font-display font-bold text-lg mb-1">Study smarter with Studola</h3>
          <p className="text-violet-100 text-base mb-4">MCAT & USMLE Step 2 CK prep with spaced repetition, AI tutoring, and live battles.</p>
          <button onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-card text-violet-700 dark:text-violet-300 font-bold text-base hover:bg-violet-50 dark:bg-violet-900/20 transition-colors shadow">
            Get started free
          </button>
        </div>
      </div>
    </div>
    </AppLayout>
  );
}

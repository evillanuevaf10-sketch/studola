import AppLayout from "@/components/AppLayout";
import SpotlightTour from "@/components/SpotlightTour";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Flame, Star, Trophy, Zap, CheckCircle, Lock, AlertTriangle, Target, Swords, FileText, ExternalLink, Pencil, X, Check, ShoppingBag, Gift, Copy, Users, Snowflake, BrainCircuit, Bell, ChevronDown, ChevronUp, RotateCcw, GraduationCap, Calendar, Mail, FlaskConical, Brain, Award, Moon, Activity, Medal, ArrowUp, CalendarCheck, ClipboardList, Repeat, Palette } from "lucide-react";
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/usePageTitle";

import type { LucideIcon } from "lucide-react";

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

export default function ProfilePage() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: myBadges } = trpc.gamification.myBadges.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const { data: allBadges } = trpc.gamification.allBadges.useQuery();
  const { data: allProgress } = trpc.progress.all.useQuery();
  const { data: weakTopics } = trpc.gamification.weakTopics.useQuery();
  const { data: myBattles } = trpc.battles.myBattles.useQuery();
  const { data: passageStats } = trpc.passages.stats.useQuery();
  const { data: emailPrefs } = trpc.emailPrefs.get.useQuery();
  const { data: heatmapData } = trpc.reviewHeatmap.get.useQuery();
  const { data: pushSub, refetch: refetchPushSub } = trpc.pushNotifications.getSubscription.useQuery(undefined, { staleTime: 0 });
  const savePushSub = trpc.pushNotifications.saveSubscription.useMutation({
    onSuccess: () => { refetchPushSub(); },
  });
  const [pushPermission, setPushPermission] = useState<NotificationPermission>(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );
  const handleTogglePush = async () => {
    if (pushSub?.hasSubscription) {
      savePushSub.mutate({ subscription: null });
      return;
    }
    if (typeof Notification === "undefined") {
      toast.error("Your browser does not support notifications");
      return;
    }
    const permission = await Notification.requestPermission();
    setPushPermission(permission);
    if (permission === "granted") {
      savePushSub.mutate({ subscription: "browser" });
      toast.success("Due-card reminders enabled!");
    } else {
      toast.error("Notification permission denied");
    }
  };
  const [showTour, setShowTour] = useState(false);
  const resetTourSeen = trpc.dashboard.resetTourSeen.useMutation();
  const handleReplayTour = () => {
    resetTourSeen.mutate();
    setShowTour(true);
  };

  const updateEmailOptIn = trpc.emailPrefs.update.useMutation({
    onSuccess: () => { toast.success("Email preference saved!"); utils.emailPrefs.get.invalidate(); },
    onError: () => toast.error("Failed to save preference"),
  });
  const { data: examDateData } = trpc.examDate.get.useQuery();
  const [examDateInput, setExamDateInput] = useState("");
  const [examDateEditing, setExamDateEditing] = useState(false);
  const setExamDate = trpc.examDate.set.useMutation({
    onSuccess: () => {
      toast.success("Exam date saved!");
      utils.examDate.get.invalidate();
      setExamDateEditing(false);
    },
    onError: () => toast.error("Failed to save exam date"),
  });
  // Study goal switcher
  const updateStudyGoal = trpc.onboarding.updateStudyGoal.useMutation({
    onMutate: async ({ studyGoal }) => {
      // Cancel any in-flight auth.me queries
      await utils.auth.me.cancel();
      // Snapshot the previous value
      const prev = utils.auth.me.getData();
      // Optimistically update the cache so the UI reflects the change immediately
      if (prev) {
        utils.auth.me.setData(undefined, { ...prev, studyGoal } as typeof prev);
      }
      return { prev };
    },
    onError: (_err, _vars, context) => {
      // Roll back on error
      if (context?.prev !== undefined) {
        utils.auth.me.setData(undefined, context.prev);
      }
      toast.error("Failed to update study track");
    },
    onSuccess: () => {
      toast.success("Study track updated!");
    },
    onSettled: () => {
      // Always sync with server truth
      utils.auth.me.invalidate();
    },
  });
  const studyGoalOptions = [
    { value: "premed_classes", label: "Pre-med Classes", Icon: FlaskConical, desc: "Undergrad science courses" },
    { value: "mcat_prep", label: "MCAT Prep", Icon: Brain, desc: "Full exam prep track" },
    { value: "med_student_classes", label: "Med School Classes", Icon: GraduationCap, desc: "MS1/MS2 coursework" },
    { value: "step2_prep", label: "Step 2 / Shelf Prep", Icon: Award, desc: "Clinical exam prep" },
  ] as const;
  const currentGoal = (user as any)?.studyGoal as string | undefined;
  const totalPassed = allProgress?.filter((p) => p.status === "passed").length || 0;

  // Instagram handle state
  const [igEditing, setIgEditing] = useState(false);
  const [igInput, setIgInput] = useState("");
  const updateInstagram = trpc.auth.updateInstagram.useMutation({
    onSuccess: () => {
      toast.success("Instagram connected!");
      utils.auth.me.invalidate();
      setIgEditing(false);
    },
    onError: (err) => toast.error(`Failed: ${err.message}`),
  });
  const handleIgSave = () => {
    const cleaned = igInput.replace(/^@/, "").trim();
    if (cleaned && !/^[a-zA-Z0-9._]{1,30}$/.test(cleaned)) {
      toast.error("Invalid Instagram handle");
      return;
    }
    updateInstagram.mutate({ handle: cleaned || null });
  };
  const handleIgEdit = () => {
    setIgInput(user?.instagramHandle || "");
    setIgEditing(true);
  };

  // Bio/tagline state
  const [bioEditing, setBioEditing] = useState(false);
  const [bioInput, setBioInput] = useState("");
  const updateBio = trpc.profile.updateBio.useMutation({
    onSuccess: () => { toast.success("Bio updated!"); utils.auth.me.invalidate(); setBioEditing(false); },
    onError: (err) => toast.error(err.message),
  });

  // Twitter/X state
  const [twEditing, setTwEditing] = useState(false);
  const [twInput, setTwInput] = useState("");
  const updateSocialLinks = trpc.auth.updateSocialLinks.useMutation({
    onSuccess: () => {
      toast.success("Profile updated!");
      utils.auth.me.invalidate();
      setTwEditing(false);
      setLiEditing(false);
    },
    onError: (err) => toast.error(`Failed: ${err.message}`),
  });
  const handleTwSave = () => {
    const cleaned = twInput.replace(/^@/, "").trim();
    if (cleaned && !/^[a-zA-Z0-9_]{1,50}$/.test(cleaned)) { toast.error("Invalid X/Twitter handle"); return; }
    updateSocialLinks.mutate({ twitterHandle: cleaned || null });
  };

  // LinkedIn state
  const [liEditing, setLiEditing] = useState(false);
  const [liInput, setLiInput] = useState("");
  const handleLiSave = () => {
    const cleaned = liInput.trim().replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, "").replace(/\/$/, "");
    if (cleaned && !/^[a-zA-Z0-9-]{3,100}$/.test(cleaned)) { toast.error("Invalid LinkedIn username"); return; }
    updateSocialLinks.mutate({ linkedinHandle: cleaned || null });
  };
  // Username state
  const [unEditing, setUnEditing] = useState(false);
  const [unInput, setUnInput] = useState("");
  const [unChecking, setUnChecking] = useState(false);
  const [unAvailable, setUnAvailable] = useState<boolean | null>(null);
  const setUsername = trpc.auth.setUsername.useMutation({
    onSuccess: () => {
      toast.success("Username set!");
      utils.auth.me.invalidate();
      setUnEditing(false);
      setUnAvailable(null);
    },
    onError: (err) => toast.error(err.message),
  });
  const checkUsernameQuery = trpc.auth.checkUsername.useQuery(
    { username: unInput },
    { enabled: unEditing && unInput.length >= 3 && /^[a-zA-Z0-9_-]+$/.test(unInput) }
  );
  const { data: followCounts } = trpc.auth.followCounts.useQuery();
  // Activity feed — fetch own user id from stats or user object
  const meId = (user as { id?: number } | null)?.id;
  const { data: activityFeed } = trpc.social.activityFeed.useQuery(
    { userId: meId! },
    { enabled: !!meId }
  );

  // XP Shop
  const { data: shopItems } = trpc.xpShop.getItems.useQuery();
  const { data: myPurchases } = trpc.xpShop.getMyPurchases.useQuery();
  const { data: equippedItems } = trpc.xpShop.getEquipped.useQuery();
  const purchaseItem = trpc.xpShop.purchase.useMutation({
    onSuccess: () => { toast.success("Item purchased!"); utils.xpShop.getMyPurchases.invalidate(); utils.gamification.stats.invalidate(); },
    onError: (err) => toast.error(err.message),
  });
  const equipItem = trpc.xpShop.equip.useMutation({
    onSuccess: () => { toast.success("Item equipped!"); utils.xpShop.getEquipped.invalidate(); },
    onError: (err) => toast.error(err.message),
  });
  const purchasedIds = new Set((myPurchases ?? []).map((p: any) => p.itemId));
  const equippedIds = new Set((equippedItems ?? []).map((e: any) => e.itemId));

  // Referrals
  const [, navigate] = useLocation();
  const { data: referralStats } = trpc.referrals.getStats.useQuery();
  const handleCopyReferral = () => {
    if (!(referralStats as any)?.code) return;
    navigator.clipboard.writeText(`${window.location.origin}?ref=${(referralStats as any).code}`);
    toast.success("Referral link copied!");
  };

  // New feature queries
  const { data: exams } = trpc.exams.list.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const primaryExamSlug = exams?.[0]?.slug ?? "";
  const { data: radarData } = trpc.radar.subjects.useQuery(
    { examSlug: primaryExamSlug },
    { enabled: !!primaryExamSlug }
  );
  const { data: notifPrefs } = trpc.notifPrefs.get.useQuery();
  const updateNotifPrefs = trpc.notifPrefs.update.useMutation({
    onSuccess: () => { toast.success("Notification preferences saved!"); utils.notifPrefs.get.invalidate(); },
    onError: () => toast.error("Failed to save preferences"),
  });
  const { data: freezeStatus } = trpc.streakFreeze.status.useQuery();
  const { data: feynmanHistory } = trpc.feynmanHistory.mine.useQuery();
  const [showFeynmanHistory, setShowFeynmanHistory] = useState(false);
  const [srsThreshold, setSrsThreshold] = useState<number | null>(null);
  const [examDaysThreshold, setExamDaysThreshold] = useState<number | null>(null);
  const [activeProfileTab, setActiveProfileTab] = useState<"overview" | "badges" | "settings">("overview");

  usePageTitle("My Profile");
  const earnedBadgeIds = new Set(myBadges?.map((b) => b.badge.id) || []);
  const weeklyXp = stats?.weeklyXp ?? 0;
  const finishedBattles = myBattles?.filter((b) => b.status === "finished") ?? [];
  const wins = finishedBattles.filter((b) => b.won).length;
  const losses = finishedBattles.filter((b) => !b.won && !b.tied).length;
  const ties = finishedBattles.filter((b) => b.tied).length;
  const totalXpFromBattles = finishedBattles.reduce((sum, b) => sum + (b.won ? (b.xpTransferred ?? 0) : -(b.xpTransferred ?? 0)), 0);

  // Categorize badges
  const streakBadges = allBadges?.filter((b) => b.slug.includes("streak")) || [];
  const xpBadges = allBadges?.filter((b) => b.slug.includes("xp")) || [];
  const achievementBadges = allBadges?.filter((b) => !b.slug.includes("streak") && !b.slug.includes("xp")) || [];

  const BadgeGrid = ({ badges }: { badges: typeof allBadges }) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {badges?.map((badge) => {
        const earned = earnedBadgeIds.has(badge.id);
        const earnedData = myBadges?.find((b) => b.badge.id === badge.id);

        return (
          <div
            key={badge.id}
            className={cn(
              "relative glass-card p-5 text-center transition-all duration-300 group",
              earned
                ? "border-amber-300/50 dark:border-amber-600/40 hover:border-amber-400 dark:hover:border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.08)] hover:shadow-[0_0_30px_rgba(245,158,11,0.15)] hover:-translate-y-0.5"
                : "border-border opacity-40 grayscale hover:opacity-60 hover:grayscale-[50%]"
            )}
          >
            {earned && <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />}
            <div className={cn(
              "w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 transition-transform duration-300 group-hover:scale-110",
              earned
                ? "bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-900/30 dark:to-amber-800/20 border-2 border-amber-300/60 dark:border-amber-600/50 shadow-sm"
                : "bg-slate-100 dark:bg-slate-800/50 border border-border"
            )}>
              {earned ? (() => { const BadgeIcon = getBadgeIcon(badge.slug); return <BadgeIcon className="w-6 h-6 text-amber-500 drop-shadow-sm" />; })() : <Lock className="w-5 h-5 text-slate-400" />}
            </div>
            <h3 className="font-bold text-base text-foreground mb-1 tracking-tight">{badge.name}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{badge.description}</p>
            {earned && earnedData && (
              <p className="text-[11px] text-violet-600 dark:text-violet-400 mt-2.5 font-semibold tracking-wide uppercase">
                Earned {new Date(earnedData.earnedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <AppLayout>
      <div className="container py-8 max-w-3xl mx-auto">
        {/* Profile Header */}
        <div className="studola-card bg-card border border-border rounded-xl p-8 mb-6 text-center shadow-sm">
          <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800/50 border-2 border-border flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl font-semibold text-foreground">
              {(user?.name || "?")[0].toUpperCase()}
            </span>
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground mb-1">{user?.name || "Student"}</h1>
          <p className="text-muted-foreground text-base mb-4">{user?.email}</p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-base font-bold">
              <Zap className="w-4 h-4" /> Level {stats?.level || 1}
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 text-orange-700 text-sm font-bold">
              <Flame className="w-4 h-4" /> {stats?.streakDays || 0} day streak
            </div>
          </div>
        </div>

        {/* ── Profile Tab Navigation ── */}
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/50 dark:bg-slate-800 rounded-xl studola-card p-1 mb-6">
          {(["overview", "badges", "settings"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveProfileTab(tab)}
              className={cn(
                "flex-1 py-2 px-3 rounded-lg text-sm font-semibold transition-all capitalize",
                activeProfileTab === tab
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab === "overview" ? "Overview" : tab === "badges" ? `Badges (${myBadges?.length ?? 0})` : "Settings"}
            </button>
          ))}
        </div>

        {/* ── Overview Tab ── */}
        {activeProfileTab === "overview" && (<>

        {/* ── Instagram Connect Card ── */}
        <div className="relative mb-6 rounded-xl studola-card overflow-hidden shadow-sm">
          {/* Gradient border effect */}
          <div className="absolute inset-0 rounded-xl studola-card p-[2px] bg-gradient-to-r from-[#f09433] via-[#e6683c] via-[#dc2743] via-[#cc2366] to-[#bc1888]" />
          <div className="relative bg-card rounded-[14px] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* IG gradient icon */}
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "linear-gradient(135deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)" }}>
                  <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                  </svg>
                </div>
                <div>
                  <p className="font-bold text-base text-foreground">Instagram</p>
                  {user?.instagramHandle ? (
                    <a
                      href={`https://instagram.com/${user.instagramHandle}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-transparent bg-clip-text flex items-center gap-1 hover:opacity-80 transition-opacity"
                      style={{ backgroundImage: "linear-gradient(90deg, #e6683c, #cc2366)" }}
                    >
                      @{user.instagramHandle}
                      <ExternalLink className="w-3 h-3 text-pink-500" />
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground">Connect your Instagram</p>
                  )}
                </div>
              </div>
              {!igEditing && (
                <button
                  onClick={handleIgEdit}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border border-pink-200 dark:border-pink-700 text-pink-600 hover:bg-pink-50 dark:bg-pink-900/20 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  {user?.instagramHandle ? "Edit" : "Connect"}
                </button>
              )}
            </div>

            {/* Edit mode */}
            {igEditing && (
              <div className="mt-4 flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground font-semibold">@</span>
                  <input
                    type="text"
                    value={igInput}
                    onChange={(e) => setIgInput(e.target.value.replace(/^@/, ""))}
                    onKeyDown={(e) => { if (e.key === "Enter") handleIgSave(); if (e.key === "Escape") setIgEditing(false); }}
                    placeholder="yourhandle"
                    maxLength={30}
                    autoFocus
                    className="w-full pl-7 pr-3 py-2 rounded-xl studola-card border border-pink-200 dark:border-pink-700 text-sm focus:outline-none focus:ring-2 focus:ring-pink-300 bg-pink-50 dark:bg-pink-900/30"
                  />
                </div>
                <button
                  onClick={handleIgSave}
                  disabled={updateInstagram.isPending}
                  className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#e6683c] to-[#cc2366] text-white hover:opacity-90 transition-opacity disabled:opacity-50 flex-shrink-0"
                >
                  {updateInstagram.isPending ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => setIgEditing(false)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center border border-border text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50 transition-colors flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Disconnect option */}
            {user?.instagramHandle && !igEditing && (
              <button
                onClick={() => updateInstagram.mutate({ handle: null })}
                className="mt-3 text-sm text-muted-foreground hover:text-red-500 transition-colors underline underline-offset-2"
              >
                Disconnect
              </button>
            )}
          </div>
        </div>

        {/* ── Bio / Tagline Card ── */}
        <div className="glass-card shadow-sm p-6 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center flex-shrink-0">
                <FileText className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="font-bold text-base text-foreground">Bio / Tagline</p>
                {(user as { bio?: string | null } | null)?.bio ? (
                  <p className="text-sm text-muted-foreground italic">&ldquo;{(user as { bio?: string | null } | null)?.bio}&rdquo;</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Add a short tagline to your profile</p>
                )}
              </div>
            </div>
            {!bioEditing && (
              <button onClick={() => { setBioInput((user as { bio?: string | null } | null)?.bio || ""); setBioEditing(true); }}
                className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border border-violet-200 dark:border-violet-700 text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:bg-violet-900/20 transition-colors">
                <Pencil className="w-3 h-3" />{(user as { bio?: string | null } | null)?.bio ? "Edit" : "Add Bio"}
              </button>
            )}
          </div>
          {bioEditing && (
            <div className="mt-3">
              <textarea value={bioInput} onChange={(e) => setBioInput(e.target.value)}
                placeholder="e.g. MS3 at NYU, aiming for Cardiology" maxLength={300} rows={2} autoFocus
                className="w-full px-3 py-2 rounded-xl studola-card border border-violet-200 dark:border-violet-700 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-violet-50 dark:bg-violet-900/30 resize-none" />
              <div className="flex items-center justify-between mt-2">
                <span className="text-sm text-muted-foreground">{bioInput.length}/300</span>
                <div className="flex gap-2">
                  <button onClick={() => setBioEditing(false)}
                    className="px-3 py-1.5 rounded-xl studola-card border border-border text-sm text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50 transition-colors">Cancel</button>
                  <button onClick={() => updateBio.mutate({ bio: bioInput.trim() || null })} disabled={updateBio.isPending}
                    className="px-3 py-1.5 rounded-xl studola-card bg-violet-500 text-white text-xs font-semibold hover:bg-violet-600 transition-colors disabled:opacity-50">
                    {updateBio.isPending ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Social Links Row (Twitter/X + LinkedIn) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          {/* Twitter/X Card */}
          <div className="relative rounded-xl studola-card overflow-hidden shadow-sm">
            <div className="absolute inset-0 rounded-xl studola-card p-[2px] bg-black" />
            <div className="relative bg-card rounded-[14px] p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-black flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.259 5.63zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                  </div>
                  <div>
                    <p className="font-bold text-base text-foreground">X (Twitter)</p>
                    {user?.twitterHandle ? (
                      <a href={`https://x.com/${user.twitterHandle}`} target="_blank" rel="noopener noreferrer"
                        className="text-base font-semibold text-foreground flex items-center gap-1 hover:opacity-70 transition-opacity">
                        @{user.twitterHandle}<ExternalLink className="w-3 h-3 text-slate-400" />
                      </a>
                    ) : (
                      <p className="text-sm text-muted-foreground">Connect your X</p>
                    )}
                  </div>
                </div>
                {!twEditing && (
                  <button onClick={() => { setTwInput(user?.twitterHandle || ""); setTwEditing(true); }}
                    className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:bg-slate-800/30 transition-colors">
                    <Pencil className="w-3 h-3" />{user?.twitterHandle ? "Edit" : "Connect"}
                  </button>
                )}
              </div>
              {twEditing && (
                <div className="mt-3 flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground font-semibold">@</span>
                    <input type="text" value={twInput} onChange={(e) => setTwInput(e.target.value.replace(/^@/, ""))}
                      onKeyDown={(e) => { if (e.key === "Enter") handleTwSave(); if (e.key === "Escape") setTwEditing(false); }}
                      placeholder="yourhandle" maxLength={50} autoFocus
                      className="w-full pl-7 pr-3 py-2 rounded-xl studola-card border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-slate-50 dark:bg-slate-800/40" />
                  </div>
                  <button onClick={handleTwSave} disabled={updateSocialLinks.isPending}
                    className="w-9 h-9 rounded-xl flex items-center justify-center bg-black text-white hover:opacity-80 transition-opacity disabled:opacity-50 flex-shrink-0">
                    {updateSocialLinks.isPending ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
                  </button>
                  <button onClick={() => setTwEditing(false)}
                    className="w-9 h-9 rounded-xl flex items-center justify-center border border-border text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50 transition-colors flex-shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              {user?.twitterHandle && !twEditing && (
                <button onClick={() => updateSocialLinks.mutate({ twitterHandle: null })}
                  className="mt-2 text-sm text-muted-foreground hover:text-red-500 transition-colors underline underline-offset-2">Disconnect</button>
              )}
            </div>
          </div>

          {/* LinkedIn Card */}
          <div className="relative rounded-xl studola-card overflow-hidden shadow-sm">
            <div className="absolute inset-0 rounded-xl studola-card p-[2px] bg-[#0A66C2]" />
            <div className="relative bg-card rounded-[14px] p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#0A66C2] flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                    </svg>
                  </div>
                  <div>
                    <p className="font-bold text-base text-foreground">LinkedIn</p>
                    {user?.linkedinHandle ? (
                      <a href={`https://linkedin.com/in/${user.linkedinHandle}`} target="_blank" rel="noopener noreferrer"
                        className="text-sm font-semibold text-[#0A66C2] flex items-center gap-1 hover:opacity-70 transition-opacity">
                        {user.linkedinHandle}<ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <p className="text-sm text-muted-foreground">Connect LinkedIn</p>
                    )}
                  </div>
                </div>
                {!liEditing && (
                  <button onClick={() => { setLiInput(user?.linkedinHandle || ""); setLiEditing(true); }}
                    className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border border-blue-200 dark:border-blue-700 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:bg-blue-900/20 transition-colors">
                    <Pencil className="w-3 h-3" />{user?.linkedinHandle ? "Edit" : "Connect"}
                  </button>
                )}
              </div>
              {liEditing && (
                <div className="mt-3 flex items-center gap-2">
                  <input type="text" value={liInput} onChange={(e) => setLiInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleLiSave(); if (e.key === "Escape") setLiEditing(false); }}
                    placeholder="linkedin.com/in/yourname or just yourname" maxLength={128} autoFocus
                    className="flex-1 px-3 py-2 rounded-xl studola-card border border-blue-200 dark:border-blue-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 bg-blue-50 dark:bg-blue-900/30" />
                  <button onClick={handleLiSave} disabled={updateSocialLinks.isPending}
                    className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#0A66C2] text-white hover:opacity-80 transition-opacity disabled:opacity-50 flex-shrink-0">
                    {updateSocialLinks.isPending ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
                  </button>
                  <button onClick={() => setLiEditing(false)}
                    className="w-9 h-9 rounded-xl flex items-center justify-center border border-border text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50 transition-colors flex-shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              {user?.linkedinHandle && !liEditing && (
                <button onClick={() => updateSocialLinks.mutate({ linkedinHandle: null })}
                  className="mt-2 text-sm text-muted-foreground hover:text-red-500 transition-colors underline underline-offset-2">Disconnect</button>
              )}
            </div>
          </div>
        </div>

        {/* Username Card */}
        <div className="glass-card shadow-sm p-6 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-400 to-violet-400 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-sm">@</span>
              </div>
              <div>
                <p className="font-bold text-base text-foreground">Username</p>
                {user?.username ? (
                  <p className="text-base font-semibold text-violet-600 dark:text-violet-400">@{user.username}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Set a username for a clean share link</p>
                )}
              </div>
            </div>
            {!unEditing && (
              <button onClick={() => { setUnInput(user?.username || ""); setUnEditing(true); }}
                className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border border-violet-200 dark:border-violet-700 text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:bg-violet-900/20 transition-colors">
                <Pencil className="w-3 h-3" />{user?.username ? "Edit" : "Set"}
              </button>
            )}
          </div>
          {unEditing && (
            <div className="mt-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground font-semibold">@</span>
                  <input type="text" value={unInput}
                    onChange={(e) => setUnInput(e.target.value.replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase())}
                    onKeyDown={(e) => { if (e.key === "Enter" && checkUsernameQuery.data?.available) setUsername.mutate({ username: unInput }); if (e.key === "Escape") setUnEditing(false); }}
                    placeholder="yourname" maxLength={32} autoFocus
                    className="w-full pl-7 pr-3 py-2 rounded-xl studola-card border border-violet-200 dark:border-violet-700 text-sm focus:outline-none focus:ring-2 focus:ring-violet-300 bg-violet-50 dark:bg-violet-900/30" />
                </div>
                <button onClick={() => setUsername.mutate({ username: unInput })}
                  disabled={setUsername.isPending || !checkUsernameQuery.data?.available || unInput.length < 3}
                  className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-violet-400 to-violet-400 text-white hover:opacity-90 transition-opacity disabled:opacity-40 flex-shrink-0">
                  {setUsername.isPending ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
                </button>
                <button onClick={() => setUnEditing(false)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center border border-border text-muted-foreground hover:bg-slate-100 dark:bg-slate-800/50 transition-colors flex-shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {unInput.length >= 3 && (
                <p className={cn("mt-1.5 text-sm font-semibold",
                  checkUsernameQuery.isLoading ? "text-muted-foreground" :
                  checkUsernameQuery.data?.available ? "text-violet-600 dark:text-violet-400" : "text-red-500"
                )}>
                  {checkUsernameQuery.isLoading ? "Checking..." :
                   checkUsernameQuery.data?.available ? "✓ Available" : "✗ Already taken"}
                </p>
              )}
              <p className="mt-1 text-sm text-muted-foreground">Letters, numbers, hyphens and underscores only. Min 3 chars.</p>
            </div>
          )}
          {/* Follow counts */}
          {(followCounts?.following || followCounts?.followers) ? (
            <div className="mt-3 flex items-center gap-4 pt-3 border-t border-border">
              <span className="text-sm text-muted-foreground"><span className="font-bold text-foreground">{followCounts.following}</span> Following</span>
              <span className="text-sm text-muted-foreground"><span className="font-bold text-foreground">{followCounts.followers}</span> Followers</span>
            </div>
          ) : null}
        </div>

        {/* Profile Completion Bar */}
        {(() => {
          const steps = [
            { label: "Set a username", done: !!user?.username },
            { label: "Connect Instagram", done: !!user?.instagramHandle },
            { label: "Connect X (Twitter)", done: !!user?.twitterHandle },
            { label: "Connect LinkedIn", done: !!user?.linkedinHandle },
            { label: "Earn a 3-day streak", done: (stats?.streakDays ?? 0) >= 3 },
          ];
          const done = steps.filter((s) => s.done).length;
          const pct = Math.round((done / steps.length) * 100);
          if (pct === 100) return null;
          return (
            <div className="glass-card shadow-sm p-6 mb-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-base font-bold text-foreground">Profile completion</p>
                <span className="text-base font-bold text-violet-600 dark:text-violet-400">{pct}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800/50 rounded-full overflow-hidden mb-3">
                <div className="h-full bg-gradient-to-r from-violet-400 to-violet-400 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex flex-wrap gap-2">
                {steps.map((s) => (
                  <span key={s.label} className={cn(
                    "inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border font-medium",
                    s.done ? "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700 text-violet-700 dark:text-violet-300 line-through opacity-60" : "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                  )}>
                    {s.done ? <Check className="w-3 h-3" /> : <span className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-700 inline-block" />}
                    {s.label}
                  </span>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Review Activity Heatmap */}
        {heatmapData && heatmapData.length > 0 && (
          <div className="glass-card shadow-sm p-5 mb-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                <Calendar className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <p className="font-bold text-base text-foreground">Review Activity</p>
                <p className="text-sm text-muted-foreground">Last 12 weeks of flashcard reviews</p>
              </div>
            </div>
            {/* Heatmap grid: 12 weeks × 7 days */}
            <div className="overflow-x-auto">
              <div className="flex gap-1 min-w-max">
                {Array.from({ length: 12 }, (_, weekIdx) => (
                  <div key={weekIdx} className="flex flex-col gap-1">
                    {Array.from({ length: 7 }, (_, dayIdx) => {
                      const dataIdx = weekIdx * 7 + dayIdx;
                      const cell = heatmapData[dataIdx];
                      const count = cell?.count ?? 0;
                      const intensity = count === 0 ? 0 : count < 5 ? 1 : count < 15 ? 2 : count < 30 ? 3 : 4;
                      const colors = [
                        "bg-slate-100 dark:bg-slate-800/50",
                        "bg-violet-200",
                        "bg-violet-400",
                        "bg-violet-500",
                        "bg-violet-700",
                      ];
                      return (
                        <div
                          key={dayIdx}
                          title={cell ? `${cell.date}: ${count} card${count !== 1 ? "s" : ""}` : ""}
                          className={cn("w-3 h-3 rounded-sm transition-colors", colors[intensity])}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-3 text-[10px] text-muted-foreground">
              <span>Less</span>
              {["bg-slate-100 dark:bg-slate-800/50", "bg-violet-200", "bg-violet-400", "bg-violet-500", "bg-violet-700"].map((c, i) => (
                <div key={i} className={cn("w-3 h-3 rounded-sm", c)} />
              ))}
              <span>More</span>
            </div>
          </div>
        )}

        {/* Exam Date Picker */}
        <div className="glass-card shadow-sm p-6 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-base text-foreground">Exam Date</p>
                {examDateEditing ? (
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="date"
                      value={examDateInput}
                      onChange={(e) => setExamDateInput(e.target.value)}
                      min={new Date().toISOString().split("T")[0]}
                      className="text-xs border border-border rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                    <button
                      onClick={() => setExamDate.mutate({ examDate: examDateInput || null })}
                      disabled={setExamDate.isPending}
                      className="text-xs font-bold text-white bg-blue-500 hover:bg-blue-600 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setExamDateEditing(false)}
                      className="text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {examDateData?.examDate
                      ? (() => {
                          const today = new Date(); today.setHours(0,0,0,0);
                          const exam = new Date(examDateData.examDate + "T00:00:00");
                          const diff = Math.ceil((exam.getTime() - today.getTime()) / (1000*60*60*24));
                          return diff > 0 ? `${new Date(examDateData.examDate + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} — ${diff} day${diff !== 1 ? "s" : ""} away` : "Exam date has passed";
                        })()
                      : "Set your exam date to see a countdown on the Dashboard"}
                  </p>
                )}
              </div>
            </div>
            {!examDateEditing && (
              <button
                onClick={() => { setExamDateInput(examDateData?.examDate ?? ""); setExamDateEditing(true); }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:text-blue-400 transition-colors flex-shrink-0 ml-2"
              >
                {examDateData?.examDate ? "Edit" : "Set date"}
              </button>
            )}
          </div>
          {examDateData?.examDate && !examDateEditing && (
            <button
              onClick={() => setExamDate.mutate({ examDate: null })}
              className="mt-2 text-sm text-muted-foreground hover:text-red-500 transition-colors"
            >
              Clear exam date
            </button>
          )}
        </div>

        {/* Study Track Switcher */}
        <div className="glass-card shadow-sm p-6 mb-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <p className="font-bold text-base text-foreground">Study Track</p>
              <p className="text-sm text-muted-foreground">Switch between exam prep and class studying modes</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {studyGoalOptions.map((opt) => (
              <button
                key={opt.value}
                onClick={() => updateStudyGoal.mutate({ studyGoal: opt.value })}
                disabled={updateStudyGoal.isPending}
                className={`flex items-center gap-2.5 p-4 rounded-xl studola-card border text-left transition-all ${
                  currentGoal === opt.value
                    ? "border-violet-400 bg-violet-50 dark:bg-violet-900/20 ring-1 ring-violet-300"
                    : "border-border hover:border-violet-200 dark:border-violet-700 hover:bg-violet-50 dark:bg-violet-900/30"
                }`}
              >
                <opt.Icon className="w-5 h-5 flex-shrink-0 text-violet-600 dark:text-violet-400" />
                <div className="min-w-0">
                  <div className={`text-sm font-bold truncate ${currentGoal === opt.value ? "text-violet-700 dark:text-violet-300" : "text-foreground"}`}>{opt.label}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{opt.desc}</div>
                </div>
                {currentGoal === opt.value && (
                  <div className="ml-auto flex-shrink-0 w-4 h-4 rounded-full bg-violet-500 flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Replay Tour */}
        <div className="glass-card shadow-sm p-6 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                <RotateCcw className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <p className="font-bold text-base text-foreground">Replay App Tour</p>
                <p className="text-sm text-muted-foreground">Re-run the 5-stop spotlight tour to revisit key features</p>
              </div>
            </div>
            <button
              onClick={handleReplayTour}
              className="text-xs font-semibold text-violet-700 dark:text-violet-300 hover:text-violet-900 dark:text-violet-100 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-700 px-3 py-1.5 rounded-lg transition-colors flex-shrink-0"
            >
              Replay Tour
            </button>
          </div>
        </div>

        {/* Email Notification Preferences */}
        <div className="glass-card shadow-sm p-6 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center flex-shrink-0">
                <Mail className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <p className="font-bold text-base text-foreground">Weekly Email Digest</p>
                <p className="text-sm text-muted-foreground">Receive a weekly recap every Monday: XP, quizzes, streaks, and due cards</p>
              </div>
            </div>
            <button
              onClick={() => updateEmailOptIn.mutate({ optIn: !(emailPrefs?.emailOptIn ?? true) })}
              disabled={updateEmailOptIn.isPending}
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none flex-shrink-0",
                (emailPrefs?.emailOptIn ?? true) ? "bg-violet-500" : "bg-slate-200"
              )}
              aria-label="Toggle weekly email digest"
            >
              <span className={cn(
                "inline-block h-4 w-4 transform rounded-full bg-card shadow transition-transform",
                (emailPrefs?.emailOptIn ?? true) ? "translate-x-6" : "translate-x-1"
              )} />
            </button>
          </div>
        </div>

        {/* Push Notification Preferences */}
        <div className="glass-card shadow-sm p-6 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                <Bell className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <p className="font-bold text-base text-foreground">Due-Card Reminders</p>
                <p className="text-sm text-muted-foreground">
                  {pushPermission === "denied"
                    ? "Blocked in browser — enable in site settings"
                    : pushSub?.hasSubscription
                    ? "You'll see a reminder when you open the app with cards due"
                    : "Get notified when you open the app and have cards due for review"}
                </p>
              </div>
            </div>
            <button
              onClick={handleTogglePush}
              disabled={savePushSub.isPending || pushPermission === "denied"}
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none flex-shrink-0",
                pushSub?.hasSubscription ? "bg-violet-500" : "bg-slate-200",
                pushPermission === "denied" && "opacity-40 cursor-not-allowed"
              )}
              aria-label="Toggle due-card reminders"
            >
              <span className={cn(
                "inline-block h-4 w-4 transform rounded-full bg-card shadow transition-transform",
                pushSub?.hasSubscription ? "translate-x-6" : "translate-x-1"
              )} />
            </button>
          </div>
        </div>

        {/* Share Profile Button */}
        {user?.id && (
          <div className="mb-6 flex justify-end">
            <a
              href={user?.username ? `/u/${user.username}` : `/u/${user.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border border-violet-200 dark:border-violet-700 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-900/20 hover:bg-violet-100 dark:bg-violet-900/30 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Share my profile
            </a>
          </div>
        )}

        </>)}{/* end Overview Tab */}

        {/* ── Badges Tab ── */}
        {activeProfileTab === "badges" && (<>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total XP", value: (stats?.xp ?? 0).toLocaleString(), icon: Star, iconCls: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700" },
            { label: "Weekly XP", value: weeklyXp.toLocaleString(), icon: Zap, iconCls: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700" },
            { label: "Topics Passed", value: `${totalPassed}`, icon: CheckCircle, iconCls: "text-violet-500", bg: "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700" },
            { label: "Badges Earned", value: `${myBadges?.length || 0}`, icon: Trophy, iconCls: "text-violet-500", bg: "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700" },
          ].map((stat) => (
            <div key={stat.label} className={`rounded-xl studola-card border p-6 text-center ${stat.bg}`}>
              <div className="w-10 h-10 rounded-lg bg-card/60 flex items-center justify-center mx-auto mb-2">
                <stat.icon className={cn("w-5 h-5", stat.iconCls)} />
              </div>
              <div className="text-xl font-display font-bold text-foreground">{stat.value}</div>
              <div className="text-sm text-muted-foreground mt-0.5">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* XP Progress */}
        {stats && (
          <div className="studola-card bg-card border border-border rounded-xl p-5 mb-6 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold text-foreground">Level {stats.level} Progress</span>
              <span className="text-base text-muted-foreground">{stats.xpToNextLevel} XP to Level {stats.level + 1}</span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${stats.xpProgress * 100}%` }} />
            </div>
            <div className="flex justify-between mt-2 text-sm text-muted-foreground">
              <span>Level {stats.level}</span>
              <span>Level {stats.level + 1}</span>
            </div>
          </div>
        )}

        {/* Weak Topics (AI Assistant Suggestions) */}
        {weakTopics && weakTopics.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card p-5 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h2 className="font-bold text-foreground">Topics to Review</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-3">These topics have your lowest quiz scores. The AI Assistant can help!</p>
            <div className="space-y-2">
              {weakTopics.map((t) => (
                <div key={t.topicId} className="flex items-center justify-between glass-card border-amber-200 dark:border-amber-700 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-amber-500" />
                    <span className="text-base font-semibold text-foreground">{t.topicName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">{t.attempts} attempt{t.attempts !== 1 ? "s" : ""}</span>
                    <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", Math.round(t.avgScore) >= 60 ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400" : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400")}>
                      {Math.round(t.avgScore)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Passages Stats */}
        {passageStats && passageStats.totalCompleted > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold tracking-tight text-foreground flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" /> Passages
              </h2>
              <span className="text-base text-muted-foreground">{passageStats.totalCompleted} completed</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 mb-4">
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card p-2 sm:p-3 text-center">
                <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400">{passageStats.totalCompleted}</p>
                <p className="text-sm text-amber-700 dark:text-amber-400 font-medium mt-0.5">Completed</p>
              </div>
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-xl studola-card p-5 text-center">
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{passageStats.avgScore}%</p>
                <p className="text-sm text-blue-700 dark:text-blue-400 font-medium mt-0.5">Avg Score</p>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-xl studola-card p-5 text-center">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{passageStats.perfectCount}</p>
                <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium mt-0.5">Perfect 100%</p>
              </div>
            </div>
            <div className="rounded-xl studola-card border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 flex items-center justify-between">
              <span className="text-base font-medium text-foreground">Total XP from passages</span>
              <span className="font-bold text-sm text-amber-700 dark:text-amber-400">+{passageStats.totalXpEarned} XP</span>
            </div>
          </div>
        )}
                {/* Battle History */}
        {(myBattles && myBattles.length > 0) && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display font-bold tracking-tight text-foreground flex items-center gap-2">
                <Swords className="w-5 h-5 text-red-500" /> Battle Record
              </h2>
              <span className="text-base text-muted-foreground">{finishedBattles.length} battles</span>
            </div>
            {/* Win/Loss summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 mb-4">
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-xl studola-card p-2 sm:p-3 text-center">
                <p className="text-xl sm:text-2xl font-bold text-green-600 dark:text-green-400">{wins}</p>
                <p className="text-sm text-green-700 dark:text-green-400 font-medium mt-0.5">Wins</p>
              </div>
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-xl studola-card p-5 text-center">
                <p className="text-2xl font-bold text-red-600 dark:text-red-400">{losses}</p>
                <p className="text-sm text-red-700 dark:text-red-400 font-medium mt-0.5">Losses</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-700 rounded-xl studola-card p-5 text-center">
                <p className="text-2xl font-bold text-slate-600 dark:text-slate-400">{ties}</p>
                <p className="text-sm text-slate-600 dark:text-slate-400 font-medium mt-0.5">Ties</p>
              </div>
            </div>
            {/* Net XP from battles */}
            <div className={cn(
              "rounded-xl studola-card border px-4 py-3 mb-4 flex items-center justify-between",
              totalXpFromBattles >= 0 ? "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700" : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700"
            )}>
              <span className="text-base font-medium text-foreground">Net XP from battles</span>
              <span className={cn("font-bold text-sm", totalXpFromBattles >= 0 ? "text-violet-700 dark:text-violet-300" : "text-red-600 dark:text-red-400")}>
                {totalXpFromBattles >= 0 ? "+" : ""}{totalXpFromBattles} XP
              </span>
            </div>
            {/* Recent battles list */}
            <div className="space-y-2">
              {myBattles.slice(0, 5).map((b) => (
                <div key={b.id} className="studola-card flex items-center gap-3 bg-card border border-border rounded-xl px-4 py-3">
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0",
                    b.status !== "finished" ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600"
                    : b.tied ? "bg-slate-100 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400"
                    : b.won ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                    : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                  )}>
                    {b.status !== "finished" ? "⏳" : b.tied ? "=" : b.won ? "W" : "L"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-base font-semibold text-foreground truncate">vs {b.opponentName}</p>
                    <p className="text-sm text-muted-foreground">{b.topicName}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    {b.status === "finished" ? (
                      <>
                        <p className="text-sm font-medium text-foreground">{b.myScore ?? 0}% vs {b.oppScore ?? 0}%</p>
                        <p className={cn("text-sm font-bold", b.won ? "text-green-600 dark:text-green-400" : b.tied ? "text-slate-500" : "text-red-500")}>
                          {b.won ? `+${b.xpTransferred}` : b.tied ? "±0" : `-${b.xpTransferred}`} XP
                        </p>
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground capitalize">{b.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Badges */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-display font-bold tracking-tight text-foreground">Badges</h2>
            <span className="text-base text-muted-foreground">{myBadges?.length || 0} / {allBadges?.length || 0} earned</span>
          </div>

          {streakBadges.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" /> Streak Badges
              </h3>
              <BadgeGrid badges={streakBadges} />
            </div>
          )}
          {xpBadges.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" /> XP Milestones
              </h3>
              <BadgeGrid badges={xpBadges} />
            </div>
          )}
          {achievementBadges.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-violet-500" /> Achievements
              </h3>
              <BadgeGrid badges={achievementBadges} />
            </div>
          )}

          {(!allBadges || allBadges.length === 0) && (
            <div className="text-center py-12 text-muted-foreground bg-card border border-dashed border-border rounded-xl studola-card">
              <Medal className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="font-semibold text-foreground mb-1">No badges yet</p>
              <p className="text-base mb-4">Complete your first quiz or daily challenge to unlock your first badge.</p>
              <button
                onClick={() => navigate("/exam/mcat")}
                className="px-4 py-2 rounded-xl studola-card bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 transition-colors"
              >
                Start a Quiz
              </button>
            </div>
          )}

          {/* Activity Feed */}
          {activityFeed && activityFeed.length > 0 && (
            <div className="mt-8">
              <h3 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
                <Zap className="w-4 h-4 text-violet-500" /> Recent Activity
              </h3>
              <div className="space-y-2">
                {activityFeed.map((entry) => {
                  const payload = entry.payload as Record<string, unknown> | null;
                  const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
                    badge_earned: <Trophy className="w-4 h-4 text-amber-500" />,
                    level_up: <ArrowUp className="w-4 h-4 text-blue-500" />,
                    streak: <Flame className="w-4 h-4 text-orange-500" />,
                    topic_passed: <CheckCircle className="w-4 h-4 text-green-500" />,
                    daily_challenge: <CalendarCheck className="w-4 h-4 text-violet-500" />,
                    quiz_completed: <FileText className="w-4 h-4 text-blue-500" />,
                    flashcard_completed: <RotateCcw className="w-4 h-4 text-purple-500" />,
                    srs_review: <Repeat className="w-4 h-4 text-indigo-500" />,
                    battle_won: <Swords className="w-4 h-4 text-red-500" />,
                    boss_battle_won: <Swords className="w-4 h-4 text-red-600 dark:text-red-400" />,
                    feynman_completed: <Brain className="w-4 h-4 text-purple-600" />,
                    practice_exam: <ClipboardList className="w-4 h-4 text-indigo-500" />,
                  };
                  let iconEl = ACTIVITY_ICONS[entry.type] ?? <Medal className="w-4 h-4 text-muted-foreground" />; let label = entry.type;
                  if (entry.type === "badge_earned") { label = `Earned badge: ${payload?.name ?? ""}`; }
                  else if (entry.type === "level_up") { label = `Leveled up to Level ${payload?.level ?? ""}`; }
                  else if (entry.type === "streak") { label = `${payload?.days ?? ""}-day streak!`; }
                  else if (entry.type === "topic_passed") { label = `Passed: ${payload?.topic ?? ""}`; }
                  else if (entry.type === "daily_challenge") { label = `Completed Daily Challenge (${payload?.score ?? ""}/${payload?.total ?? ""})`; }
                  else if (entry.type === "spin_wheel") { return null; /* feature removed */ }
                  else if (entry.type === "quiz_completed") { label = `Completed a Quiz (${payload?.score ?? ""}/${payload?.total ?? ""})`; }
                  else if (entry.type === "flashcard_completed") { label = `Reviewed Flashcards (${payload?.count ?? ""} cards)`; }
                  else if (entry.type === "srs_review") { label = `Daily Review session (${payload?.count ?? ""} cards)`; }
                  else if (entry.type === "battle_won") { label = `Won a Study Battle!`; }
                  else if (entry.type === "boss_battle_won") { label = `Defeated a Boss Battle!`; }
                  else if (entry.type === "feynman_completed") { label = `Completed Feynman Technique`; }
                  else if (entry.type === "practice_exam") { label = `Took a Practice Exam (${payload?.score ?? ""}%)`; }
                  else { label = entry.type.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()); }
                  return (
                    <div key={entry.id} className="studola-card flex items-center gap-3 bg-card border border-border rounded-xl px-4 py-2.5">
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
        </div>

        </>)}{/* end Badges Tab */}

        {/* ── Settings Tab ── */}
        {activeProfileTab === "settings" && (<>

        {/* XP Shop */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-display font-bold tracking-tight text-foreground flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-violet-500" /> XP Shop
            </h2>
            <span className="text-base text-muted-foreground">{stats?.xp ?? 0} XP available</span>
          </div>
          {!shopItems || shopItems.length === 0 ? (
            <div className="studola-card text-center py-8 text-muted-foreground bg-card border border-dashed border-border rounded-xl">
              <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="text-base">Shop items coming soon!</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {(shopItems as any[]).map((item: any) => {
                const owned = purchasedIds.has(item.id);
                const equipped = equippedIds.has(item.id);
                const canAfford = (stats?.xp ?? 0) >= (item.cost ?? 0);
                return (
                  <div key={item.id} className={cn(
                    "glass-card p-6 text-center shadow-sm transition-all",
                    equipped ? "border-violet-400 ring-2 ring-violet-200" : owned ? "border-violet-200 dark:border-violet-700" : "border-border"
                  )}>
                    <div className="text-3xl mb-2">{(item as any).icon ? <span>{(item as any).icon}</span> : <Palette className="w-7 h-7 text-muted-foreground mx-auto" />}</div>
                    <p className="font-semibold text-base text-foreground mb-1">{item.name}</p>
                    <p className="text-sm text-muted-foreground mb-3">{item.description}</p>
                    {equipped ? (
                      <span className="text-sm font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 px-2 py-1 rounded-full">Equipped</span>
                    ) : owned ? (
                      <Button size="sm" variant="outline" className="w-full text-xs" onClick={() => equipItem.mutate({ itemId: item.id })}>
                        Equip
                      </Button>
                    ) : (
                      <Button size="sm" className="w-full text-xs" disabled={!canAfford || purchaseItem.isPending}
                        onClick={() => purchaseItem.mutate({ itemId: item.id })}>
                        {canAfford ? `${item.cost ?? 0} XP` : `Need ${(item.cost ?? 0) - (stats?.xp ?? 0)} more XP`}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Referral Program */}
        <div className="studola-card mb-6 bg-card border border-green-200 dark:border-green-700 rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <Gift className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-lg font-display font-bold text-foreground">Refer a Friend</h2>
              <p className="text-sm text-muted-foreground">Earn 200 XP for each friend who joins</p>
            </div>
          </div>
          {referralStats && (
            <>
              <div className="flex items-center gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-xl studola-card px-4 py-3 mb-4">
                <code className="flex-1 text-sm font-mono text-green-800 dark:text-green-300 truncate">
                  {window.location.origin}?ref={(referralStats as any).code}
                </code>
                <button onClick={handleCopyReferral} className="shrink-0 text-green-600 dark:text-green-400 hover:text-green-700 dark:text-green-400">
                  <Copy className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-sm">
                  <Users className="w-4 h-4 text-muted-foreground" />
                  <span className="text-foreground font-semibold">{(referralStats as any).totalReferrals}</span>
                  <span className="text-muted-foreground">friends joined</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span className="text-foreground font-semibold">{(referralStats as any).xpEarned}</span>
                  <span className="text-muted-foreground">XP earned from referrals</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Topic Weakness Radar Chart */}
        {radarData && radarData.length > 0 && (
          <div className="studola-card mb-6 bg-card border border-border rounded-xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <BrainCircuit className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-display font-bold text-foreground">Subject Mastery Radar</h2>
                <p className="text-sm text-muted-foreground">% of topics passed per subject — {exams?.[0]?.name ?? ""}</p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart data={radarData.map(s => ({ subject: s.subjectName.length > 14 ? s.subjectName.slice(0, 12) + "…" : s.subjectName, mastery: s.masteryPct }))}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Radar name="Mastery" dataKey="mastery" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} strokeWidth={2} />
                <Tooltip formatter={(v: number) => [`${v}%`, "Mastery"]} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        )}
        {/* Feynman History */}
        {feynmanHistory && feynmanHistory.length > 0 && (
          <div className="studola-card mb-6 bg-card border border-border rounded-xl p-6 shadow-sm">
            <button
              className="flex items-center gap-3 w-full mb-3"
              onClick={() => setShowFeynmanHistory(v => !v)}
            >
              <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center flex-shrink-0">
                <Brain className="w-5 h-5 text-purple-600" />
              </div>
              <div className="flex-1 text-left">
                <h2 className="text-lg font-display font-bold text-foreground">Feynman Attempts</h2>
                <p className="text-sm text-muted-foreground">{feynmanHistory.length} explanation{feynmanHistory.length !== 1 ? "s" : ""} recorded</p>
              </div>
              {showFeynmanHistory ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </button>
            {showFeynmanHistory && (
              <div className="space-y-2 mt-2">
                {feynmanHistory.map((f) => {
                  const score = f.aiScore ?? 0;
                  return (
                  <div key={f.id} className="studola-card flex items-center gap-4 rounded-xl border border-border/40 bg-card/50 px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-base text-foreground truncate">{f.topicName}</p>
                      <p className="text-sm text-muted-foreground">{new Date(f.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className={cn(
                      "text-sm font-bold px-2 py-1 rounded-lg",
                      score >= 85 ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" : score >= 60 ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400" : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400"
                    )}>{score}/100</div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {/* SRS & Exam Notification Preferences */}
        <div className="studola-card mb-6 bg-card border border-border rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
              <Bell className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-lg font-display font-bold text-foreground">Study Alert Preferences</h2>
              <p className="text-sm text-muted-foreground">Control when the app reminds you to review or study</p>
            </div>
          </div>
          <div className="space-y-4">
            {/* SRS toggle + threshold */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-base text-foreground">SRS Due-Card Alert</p>
                <p className="text-sm text-muted-foreground">Notify when ≥ {notifPrefs?.notifSrsThreshold ?? 10} cards are due</p>
              </div>
              <button
                onClick={() => updateNotifPrefs.mutate({ notifSrsEnabled: !(notifPrefs?.notifSrsEnabled ?? true) })}
                disabled={updateNotifPrefs.isPending}
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none flex-shrink-0",
                  (notifPrefs?.notifSrsEnabled ?? true) ? "bg-violet-500" : "bg-slate-200"
                )}
              >
                <span className={cn("inline-block h-4 w-4 transform rounded-full bg-card shadow transition-transform", (notifPrefs?.notifSrsEnabled ?? true) ? "translate-x-6" : "translate-x-1")} />
              </button>
            </div>
            {(notifPrefs?.notifSrsEnabled ?? true) && (
              <div className="flex items-center gap-3">
                <label className="text-xs text-muted-foreground flex-shrink-0">Alert when ≥</label>
                <input
                  type="number" min={1} max={100}
                  defaultValue={notifPrefs?.notifSrsThreshold ?? 10}
                  onChange={e => setSrsThreshold(Number(e.target.value))}
                  className="w-20 border border-border rounded-lg px-2 py-1 text-base text-foreground bg-background"
                />
                <label className="text-xs text-muted-foreground">cards due</label>
                <button
                  onClick={() => { if (srsThreshold !== null) updateNotifPrefs.mutate({ notifSrsThreshold: srsThreshold }); }}
                  className="text-xs text-violet-600 dark:text-violet-400 font-semibold hover:underline"
                >Save</button>
              </div>
            )}
            {/* Exam countdown toggle + threshold */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-base text-foreground">Exam Countdown Alert</p>
                <p className="text-sm text-muted-foreground">Notify when ≤ {notifPrefs?.notifExamDaysThreshold ?? 30} days to exam</p>
              </div>
              <button
                onClick={() => updateNotifPrefs.mutate({ notifExamEnabled: !(notifPrefs?.notifExamEnabled ?? true) })}
                disabled={updateNotifPrefs.isPending}
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none flex-shrink-0",
                  (notifPrefs?.notifExamEnabled ?? true) ? "bg-violet-500" : "bg-slate-200"
                )}
              >
                <span className={cn("inline-block h-4 w-4 transform rounded-full bg-card shadow transition-transform", (notifPrefs?.notifExamEnabled ?? true) ? "translate-x-6" : "translate-x-1")} />
              </button>
            </div>
            {(notifPrefs?.notifExamEnabled ?? true) && (
              <div className="flex items-center gap-3">
                <label className="text-xs text-muted-foreground flex-shrink-0">Alert when ≤</label>
                <input
                  type="number" min={1} max={365}
                  defaultValue={notifPrefs?.notifExamDaysThreshold ?? 30}
                  onChange={e => setExamDaysThreshold(Number(e.target.value))}
                  className="w-20 border border-border rounded-lg px-2 py-1 text-base text-foreground bg-background"
                />
                <label className="text-xs text-muted-foreground">days to exam</label>
                <button
                  onClick={() => { if (examDaysThreshold !== null) updateNotifPrefs.mutate({ notifExamDaysThreshold: examDaysThreshold }); }}
                  className="text-xs text-violet-600 dark:text-violet-400 font-semibold hover:underline"
                >Save</button>
              </div>
            )}
          </div>
        </div>
        {/* Streak Freeze */}
        <div className="studola-card mb-6 bg-card border border-border rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Snowflake className="w-5 h-5 text-blue-500" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-display font-bold text-foreground">Streak Freezes</h2>
              <p className="text-sm text-muted-foreground">Protect your streak when you miss a day — purchase from the XP Shop</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black text-blue-500">{freezeStatus?.freezes ?? 0}</p>
              <p className="text-sm text-muted-foreground">available</p>
            </div>
          </div>
          {(freezeStatus?.freezes ?? 0) === 0 && (
            <p className="text-sm text-muted-foreground mt-2 italic">Buy a Streak Freeze in the XP Shop above to protect your streak.</p>
          )}
        </div>

        </>)}{/* end Settings Tab */}

      </div>
    </AppLayout>
  );
}

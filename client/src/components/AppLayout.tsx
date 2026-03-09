import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Brain, BookOpen, Trophy, User,
  Flame, Star, LogOut, Settings,
  Swords, Users, Sparkles,
  CalendarDays, ClipboardList, Calendar, Heart, TrendingUp, Lightbulb,
  Moon, Sun, Zap, Home, Layers, Target, MessageSquare, ShieldCheck,
  FlaskConical
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";
import { FeedbackWidget } from "@/components/FeedbackWidget";
import { ChangelogModal } from "@/components/ChangelogModal";

// ─── Navigation Architecture ──────────────────────────────────────────────────
// 5 primary tabs. No "More" menu. Every feature has a logical home.

interface NavItem {
  href: string;
  icon: React.ElementType;
  label: string;
  badge?: boolean;
  tourId?: string;
}

interface SubNavItem {
  href: string;
  label: string;
  icon?: React.ElementType;
}

// Primary 5 tabs
const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard",   icon: Home,    label: "Home" },
  { href: "/exam/mcat",   icon: BookOpen, label: "Study",     badge: true, tourId: "tour-study" },
  { href: "/ai-study-hub", icon: Sparkles, label: "Review Builder" },
  { href: "/practice-exams", icon: Target,  label: "Practice" },
  { href: "/profile",     icon: User,    label: "Profile" },
];

// Desktop-only nav items (shown in header but not mobile bottom bar)
const DESKTOP_EXTRA_NAV: NavItem[] = [
  { href: "/leaderboard", icon: Trophy,  label: "Community" },
];

// Sub-navigation per tab — only shown when inside that tab
const SUB_NAV: Record<string, SubNavItem[]> = {
  "/exam/mcat": [
    { href: "/exam/mcat",       label: "Subjects" },
    { href: "/flashcard-search", label: "Flashcards" },
    { href: "/feynman-home",    label: "Feynman Mode" },
    { href: "/my-decks",        label: "My Decks" },
    { href: "/community-decks", label: "Community Decks" },
    { href: "/study-plan",      label: "Study Plan" },
    { href: "/calendar",        label: "Calendar" },
    { href: "/review",          label: "SRS Review" },
  ],
  "/ai-study-hub": [
    { href: "/ai-study-hub",    label: "Review Builder" },
    { href: "/chat",            label: "AI Assistant" },
  ],
  "/practice-exams": [
    { href: "/daily-challenge",  label: "Daily Challenge" },
    { href: "/practice-exams",   label: "Practice Exams" },
    { href: "/practice-test",    label: "Custom Test" },
    { href: "/battles",          label: "Battles" },
  ],
  "/leaderboard": [
    { href: "/leaderboard",  label: "Leaderboard" },
    { href: "/groups",       label: "Study Groups" },
    { href: "/study-rooms",  label: "Study Rooms" },
    { href: "/arena",        label: "Live Arena" },
  ],
  "/profile": [
    { href: "/profile",          label: "Stats" },
    { href: "/score-predictor",  label: "Score Predictor" },
    { href: "/my-why",           label: "My Why" },
    { href: "/wrapped",          label: "Wrapped" },
  ],
};

// Determine which primary tab is active based on current location
// examTabHref is either "/exam/mcat" or "/exam/usmle-step-2-ck" depending on user's study goal
function getActiveTab(location: string, examTabHref = "/exam/mcat"): string | null {
  // Exact match first (check both static nav and the dynamic exam href)
  for (const tab of PRIMARY_NAV) {
    const href = tab.href === "/exam/mcat" ? examTabHref : tab.href;
    if (location === href) return examTabHref;
    if (location === tab.href) return tab.href;
  }
  // Prefix match (most specific first)
  const prefixMap: Array<[string, string]> = [
    ["/exam/mcat", examTabHref],
    ["/exam/usmle-step-2-ck", examTabHref],
    ["/feynman-home", examTabHref],
    ["/feynman/", examTabHref],
    ["/flashcard-search", examTabHref],
    ["/my-decks", examTabHref],
    ["/community-decks", examTabHref],
    ["/decks", examTabHref],
    ["/study-plan", examTabHref],
    ["/calendar", examTabHref],
    ["/review", examTabHref],
    ["/ai-study-hub", "/ai-study-hub"],
    ["/chat", "/ai-study-hub"],
    ["/daily-challenge", "/practice-exams"],
    ["/practice-exams", "/practice-exams"],
    ["/practice-test", "/practice-exams"],
    ["/battles", "/practice-exams"],
    ["/boss-battle", "/practice-exams"],
    ["/test-day", "/practice-exams"],
    ["/leaderboard", "/leaderboard"],
    ["/groups", "/leaderboard"],
    ["/study-rooms", "/leaderboard"],
    ["/arena", "/leaderboard"],
    ["/profile", "/profile"],
    ["/score-predictor", "/profile"],
    ["/my-why", "/profile"],
    ["/wrapped", "/profile"],
    ["/u/", "/profile"],
  ];
  for (const [prefix, tab] of prefixMap) {
    if (location.startsWith(prefix)) return tab;
  }
  return null;
}

// ─── Sub-Navigation Bar ───────────────────────────────────────────────────────
function SubNav({ activeTab, location, navigate, subNavMap, examSlug }: {
  activeTab: string | null;
  location: string;
  navigate: (href: string) => void;
  subNavMap: Record<string, SubNavItem[]>;
  examSlug: string;
}) {
  if (!activeTab || !subNavMap[activeTab]) return null;
  const items = subNavMap[activeTab];

  return (
    <div className="border-b border-border/50 bg-background/80 backdrop-blur-2xl">
      <div
        className="flex items-center gap-0 overflow-x-auto"
        style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
      >
        <div className="shrink-0 w-3 sm:w-6" />
        {items.map((item) => {
          const examHref = `/exam/${examSlug}`;
          const active = location === item.href || (item.href !== examHref && item.href !== "/exam/mcat" && location.startsWith(item.href));
          return (
            <button
              key={item.href}
              onClick={() => navigate(item.href)}
              className={cn(
                "shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] whitespace-nowrap transition-colors relative",
                active
                  ? "text-primary font-semibold"
                  : "font-medium text-muted-foreground hover:text-foreground"
              )}
            >
              {item.icon && <item.icon className="w-3.5 h-3.5 shrink-0" />}
              {item.label}
              {active && (
                <motion.span
                  layoutId="subnav-pill"
                  className="absolute bottom-0 left-3.5 right-3.5 h-[2px] rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
            </button>
          );
        })}
        <div className="shrink-0 w-3 sm:w-6" />
      </div>
    </div>
  );
}
// ─── Mobile Bottom Tab Bar ───────────────────────────────────────────────────────
function MobileTabBar({ location, navigate, activeTab, dueCount, primaryNav }: {
  location: string;
  navigate: (href: string) => void;
  activeTab: string | null;
  dueCount: number;
  primaryNav: NavItem[];
}) {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 safe-area-bottom bg-background/80 backdrop-blur-2xl border-t border-border/50 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
      <div className="flex items-stretch h-[60px]">
        {primaryNav.map((tab) => {         const active = activeTab === tab.href;
          const showBadge = tab.badge && dueCount > 0;
          return (
            <button
              key={tab.href}
              onClick={() => navigate(tab.href)}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-0.5 transition-colors relative pt-1",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-tab-pill"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              <div className="relative">
                <tab.icon className={cn("w-[20px] h-[20px] transition-transform duration-150", active && "scale-110")} />
                {showBadge && (
                  <span className="absolute -top-1 -right-1.5 min-w-[14px] h-3.5 px-0.5 rounded-full bg-red-500 text-white text-[8px] font-bold flex items-center justify-center">
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                )}
              </div>
              <span className={cn("text-[10px] font-semibold leading-none", active ? "text-primary" : "text-muted-foreground/70")}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// ─── Main Layout ──────────────────────────────────────────────────────────────
export default function AppLayout({ children }: { children: React.ReactNode }) {
  // redirectOnUnauthenticated uses the confirmed-unauthenticated guard in useAuth,
  // so it only redirects after the server explicitly returns null (not on errors or
  // transient network failures). This prevents spurious logouts during navigation.
  const { user, isAuthenticated, loading, logout } = useAuth({ redirectOnUnauthenticated: true });
  const { theme, toggleTheme } = useTheme();
  const [location, navigate] = useLocation();

  const { data: stats } = trpc.gamification.stats.useQuery(undefined, { enabled: isAuthenticated });

  // Derive exam slug from user's study goal for dynamic routing
  const studyGoalNav = (user as any)?.studyGoal as string | undefined;
  const examSlugNav = (studyGoalNav === "step2_prep" || studyGoalNav === "med_student_classes")
    ? "usmle-step-2-ck"
    : "mcat";

  // Build dynamic nav with correct exam slug
  const dynamicPrimaryNav = PRIMARY_NAV.map(tab =>
    tab.href === "/exam/mcat" ? { ...tab, href: `/exam/${examSlugNav}` } : tab
  );
  const isClassTrackNav = studyGoalNav === "premed_classes" || studyGoalNav === "med_student_classes";
  const dynamicSubNav: Record<string, SubNavItem[]> = {
    ...SUB_NAV,
    [`/exam/${examSlugNav}`]: isClassTrackNav ? [
      // Class-track: no board exam subjects or MCAT flashcard bank
      { href: "/my-decks",             label: "My Materials" },
      { href: "/community-decks",       label: "Community Decks" },
      { href: "/feynman-home",         label: "Feynman Mode" },
      { href: "/study-plan",           label: "Study Plan" },
      { href: "/calendar",             label: "Calendar" },
      { href: "/review",               label: "SRS Review" },
    ] : [
      { href: `/exam/${examSlugNav}`,  label: "Subjects" },
      { href: "/flashcard-search",     label: "Flashcards" },
      { href: "/feynman-home",         label: "Feynman Mode" },
      { href: "/my-decks",             label: "My Decks" },
      { href: "/community-decks",       label: "Community Decks" },
      { href: "/study-plan",           label: "Study Plan" },
      { href: "/calendar",             label: "Calendar" },
      { href: "/review",               label: "SRS Review" },
    ],
    "/practice-exams": [
      { href: "/daily-challenge",  label: "Daily Challenge" },
      ...(isClassTrackNav ? [] : [{ href: "/practice-exams",   label: "Practice Exams" }]),
      { href: "/practice-test",    label: "Custom Test" },
      { href: "/battles",          label: "Battles" },
    ],
  };
  // Remove the old /exam/mcat key if using a different slug
  if (examSlugNav !== "mcat") delete dynamicSubNav["/exam/mcat"];

  const activeTab = getActiveTab(location, `/exam/${examSlugNav}`);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-violet-400 flex items-center justify-center shadow-lg animate-pulse">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <p className="text-base text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Show a neutral screen while the redirect is in progress.
  // Never call window.location.href in render — it causes infinite loops.
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-violet-400 flex items-center justify-center shadow-lg">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <p className="text-base text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const streak = stats?.streakDays ?? 0;
  const dueCount = stats?.dueCount ?? 0;
  const xpForNextLevel = level * 200;
  const xpProgress = Math.min((xp % xpForNextLevel) / xpForNextLevel, 1);

  const hasSubNav = activeTab !== null && dynamicSubNav[activeTab] !== undefined;

  return (
    <div className="min-h-screen flex flex-col bg-background">

      {/* ── Top Header ── */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-background/80 backdrop-blur-2xl border-b border-border/50 shadow-sm">
        <div className="max-w-screen-xl mx-auto px-4 sm:px-8 h-[60px] flex items-center justify-between gap-4">

          {/* Logo */}
          <button
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2.5 flex-shrink-0 group"
          >
            <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-gradient-to-br from-violet-500 to-violet-400 shadow-lg shadow-violet-500/25">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-800 text-[17px] text-foreground hidden sm:block tracking-tight">Medola</span>
          </button>

          {/* Desktop primary nav — 5 tabs + Community (desktop only) */}
          <nav className="hidden md:flex items-center gap-1 flex-1 justify-center">
            {[...dynamicPrimaryNav, ...DESKTOP_EXTRA_NAV].map((item) => {
              const active = activeTab === item.href;
              const showBadge = item.badge && dueCount > 0;
              return (
                <button
                  key={item.href}
                  id={(item as any).tourId}
                  onClick={() => navigate(item.href)}
                  className={cn(
                    "relative flex items-center gap-1.5 px-4 py-2 rounded-xl medola-card text-[13px] font-semibold transition-all duration-200",
                    active
                      ? "text-primary bg-primary/8 font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-xl medola-card bg-primary/10 dark:bg-primary/15"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <item.icon className="w-4 h-4 shrink-0 relative z-10" />
                  <span className="relative z-10">{item.label}</span>
                  {showBadge && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center z-20">
                      {dueCount > 99 ? "99+" : dueCount}
                    </span>
                  )}
                </button>
              );
            })}
            {/* Admin Panel — only for admin users */}
            {user?.role === "admin" && (
              <button
                onClick={() => navigate("/admin")}
                className={cn(
                  "relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl medola-card text-[13px] font-semibold transition-all duration-150",
                  location === "/admin"
                    ? "text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Admin
              </button>
            )}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* XP chip */}
            <button
              onClick={() => navigate("/profile")}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl medola-card bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/15 transition-colors"
            >
              <Star className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-bold text-amber-400">{xp.toLocaleString()}</span>
              <span className="text-[10px] text-amber-500/70 font-semibold">Lv.{level}</span>
            </button>
            {/* Streak chip */}
            {streak > 0 && (
              <div className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-xl medola-card bg-orange-500/10 border border-orange-500/20">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span className="text-xs font-bold text-orange-400">{streak}</span>
              </div>
            )}
            {/* Changelog bell */}
            <ChangelogModal />
            {/* Theme toggle */}
            <button
              onClick={() => toggleTheme?.()}
              className="hidden md:flex p-2 rounded-xl medola-card hover:bg-muted transition-colors text-muted-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {/* User avatar dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="hidden md:flex items-center gap-1.5 px-2 py-1.5 rounded-xl medola-card hover:bg-muted transition-colors"
                  title="Account"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-violet-400 flex items-center justify-center text-white font-bold text-[11px]">
                    {user?.name?.[0]?.toUpperCase() ?? "U"}
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 medola-card">
                <div className="px-3 py-2">
                  <p className="text-base font-medium truncate">{user?.name ?? "User"}</p>
                  <p className="text-sm text-muted-foreground truncate">{user?.email ?? ""}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/profile")}>
                  <User className="w-4 h-4 mr-2" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => logout()} className="text-red-600 dark:text-red-400 focus:text-red-600 dark:text-red-400">
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* XP progress bar */}
        <div className="h-[3px] bg-border/30">
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-violet-400 to-fuchsia-400 transition-all duration-1000 ease-out shadow-[0_0_12px_rgba(167,139,250,0.6)]  rounded-full"
            style={{ width: `${xpProgress * 100}%` }}
          />
        </div>

        {/* Sub-navigation — only shown when inside a tab that has sub-items */}
        <SubNav activeTab={activeTab} location={location} navigate={navigate} subNavMap={dynamicSubNav} examSlug={examSlugNav} />
      </header>

      {/* ── Page Content ── */}
      {/* pt accounts for: 60px header + 2px XP bar + 44px sub-nav (when present) */}
      <main className={cn(
        "flex-1 pb-[72px] md:pb-0",
        hasSubNav ? "pt-[108px]" : "pt-[64px]"
      )}>
        {children}
      </main>

      {/* ── Feedback Widget ── */}
      <FeedbackWidget />

      {/* ── Mobile Bottom Tab Bar ── */}
      <MobileTabBar
        location={location}
        navigate={navigate}
        activeTab={activeTab}
        dueCount={dueCount}
        primaryNav={dynamicPrimaryNav}
      />

    </div>
  );
}

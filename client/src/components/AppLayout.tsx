import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Brain, BookOpen, Trophy, User, MessageSquare,
  Flame, Star, LogOut, X, ChevronDown,
  Swords, ShieldCheck, Users, Sparkles,
  CalendarDays, ClipboardList, Calendar, Heart, TrendingUp, Lightbulb,
  Moon, Sun, Zap, MoreHorizontal, Home, Menu, Layers
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";
import { FeedbackWidget } from "@/components/FeedbackWidget";
import { ChangelogModal } from "@/components/ChangelogModal";

// ─── Route definitions ────────────────────────────────────────────────────────

// Primary nav — 5 items max on desktop + mobile
const PRIMARY_NAV = [
  { href: "/dashboard",    icon: Home,     label: "Home",    badge: false },
  { href: "/exam/mcat",    icon: BookOpen, label: "Study",   badge: true, tourId: "tour-study" },
  { href: "/leaderboard",  icon: Trophy,   label: "Ranks",   badge: false },
  { href: "/ai-study-hub", icon: Zap,      label: "AI Hub",  badge: false, tourId: "tour-ai-study-hub" },
  { href: "/profile",      icon: User,     label: "Profile", badge: false },
];

// Mobile bottom tab bar — same 5 tabs
const MOBILE_TABS = [
  { href: "/dashboard",    icon: Home,     label: "Home"    },
  { href: "/exam/mcat",    icon: BookOpen, label: "Study",  badge: true },
  { href: "/leaderboard",  icon: Trophy,   label: "Ranks"   },
  { href: "/ai-study-hub", icon: Zap,      label: "AI Hub"  },
  { href: "/profile",      icon: User,     label: "Profile" },
];

// Everything else goes in the "More" drawer — reorganized into 3 groups
interface MoreItem { href: string; icon: React.ElementType; label: string; group: string }
const MORE_ITEMS: MoreItem[] = [
  // Study Tools
  { href: "/daily-challenge",  icon: CalendarDays,  label: "Daily Challenge",    group: "Study Tools" },
  { href: "/practice-exams",   icon: ClipboardList, label: "Practice Exams",     group: "Study Tools" },
  { href: "/study-plan",       icon: Calendar,      label: "Study Plan",         group: "Study Tools" },
  { href: "/feynman-home",     icon: Lightbulb,     label: "Feynman Mode",       group: "Study Tools" },
  { href: "/my-decks",         icon: Layers,        label: "My Decks",           group: "Study Tools" },
  { href: "/chat",             icon: MessageSquare, label: "AI Tutor",           group: "Study Tools" },
  { href: "/practice-test",    icon: ClipboardList, label: "Custom Practice Test", group: "Study Tools" },
  // Community
  { href: "/battles",          icon: Swords,        label: "Battles",            group: "Community" },
  { href: "/study-rooms",      icon: Users,         label: "Study Rooms",        group: "Community" },
  { href: "/groups",           icon: Users,         label: "Groups",             group: "Community" },
  { href: "/arena",            icon: Zap,           label: "Live Arena",         group: "Community" },
  // Progress
  { href: "/score-predictor",  icon: TrendingUp,    label: "Score Predictor",   group: "Progress" },
  { href: "/calendar",         icon: CalendarDays,  label: "Study Calendar",    group: "Progress" },
  { href: "/my-why",           icon: Heart,         label: "My Why",            group: "Progress" },
  { href: "/wrapped",          icon: Sparkles,      label: "Wrapped",           group: "Progress" },
  { href: "/admin",            icon: ShieldCheck,   label: "Admin Panel",       group: "Admin" },
];

// ─── Desktop "More" Dropdown ──────────────────────────────────────────────────
function MoreDropdown({
  location,
  navigate,
}: {
  location: string;
  navigate: (href: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const groups = Array.from(new Set(MORE_ITEMS.map((i) => i.group)));

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150",
          open ? "bg-slate-100 text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
        )}
      >
        <MoreHorizontal className="w-4 h-4" />
        More
        <ChevronDown className={cn("w-3 h-3 transition-transform duration-200", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-2 w-64 bg-white dark:bg-card border border-border rounded-2xl shadow-xl z-50 py-2 overflow-hidden">
          {groups.map((group) => (
            <div key={group}>
              <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">
                {group}
              </p>
              {MORE_ITEMS.filter((i) => i.group === group).map((item) => {
                const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
                return (
                  <button
                    key={item.href}
                    onClick={() => { navigate(item.href); setOpen(false); }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors",
                      active ? "bg-teal-50 text-teal-700" : "text-muted-foreground hover:text-foreground hover:bg-slate-50"
                    )}
                  >
                    <item.icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Mobile Side Drawer ───────────────────────────────────────────────────────
function MobileDrawer({
  open,
  onClose,
  location,
  navigate,
  user,
  xp,
  level,
  streak,
  logout,
  toggleTheme,
  theme,
}: {
  open: boolean;
  onClose: () => void;
  location: string;
  navigate: (href: string) => void;
  user: any;
  xp: number;
  level: number;
  streak: number;
  logout: () => void;
  toggleTheme?: () => void;
  theme?: string;
}) {
  if (!open) return null;
  const groups = Array.from(new Set(MORE_ITEMS.map((i) => i.group)));

  return (
    <div className="fixed inset-0 z-50 md:hidden" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div
        className="absolute top-0 right-0 bottom-0 w-[82vw] max-w-xs bg-white dark:bg-card shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* User header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-gradient-to-r from-teal-50 to-cyan-50 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {user?.name?.[0]?.toUpperCase() ?? "U"}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-foreground truncate">{user?.name ?? "Student"}</p>
              <p className="text-xs text-muted-foreground">{xp.toLocaleString()} XP · Lv.{level}{streak > 0 ? ` · 🔥${streak}d` : ""}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-black/5 transition-colors flex-shrink-0">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Nav items */}
        <div className="flex-1 overflow-y-auto py-2">
          {groups.map((group) => (
            <div key={group} className="mb-1">
              <p className="px-5 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">
                {group}
              </p>
              {MORE_ITEMS.filter((i) => i.group === group).map((item) => {
                const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
                return (
                  <button
                    key={item.href}
                    onClick={() => { navigate(item.href); onClose(); }}
                    className={cn(
                      "w-full flex items-center gap-3 px-5 py-3 text-sm font-semibold transition-colors",
                      active
                        ? "bg-teal-50 text-teal-700 border-r-[3px] border-teal-500"
                        : "text-muted-foreground hover:text-foreground hover:bg-slate-50"
                    )}
                  >
                    <item.icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="border-t border-border px-3 py-3 space-y-1 flex-shrink-0">
          <button
            onClick={() => toggleTheme?.()}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-slate-50 transition-colors"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
          <button
            onClick={() => logout()}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Layout ──────────────────────────────────────────────────────────────
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [location, navigate] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: stats } = trpc.gamification.stats.useQuery(undefined, { enabled: isAuthenticated });

  // Wait for auth check to complete before redirecting
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg animate-pulse">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
          </div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    window.location.href = "/login";
    return null;
  }

  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const streak = stats?.streakDays ?? 0;
  const dueCount = stats?.dueCount ?? 0;
  const xpForNextLevel = level * 200;
  const xpProgress = Math.min((xp % xpForNextLevel) / xpForNextLevel, 1);

  return (
    <div className="min-h-screen flex flex-col bg-background">

      {/* ── Desktop + Mobile Top Header ── */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-white dark:bg-card/95 backdrop-blur-md border-b border-border">
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 h-[60px] flex items-center justify-between gap-3">

          {/* Logo */}
          <button
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2 flex-shrink-0 group"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-sm group-hover:shadow-md transition-shadow">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-base text-foreground hidden sm:block">MedPass</span>
          </button>

          {/* Desktop flat nav */}
          <nav className="hidden md:flex items-center gap-0.5 flex-1 justify-center">
            {PRIMARY_NAV.map((item) => {
              const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
              const showBadge = item.badge && dueCount > 0;
              return (
                <button
                  key={item.href}
                  id={(item as any).tourId}
                  onClick={() => navigate(item.href)}
                  className={cn(
                    "relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150",
                    active
                      ? "bg-teal-50 text-teal-700"
                      : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
                  )}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  {item.label}
                  {showBadge && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {dueCount > 99 ? "99+" : dueCount}
                    </span>
                  )}
                </button>
              );
            })}
            <MoreDropdown location={location} navigate={navigate} />
          </nav>

          {/* Right side chips */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* XP chip */}
            <button
              onClick={() => navigate("/profile")}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-colors"
            >
              <Star className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-xs font-bold text-amber-700">{xp.toLocaleString()}</span>
              <span className="text-[10px] text-amber-500 font-semibold">Lv.{level}</span>
            </button>
            {/* Streak chip */}
            {streak > 0 && (
              <div className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-xl bg-orange-50 border border-orange-200">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                <span className="text-xs font-bold text-orange-600">{streak}</span>
              </div>
            )}
            {/* Changelog bell */}
            <ChangelogModal />
            {/* Theme toggle — desktop only */}
            <button
              onClick={() => toggleTheme?.()}
              className="hidden md:flex p-2 rounded-xl hover:bg-slate-100 transition-colors text-muted-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {/* Sign out — desktop */}
            <button
              onClick={() => logout()}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition-colors text-muted-foreground hover:text-foreground text-sm font-semibold"
              title="Sign out"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center text-white font-bold text-[10px]">
                {user?.name?.[0]?.toUpperCase() ?? "U"}
              </div>
            </button>
            {/* Mobile hamburger */}
            <button
              className="md:hidden p-2 rounded-xl hover:bg-slate-100 transition-colors text-muted-foreground"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* XP progress bar */}
        <div className="h-[2px] bg-slate-100">
          <div
            className="h-full bg-gradient-to-r from-teal-400 to-cyan-500 transition-all duration-700"
            style={{ width: `${xpProgress * 100}%` }}
          />
        </div>
      </header>

      {/* ── Mobile Side Drawer ── */}
      <MobileDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        location={location}
        navigate={navigate}
        user={user}
        xp={xp}
        level={level}
        streak={streak}
        logout={logout}
        toggleTheme={toggleTheme}
        theme={theme}
      />

      {/* ── Page Content ── */}
      <main className="flex-1 pt-[62px] pb-[72px] md:pb-0">
        {children}
      </main>

      {/* ── Feedback Widget ── */}
      <FeedbackWidget />

      {/* ── Mobile Bottom Tab Bar ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-card/95 backdrop-blur-md border-t border-border safe-area-bottom">
        <div className="flex items-stretch h-[64px]">
          {MOBILE_TABS.map((tab) => {
            const active = location === tab.href || (tab.href !== "/dashboard" && location.startsWith(tab.href));
            const showBadge = (tab as any).badge && dueCount > 0;
            return (
              <button
                key={tab.href}
                onClick={() => navigate(tab.href)}
                className={cn(
                  "flex-1 flex flex-col items-center justify-center gap-0.5 transition-colors relative pt-1",
                  active ? "text-teal-600" : "text-muted-foreground"
                )}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-teal-500" />
                )}
                <div className="relative">
                  <tab.icon className={cn("w-[22px] h-[22px] transition-transform duration-150", active && "scale-110")} />
                  {showBadge && (
                    <span className="absolute -top-1 -right-1.5 min-w-[14px] h-3.5 px-0.5 rounded-full bg-red-500 text-white text-[8px] font-bold flex items-center justify-center">
                      {dueCount > 99 ? "99+" : dueCount}
                    </span>
                  )}
                </div>
                <span className={cn("text-[10px] font-semibold leading-none", active ? "text-teal-600" : "text-muted-foreground/70")}>
                  {tab.label}
                </span>
              </button>
            );
          })}
          {/* More tab */}
          <button
            onClick={() => setMobileOpen(true)}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 text-muted-foreground pt-1"
          >
            <MoreHorizontal className="w-[22px] h-[22px]" />
            <span className="text-[10px] font-semibold leading-none text-muted-foreground/70">More</span>
          </button>
        </div>
      </nav>

    </div>
  );
}

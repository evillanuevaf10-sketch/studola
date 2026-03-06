import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Brain, BookOpen, LayoutDashboard, Trophy, User, MessageSquare,
  Flame, Star, LogOut, Menu, X, ChevronRight, ChevronDown,
  Swords, ShieldCheck, Users, Rss, Dices, HelpCircle, Sparkles,
  CalendarDays, ClipboardList, Calendar, Heart, TrendingUp, Lightbulb,
  Moon, Sun, Zap
} from "lucide-react";
import { useState, useMemo, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";

// ─── Nav structure ────────────────────────────────────────────────────────────
interface NavItem {
  href: string;
  icon: React.ElementType;
  label: string;
  badge?: boolean; // true = show dueCount badge
  tourId?: string;
}

interface NavGroup {
  label: string;
  icon: React.ElementType;
  items: NavItem[];
}

const studyGroup: NavGroup = {
  label: "Study",
  icon: BookOpen,
  items: [
    { href: "/exam/mcat", icon: BookOpen, label: "Flashcards & Quizzes", badge: true },
    { href: "/practice-exams", icon: ClipboardList, label: "Practice Exams" },
    { href: "/study-plan", icon: Calendar, label: "Study Plan" },
    { href: "/plan-templates", icon: ClipboardList, label: "Plan Templates" },
    { href: "/spin", icon: Dices, label: "Spin & Study" },
    { href: "/chat", icon: MessageSquare, label: "AI Tutor" },
    { href: "/daily-challenge", icon: CalendarDays, label: "Daily Challenge" },
    { href: "/study-rooms", icon: Users, label: "Study Rooms" },
    { href: "/feynman-home", icon: Lightbulb, label: "Feynman Mode" },
    { href: "/ai-study-hub", icon: Zap, label: "AI Study Hub", tourId: "tour-ai-study-hub" },
  ],
};

const communityGroup: NavGroup = {
  label: "Community",
  icon: Users,
  items: [
    { href: "/feed", icon: Rss, label: "Feed" },
    { href: "/leaderboard", icon: Trophy, label: "Leaderboard" },
    { href: "/battles", icon: Swords, label: "Battles" },
    { href: "/groups", icon: Users, label: "Groups" },
    { href: "/community-questions", icon: HelpCircle, label: "Community Q&A" },
  ],
};

const progressGroup: NavGroup = {
  label: "Progress",
  icon: LayoutDashboard,
  items: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/calendar", icon: CalendarDays, label: "Study Calendar" },
    { href: "/score-predictor", icon: TrendingUp, label: "Score Predictor" },
    { href: "/my-why", icon: Heart, label: "My Why" },
    { href: "/wrapped", icon: Sparkles, label: "Wrapped" },
    { href: "/profile", icon: User, label: "Profile" },
  ],
};

const adminGroup: NavGroup = {
  label: "Admin",
  icon: ShieldCheck,
  items: [
    { href: "/admin", icon: ShieldCheck, label: "Admin Panel" },
  ],
};

// ─── Dropdown Menu ────────────────────────────────────────────────────────────
function NavDropdown({
  group,
  location,
  navigate,
  dueCount,
}: {
  group: NavGroup;
  location: string;
  navigate: (href: string) => void;
  dueCount: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const isGroupActive = group.items.some(
    (item) => location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href))
  );

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200",
          isGroupActive
            ? "nav-active"
            : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
        )}
      >
        <group.icon className="w-4 h-4" />
        {group.label}
        <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1.5 w-52 bg-white border border-border rounded-xl shadow-lg z-50 py-1.5 overflow-hidden">
          {group.items.map((item) => {
            const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
            const showBadge = item.badge && dueCount > 0;
            return (
              <button
                key={item.href}
                id={item.tourId}
                onClick={() => { navigate(item.href); setOpen(false); }}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-teal-50 text-teal-700"
                    : "text-muted-foreground hover:text-foreground hover:bg-slate-50"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <item.icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </div>
                {showBadge && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Mobile Group Section ─────────────────────────────────────────────────────
function MobileGroup({
  group,
  location,
  navigate,
  dueCount,
  onNavigate,
}: {
  group: NavGroup;
  location: string;
  navigate: (href: string) => void;
  dueCount: number;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(true); // default open on mobile

  return (
    <div className="mb-1">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider"
      >
        <div className="flex items-center gap-2">
          <group.icon className="w-3.5 h-3.5" />
          {group.label}
        </div>
        <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", !open && "-rotate-90")} />
      </button>
      {open && (
        <div className="space-y-0.5 pl-1">
          {group.items.map((item) => {
            const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
            const showBadge = item.badge && dueCount > 0;
            return (
              <button
                key={item.href}
                id={item.tourId ? `${item.tourId}-mobile` : undefined}
                onClick={() => { navigate(item.href); onNavigate(); }}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-semibold transition-all",
                  active
                    ? "nav-active"
                    : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
                )}
              >
                <div className="flex items-center gap-3">
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </div>
                {showBadge && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Main Layout ──────────────────────────────────────────────────────────────
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [location, navigate] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: stats } = trpc.gamification.stats.useQuery(undefined, { enabled: isAuthenticated });

  const groups = useMemo(
    () =>
      user?.role === "admin"
        ? [studyGroup, communityGroup, progressGroup, adminGroup]
        : [studyGroup, communityGroup, progressGroup],
    [user?.role]
  );

  if (!isAuthenticated) {
    window.location.href = getLoginUrl();
    return null;
  }

  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const streak = stats?.streakDays ?? 0;
  const dueCount = stats?.dueCount ?? 0;
  const xpForNextLevel = level * 200;
  const xpProgress = Math.min((xp % xpForNextLevel) / xpForNextLevel, 1);

  return (
    <div className="min-h-screen flex flex-col">
      {/* ── Top Nav ── */}
      <header className="fixed top-0 left-0 right-0 z-50 nav-glass">
        <div className="container h-16 flex items-center justify-between">
          {/* Logo */}
          <button onClick={() => navigate("/dashboard")} className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center flex-shrink-0">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight text-foreground hidden sm:block">
              MedPass
            </span>
          </button>

          {/* Desktop Nav — grouped dropdowns */}
          <nav className="hidden md:flex items-center gap-1">
            {groups.map((group) => (
              <NavDropdown
                key={group.label}
                group={group}
                location={location}
                navigate={navigate}
                dueCount={dueCount}
              />
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Streak */}
            {streak > 0 && (
              <div className="hidden sm:flex items-center gap-1 streak-badge">
                <Flame className="w-3.5 h-3.5 flame-pulse" />
                {streak}
              </div>
            )}

            {/* XP pill */}
            <div className="hidden sm:flex items-center gap-1.5 bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-full">
              <Star className="w-3.5 h-3.5 text-yellow-400" />
              <span className="text-xs font-bold text-teal-700">{xp} XP</span>
              <span className="text-xs text-teal-600">Lv.{level}</span>
            </div>

            {/* Theme toggle */}
            <button
              onClick={() => toggleTheme?.()}
              className="hidden sm:flex items-center justify-center w-8 h-8 rounded-full hover:bg-secondary/60 transition-colors text-muted-foreground"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {/* Avatar dropdown */}
            <div className="relative group hidden md:block">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center cursor-pointer text-white font-bold text-sm">
                {user?.name?.[0]?.toUpperCase() ?? "U"}
              </div>
              <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-border rounded-xl p-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 shadow-lg z-50">
                <div className="px-3 py-2 border-b border-border/40 mb-1">
                  <p className="text-sm font-bold text-foreground truncate">{user?.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                </div>
                <button
                  onClick={() => navigate("/profile")}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-slate-100 transition-colors"
                >
                  <User className="w-4 h-4" />
                  Profile
                </button>
                <button
                  onClick={() => toggleTheme?.()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-slate-100 transition-colors"
                >
                  {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </button>
                <button
                  onClick={() => logout()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            </div>

            {/* Mobile menu toggle */}
            <button
              className="md:hidden p-2 rounded-xl hover:bg-secondary/60 transition-colors text-muted-foreground"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* XP progress bar */}
        <div className="xp-bar rounded-none h-[3px]">
          <div className="xp-bar-fill" style={{ width: `${xpProgress * 100}%` }} />
        </div>
      </header>

      {/* ── Mobile Drawer ── */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="absolute top-[67px] left-0 right-0 bg-white border-b border-border p-4 shadow-lg max-h-[calc(100vh-67px)] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* User info */}
            <div className="flex items-center gap-3 mb-4 p-3 rounded-xl bg-teal-50 border border-teal-100">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center text-white font-bold flex-shrink-0">
                {user?.name?.[0]?.toUpperCase() ?? "U"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-foreground truncate">{user?.name}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <Star className="w-3 h-3 text-yellow-400" />
                  <span className="text-xs text-muted-foreground">{xp} XP · Lv.{level}</span>
                  {streak > 0 && (
                    <>
                      <Flame className="w-3 h-3 text-orange-400" />
                      <span className="text-xs text-muted-foreground">{streak}d streak</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Grouped nav */}
            {groups.map((group) => (
              <MobileGroup
                key={group.label}
                group={group}
                location={location}
                navigate={navigate}
                dueCount={dueCount}
                onNavigate={() => setMobileOpen(false)}
              />
            ))}

            <div className="mt-2 pt-2 border-t border-border/40 space-y-1">
              <button
                onClick={() => toggleTheme?.()}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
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
      )}

      {/* ── Page Content ── */}
      <main className="flex-1 pt-[67px]">
        {children}
      </main>
    </div>
  );
}

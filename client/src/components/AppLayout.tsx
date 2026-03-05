import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Brain, BookOpen, LayoutDashboard, Trophy, User, MessageSquare, Flame, Star, LogOut, Menu, X, ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/study", icon: BookOpen, label: "Study" },
  { href: "/leaderboard", icon: Trophy, label: "Leaderboard" },
  { href: "/chat", icon: MessageSquare, label: "AI Tutor" },
  { href: "/profile", icon: User, label: "Profile" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [location, navigate] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: stats } = trpc.gamification.stats.useQuery(undefined, { enabled: isAuthenticated });

  if (!isAuthenticated) {
    window.location.href = getLoginUrl();
    return null;
  }

  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const streak = stats?.streakDays ?? 0;
  const xpForNextLevel = level * 200;
  const xpProgress = Math.min((xp % xpForNextLevel) / xpForNextLevel, 1);

  return (
    <div className="min-h-screen flex flex-col">
      {/* ── Top Nav ── */}
      <header className="fixed top-0 left-0 right-0 z-50 nav-glass">
        <div className="container h-16 flex items-center justify-between">
          {/* Logo */}
          <button onClick={() => navigate("/dashboard")} className="flex items-center gap-2.5 group">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105"
              style={{
                background: "linear-gradient(145deg, oklch(0.54 0.20 196), oklch(0.44 0.22 215))",
                boxShadow: "0 2px 8px oklch(0.50 0.19 196 / 0.35), 0 1px 0 oklch(1 0 0 / 0.15) inset",
              }}
            >
              <Brain className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="font-display font-extrabold text-lg tracking-tight text-foreground hidden sm:block">
              MedPass
            </span>
          </button>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
              return (
                <button
                  key={item.href}
                  onClick={() => navigate(item.href)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200",
                    active
                      ? "nav-active"
                      : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
                  )}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {/* Streak */}
            {streak > 0 && (
              <div className="hidden sm:flex items-center gap-1 streak-badge">
                <Flame className="w-3.5 h-3.5 flame-pulse" />
                {streak}
              </div>
            )}

            {/* XP pill */}
            <div
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border"
              style={{
                background: "oklch(0.50 0.19 196 / 0.07)",
                borderColor: "oklch(0.50 0.19 196 / 0.22)",
                boxShadow: "0 1px 0 oklch(1 0 0 / 0.60) inset",
              }}
            >
              <Star className="w-3.5 h-3.5 text-yellow-400" />
              <span className="text-xs font-extrabold" style={{ color: "oklch(0.36 0.19 196)" }}>{xp} XP</span>
              <span className="text-xs font-semibold" style={{ color: "oklch(0.46 0.15 196)" }}>Lv.{level}</span>
            </div>

            {/* Avatar dropdown */}
            <div className="relative group hidden md:block">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer text-white font-extrabold text-sm transition-transform hover:scale-105"
                style={{
                  background: "linear-gradient(145deg, oklch(0.54 0.20 196), oklch(0.44 0.22 215))",
                  boxShadow: "0 2px 6px oklch(0.50 0.19 196 / 0.30), 0 1px 0 oklch(1 0 0 / 0.15) inset",
                }}
              >
                {user?.name?.[0]?.toUpperCase() ?? "U"}
              </div>
              <div
                className="absolute right-0 top-full mt-2 w-48 bg-card border border-border/60 rounded-xl p-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50"
                style={{ boxShadow: "0 0 0 1px oklch(0 0 0 / 0.04), 0 4px 16px oklch(0 0 0 / 0.12), 0 16px 48px oklch(0 0 0 / 0.08)" }}
              >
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
            className="absolute top-[67px] left-0 right-0 bg-white border-b border-border p-4 shadow-lg"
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

            <div className="space-y-1">
              {navItems.map((item) => {
                const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
                return (
                  <button
                    key={item.href}
                    onClick={() => { navigate(item.href); setMobileOpen(false); }}
                    className={cn(
                      "w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all",
                      active
                        ? "nav-active"
                        : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon className="w-4 h-4" />
                      {item.label}
                    </div>
                    <ChevronRight className="w-4 h-4 opacity-40" />
                  </button>
                );
              })}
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

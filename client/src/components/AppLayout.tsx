import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Activity, BookOpen, LayoutDashboard, Trophy, User, MessageSquare, Flame, Star, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/exam/step1", icon: BookOpen, label: "Study" },
  { href: "/leaderboard", icon: Trophy, label: "Leaderboard" },
  { href: "/chat", icon: MessageSquare, label: "AI Tutor" },
  { href: "/profile", icon: User, label: "Profile" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, logout } = useAuth();
  const [location, navigate] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: stats } = trpc.gamification.stats.useQuery(undefined, { enabled: isAuthenticated });

  if (!isAuthenticated) {
    window.location.href = getLoginUrl();
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Nav — white, clean */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-border h-14 shadow-sm">
        <div className="container h-full flex items-center justify-between">
          {/* Logo */}
          <button onClick={() => navigate("/dashboard")} className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-lg text-foreground hidden sm:block">MedPass</span>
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
                    "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
                  )}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Stats + User */}
          <div className="flex items-center gap-3">
            {stats && (
              <div className="hidden sm:flex items-center gap-3 text-sm">
                <div className="flex items-center gap-1.5 text-orange-500">
                  <Flame className="w-4 h-4 flame-pulse" />
                  <span className="font-semibold">{stats.streakDays}</span>
                </div>
                <div className="flex items-center gap-1.5 text-yellow-500">
                  <Star className="w-4 h-4" />
                  <span className="font-semibold">{stats.xp} XP</span>
                </div>
                <div className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold border border-primary/20">
                  Lv.{stats.level}
                </div>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logout()}
              className="hidden md:flex text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-4 h-4" />
            </Button>
            {/* Mobile menu toggle */}
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Nav Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div
            className="absolute top-14 left-0 right-0 bg-white border-b border-border p-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {stats && (
              <div className="flex items-center gap-4 mb-4 pb-4 border-b border-border">
                <div className="flex items-center gap-1.5 text-orange-500">
                  <Flame className="w-4 h-4 flame-pulse" />
                  <span className="font-semibold text-sm">{stats.streakDays} day streak</span>
                </div>
                <div className="flex items-center gap-1.5 text-yellow-500">
                  <Star className="w-4 h-4" />
                  <span className="font-semibold text-sm">{stats.xp} XP</span>
                </div>
                <div className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">Lv.{stats.level}</div>
              </div>
            )}
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => {
                const active = location === item.href || (item.href !== "/dashboard" && location.startsWith(item.href));
                return (
                  <button
                    key={item.href}
                    onClick={() => { navigate(item.href); setMobileOpen(false); }}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors text-left",
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
                    )}
                  >
                    <item.icon className="w-5 h-5" />
                    {item.label}
                  </button>
                );
              })}
              <button
                onClick={() => logout()}
                className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-slate-100 transition-colors"
              >
                <LogOut className="w-5 h-5" />
                Sign Out
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pt-14">
        {children}
      </main>
    </div>
  );
}

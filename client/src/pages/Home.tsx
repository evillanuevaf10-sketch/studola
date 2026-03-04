import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { useEffect } from "react";
import { useLocation } from "wouter";
import {
  Zap, Trophy, Brain, Flame, Star, ArrowRight,
  CheckCircle, Sparkles, BookOpen, Target, Lock, ChevronRight
} from "lucide-react";

const FEATURES = [
  {
    icon: Brain,
    title: "Active Recall",
    desc: "Flashcards engineered for deep memory encoding — not passive reading.",
    color: "text-purple-400",
    bg: "stat-card-purple",
  },
  {
    icon: Zap,
    title: "Spaced Repetition",
    desc: "SM-2 algorithm surfaces your weak cards exactly when you're about to forget them.",
    color: "text-green-400",
    bg: "stat-card-green",
  },
  {
    icon: Trophy,
    title: "Gamified Progress",
    desc: "XP, streaks, badges, and a leaderboard that makes studying feel like a game.",
    color: "text-pink-400",
    bg: "stat-card-pink",
  },
  {
    icon: Target,
    title: "Pass-to-Unlock",
    desc: "Score 80%+ on a quiz to unlock the next topic. No skipping. No shortcuts.",
    color: "text-orange-400",
    bg: "stat-card-orange",
  },
  {
    icon: Sparkles,
    title: "AI Tutor",
    desc: "Ask anything. Get high-yield explanations tailored to your weak areas.",
    color: "text-purple-400",
    bg: "stat-card-purple",
  },
  {
    icon: BookOpen,
    title: "All Exams",
    desc: "MCAT and USMLE Step 2 CK — one app, every exam you need to conquer.",
    color: "text-green-400",
    bg: "stat-card-green",
  },
];

const STATS = [
  { value: "500+", label: "Flashcards" },
  { value: "290+", label: "Quiz Questions" },
  { value: "10", label: "Topics" },
  { value: "2", label: "Exams" },
];

const STEPS = [
  { step: "01", title: "Pick your exam", desc: "MCAT or Step 2 CK — choose your battlefield." },
  { step: "02", title: "Learn with flashcards", desc: "Flip, swipe, and record audio answers on the go." },
  { step: "03", title: "Quiz until you pass", desc: "80% threshold unlocks the next topic. No cheating." },
  { step: "04", title: "Level up", desc: "Earn XP, climb the leaderboard, flex your badges." },
];

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate("/dashboard");
    }
  }, [loading, isAuthenticated, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* ── Nav ── */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-border/40">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl btn-gradient flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight text-foreground">
              Med<span className="gradient-text">Pass</span>
            </span>
          </div>
          <a
            href={getLoginUrl()}
            className="btn-gradient px-5 py-2 text-sm font-bold text-white rounded-full"
          >
            Get Started Free
          </a>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative pt-32 pb-24 px-4 overflow-hidden">
        {/* Background orbs */}
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute top-20 left-1/2 -translate-x-1/2 w-[700px] h-[400px] rounded-full opacity-20 blur-3xl"
            style={{ background: "radial-gradient(ellipse, oklch(0.64 0.28 295), transparent 70%)" }}
          />
          <div
            className="absolute top-40 right-10 w-64 h-64 rounded-full opacity-10 blur-3xl"
            style={{ background: "oklch(0.78 0.22 145)" }}
          />
          <div
            className="absolute bottom-10 left-10 w-48 h-48 rounded-full opacity-10 blur-3xl"
            style={{ background: "oklch(0.75 0.26 330)" }}
          />
        </div>

        <div className="container relative text-center max-w-4xl mx-auto">
          {/* Pill badge */}
          <div className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-sm font-semibold text-purple-300 mb-8 border border-purple-500/30">
            <Sparkles className="w-4 h-4" />
            The only MCAT + Step 2 app you need
          </div>

          <h1 className="text-5xl sm:text-6xl md:text-7xl font-black leading-[1.05] tracking-tight mb-6">
            Study smarter.{" "}
            <span className="shimmer-text">Pass faster.</span>
            <br />
            <span className="gradient-text">Level up.</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            Gamified flashcards + spaced repetition + AI tutor. Built for Gen Z med students who want to actually enjoy studying — and actually pass.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <a
              href={getLoginUrl()}
              className="btn-gradient px-8 py-4 text-base font-bold text-white rounded-full flex items-center gap-2 w-full sm:w-auto justify-center"
            >
              Start studying free
              <ArrowRight className="w-4 h-4" />
            </a>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle className="w-4 h-4 text-green-400" />
              No credit card required
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
            {STATS.map((s) => (
              <div key={s.label} className="glass-card p-4 text-center">
                <div className="text-2xl font-black gradient-text">{s.value}</div>
                <div className="text-xs text-muted-foreground mt-1 font-medium">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="py-20 px-4">
        <div className="container max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-sm font-semibold text-green-400 mb-4 border border-green-500/30">
              <Zap className="w-4 h-4" />
              How it works
            </div>
            <h2 className="text-4xl sm:text-5xl font-black tracking-tight">
              Four steps to{" "}
              <span className="gradient-text-pink">dominate</span> your exam
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s, i) => (
              <div key={s.step} className="glass-card p-6 relative group">
                <div className="text-5xl font-black gradient-text opacity-30 mb-4 leading-none">{s.step}</div>
                <h3 className="font-bold text-lg mb-2 text-foreground">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
                {i < STEPS.length - 1 && (
                  <ChevronRight className="hidden lg:block absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="py-20 px-4">
        <div className="container max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-sm font-semibold text-purple-300 mb-4 border border-purple-500/30">
              <Star className="w-4 h-4" />
              Features
            </div>
            <h2 className="text-4xl sm:text-5xl font-black tracking-tight">
              Everything you need,{" "}
              <span className="gradient-text">nothing you don't</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className={`glass-card-hover p-6 rounded-2xl ${f.bg}`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 glass`}>
                    <Icon className={`w-5 h-5 ${f.color}`} />
                  </div>
                  <h3 className="font-bold text-base mb-2 text-foreground">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Pass-to-unlock callout ── */}
      <section className="py-20 px-4">
        <div className="container max-w-3xl mx-auto">
          <div className="glass-card p-10 text-center relative overflow-hidden">
            <div
              className="absolute inset-0 opacity-10"
              style={{
                background: "radial-gradient(ellipse at center, oklch(0.64 0.28 295), transparent 70%)"
              }}
            />
            <div className="relative">
              <Lock className="w-12 h-12 mx-auto mb-6 text-purple-400 animate-float" />
              <h2 className="text-3xl sm:text-4xl font-black mb-4 tracking-tight">
                No skipping. No shortcuts.
              </h2>
              <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto leading-relaxed">
                Score 80% or higher on a quiz to unlock the next topic. The system is designed to ensure you actually know the material — not just think you do.
              </p>
              <a
                href={getLoginUrl()}
                className="btn-gradient inline-flex items-center gap-2 px-8 py-4 text-base font-bold text-white rounded-full"
              >
                <Flame className="w-5 h-5" />
                Start your streak today
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-24 px-4">
        <div className="container max-w-3xl mx-auto text-center">
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight mb-6">
            Your future patients{" "}
            <span className="shimmer-text">are counting on you.</span>
          </h2>
          <p className="text-muted-foreground text-lg mb-10 max-w-xl mx-auto">
            Join med students who study smarter, not harder. Free to start.
          </p>
          <a
            href={getLoginUrl()}
            className="btn-gradient-green inline-flex items-center gap-2 px-10 py-4 text-base font-bold rounded-full"
          >
            Get started — it's free
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border/40 py-8 px-4">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg btn-gradient flex items-center justify-center">
              <Brain className="w-3 h-3 text-white" />
            </div>
            <span className="font-bold text-sm text-foreground">
              Med<span className="gradient-text">Pass</span>
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} MedPass. Built for future doctors.
          </p>
        </div>
      </footer>
    </div>
  );
}

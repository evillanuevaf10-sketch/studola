import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";
import { useLocation } from "wouter";
import {
  Activity, BookOpen, Brain, Flame, Star, Trophy, Zap,
  ChevronRight, CheckCircle, Mic, ArrowRight, Shield, BarChart3
} from "lucide-react";

export default function Home() {
  const { isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  // Fix: navigate inside useEffect, never during render
  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate("/dashboard");
    }
  }, [isAuthenticated, loading, navigate]);

  if (loading || isAuthenticated) return null;

  const features = [
    {
      icon: BookOpen,
      title: "Flashcard Learning",
      desc: "Flip through high-yield cards with spaced repetition that automatically surfaces your weak spots.",
      color: "bg-blue-50 text-blue-600",
    },
    {
      icon: Brain,
      title: "Adaptive Quizzes",
      desc: "USMLE-style questions with detailed explanations. Score 80%+ to unlock the next topic.",
      color: "bg-violet-50 text-violet-600",
    },
    {
      icon: Zap,
      title: "XP & Levels",
      desc: "Earn XP for every card reviewed and quiz passed. Level up as you master more material.",
      color: "bg-yellow-50 text-yellow-600",
    },
    {
      icon: Flame,
      title: "Daily Streaks",
      desc: "Build momentum with streak tracking. Stay consistent, just like Duolingo — but for med school.",
      color: "bg-orange-50 text-orange-600",
    },
    {
      icon: Trophy,
      title: "Badges & Leaderboard",
      desc: "Unlock achievements and compete with classmates on the global leaderboard.",
      color: "bg-pink-50 text-pink-600",
    },
    {
      icon: Mic,
      title: "Audio Answers",
      desc: "Record voice answers to flashcards. Auto-transcribed so you can study hands-free.",
      color: "bg-emerald-50 text-emerald-600",
    },
  ];

  const exams = [
    { name: "USMLE Step 1", tag: "Basic Sciences", color: "#2563EB", bg: "#EFF6FF" },
    { name: "USMLE Step 2 CK", tag: "Clinical Knowledge", color: "#0891B2", bg: "#ECFEFF" },
    { name: "COMLEX Level 1", tag: "Osteopathic", color: "#7C3AED", bg: "#F5F3FF" },
    { name: "Shelf Exams", tag: "Clerkships", color: "#059669", bg: "#ECFDF5" },
  ];

  const stats = [
    { value: "4", label: "Exams Covered" },
    { value: "40+", label: "Topics Available" },
    { value: "SM-2", label: "Spaced Repetition" },
    { value: "AI", label: "Medical Tutor" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Nav ── */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-border">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-xl text-foreground">MedPass</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#exams" className="hover:text-foreground transition-colors">Exams</a>
            <a href="#how" className="hover:text-foreground transition-colors">How it works</a>
          </div>
          <Button
            className="rounded-full px-5 glow-sm"
            onClick={() => { window.location.href = getLoginUrl(); }}
          >
            Get Started <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="pt-32 pb-24 px-4 relative overflow-hidden">
        {/* Soft blue gradient blob */}
        <div className="absolute inset-0 hero-gradient pointer-events-none" />
        <div className="absolute top-24 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-blue-100/60 rounded-full blur-3xl pointer-events-none" />

        <div className="container text-center relative z-10 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-blue-200 bg-blue-50 text-blue-700 text-sm font-medium mb-8">
            <Shield className="w-3.5 h-3.5" />
            Built for USMLE, COMLEX &amp; Shelf Exams
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-display font-extrabold mb-6 leading-[1.08] tracking-tight text-foreground">
            Study smarter.<br />
            <span className="text-gradient">Pass faster.</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            MedPass turns med school exam prep into an addictive game. Flashcards, adaptive quizzes, streaks, and XP — everything you need to actually retain what you study.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-12">
            <Button
              size="lg"
              className="text-base px-8 rounded-full glow-primary"
              onClick={() => { window.location.href = getLoginUrl(); }}
            >
              Start Studying Free <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="text-base px-8 rounded-full bg-white"
              onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
            >
              See How It Works
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
            {["Free to start", "All 4 exams covered", "Mobile-ready"].map((t) => (
              <div key={t} className="flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                {t}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats bar ── */}
      <section className="py-10 border-y border-border bg-white">
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {stats.map((s) => (
              <div key={s.label}>
                <div className="text-3xl font-display font-bold text-primary mb-1">{s.value}</div>
                <div className="text-sm text-muted-foreground">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Exams ── */}
      <section id="exams" className="py-20 px-4">
        <div className="container">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-3">Coverage</p>
            <h2 className="text-4xl font-display font-bold text-foreground mb-3">Every exam. One platform.</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">Structured, high-yield content for all major medical licensing exams.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {exams.map((exam) => (
              <div
                key={exam.name}
                className="card-hover rounded-2xl border border-border bg-white p-6 text-left shadow-sm"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                  style={{ backgroundColor: exam.bg }}
                >
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: exam.color }} />
                </div>
                <h3 className="font-display font-bold text-foreground mb-1">{exam.name}</h3>
                <p className="text-sm text-muted-foreground">{exam.tag}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="py-20 px-4 bg-slate-50">
        <div className="container">
          <div className="text-center mb-12">
            <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-3">Features</p>
            <h2 className="text-4xl font-display font-bold text-foreground mb-3">Everything you need to pass</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">No videos. No lectures. Just active recall, done right.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f) => (
              <div key={f.title} className="card-hover rounded-2xl border border-border bg-white p-6 shadow-sm">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${f.color}`}>
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-semibold text-foreground mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how" className="py-20 px-4 bg-white">
        <div className="container">
          <div className="text-center mb-14">
            <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-3">Method</p>
            <h2 className="text-4xl font-display font-bold text-foreground mb-3">The loop that builds mastery</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">Three steps, repeated until you own the material.</p>
          </div>
          <div className="grid sm:grid-cols-3 gap-8 max-w-3xl mx-auto">
            {[
              { step: "01", icon: BookOpen, title: "Learn with flashcards", desc: "Flip through high-yield cards. Mark what you know and what you don't." },
              { step: "02", icon: BarChart3, title: "Test yourself", desc: "Take a USMLE-style quiz. Score 80%+ to unlock the next topic." },
              { step: "03", icon: Star, title: "Earn XP & badges", desc: "Get rewarded for every session. Build streaks. Climb the leaderboard." },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-5">
                  <item.icon className="w-6 h-6 text-primary" />
                </div>
                <div className="text-xs font-bold text-primary tracking-widest mb-2">{item.step}</div>
                <h3 className="font-display font-semibold text-foreground mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-20 px-4 bg-slate-50">
        <div className="container">
          <div className="max-w-2xl mx-auto rounded-3xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-12 text-center shadow-sm">
            <h2 className="text-4xl font-display font-bold mb-4 text-foreground">Ready to start?</h2>
            <p className="text-muted-foreground mb-8 text-lg">Join students already using MedPass to prep smarter.</p>
            <Button
              size="lg"
              className="text-base px-10 rounded-full glow-primary"
              onClick={() => { window.location.href = getLoginUrl(); }}
            >
              Start for Free <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border py-8 px-4 bg-white">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
              <Activity className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-display font-bold text-foreground">MedPass</span>
          </div>
          <p className="text-sm text-muted-foreground">Built for med students who want to actually pass.</p>
        </div>
      </footer>
    </div>
  );
}

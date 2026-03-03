import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Activity, BookOpen, Brain, Flame, Star, Trophy, Zap, ChevronRight, CheckCircle, Lock, Mic } from "lucide-react";

export default function Home() {
  const { user, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const { data: exams } = trpc.exams.list.useQuery();

  if (isAuthenticated) {
    navigate("/dashboard");
    return null;
  }

  const features = [
    { icon: BookOpen, title: "Flashcard Learning", desc: "Flip through high-yield cards with spaced repetition that surfaces your weak spots automatically.", color: "text-violet-400" },
    { icon: Brain, title: "Adaptive Quizzes", desc: "USMLE-style questions with detailed explanations. Must score 80%+ to unlock the next topic.", color: "text-emerald-400" },
    { icon: Zap, title: "XP & Levels", desc: "Earn XP for every card reviewed and quiz passed. Level up as you master more material.", color: "text-yellow-400" },
    { icon: Flame, title: "Daily Streaks", desc: "Build momentum with streak tracking. Miss a day and start over — just like Duolingo.", color: "text-orange-400" },
    { icon: Trophy, title: "Badges & Leaderboard", desc: "Unlock achievements and compete with classmates on the global leaderboard.", color: "text-pink-400" },
    { icon: Mic, title: "Audio Answers", desc: "Record your voice answers to flashcards. Auto-transcribed so you can review hands-free.", color: "text-blue-400" },
  ];

  const examsDisplay = [
    { name: "USMLE Step 1", color: "#6366f1", subjects: "8 subjects" },
    { name: "USMLE Step 2 CK", color: "#10b981", subjects: "5 subjects" },
    { name: "COMLEX Level 1", color: "#f59e0b", subjects: "3 subjects" },
    { name: "Shelf Exams", color: "#ec4899", subjects: "3 shelves" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-border">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Activity className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-display font-bold text-xl text-foreground">MedPass</span>
          </div>
          <Button onClick={() => window.location.href = getLoginUrl()} className="glow-sm">
            Get Started <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-20 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-pink-500/10 rounded-full blur-3xl" />
        </div>
        <div className="container text-center relative z-10">
          <Badge variant="secondary" className="mb-6 text-sm px-4 py-1.5 border border-primary/30 bg-primary/10 text-primary">
            Built for med students, by design
          </Badge>
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-display font-bold mb-6 leading-tight">
            Study smarter.<br />
            <span className="text-gradient">Pass faster.</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            MedPass turns USMLE Step 1, Step 2, COMLEX, and shelf exam prep into an addictive game. Flashcards, quizzes, streaks, and XP — everything you need to actually retain what you study.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" className="text-base px-8 glow-primary" onClick={() => window.location.href = getLoginUrl()}>
              Start Studying Free <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
            <Button size="lg" variant="outline" className="text-base px-8 bg-secondary/50" onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>
              See How It Works
            </Button>
          </div>
          <div className="mt-10 flex items-center justify-center gap-8 text-sm text-muted-foreground">
            <div className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-emerald-400" /> Free to start</div>
            <div className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-emerald-400" /> All 4 exams</div>
            <div className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-emerald-400" /> Mobile-ready</div>
          </div>
        </div>
      </section>

      {/* Exam Cards */}
      <section className="py-16 px-4">
        <div className="container">
          <h2 className="text-3xl font-display font-bold text-center mb-3 text-foreground">Every exam. One platform.</h2>
          <p className="text-muted-foreground text-center mb-10">Structured content for all major medical licensing exams.</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {examsDisplay.map((exam) => (
              <div key={exam.name} className="card-hover rounded-xl border border-border bg-card p-6 text-center">
                <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: `${exam.color}20` }}>
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: exam.color }} />
                </div>
                <h3 className="font-display font-semibold text-foreground text-sm mb-1">{exam.name}</h3>
                <p className="text-xs text-muted-foreground">{exam.subjects}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4">
        <div className="container">
          <h2 className="text-3xl font-display font-bold text-center mb-3 text-foreground">Everything you need to pass</h2>
          <p className="text-muted-foreground text-center mb-12">No videos. No lectures. Just active recall, done right.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="card-hover rounded-xl border border-border bg-card p-6">
                <div className={`w-10 h-10 rounded-lg bg-muted flex items-center justify-center mb-4 ${f.color}`}>
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-semibold text-foreground mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 px-4 bg-card/50">
        <div className="container">
          <h2 className="text-3xl font-display font-bold text-center mb-12 text-foreground">The loop that builds mastery</h2>
          <div className="grid sm:grid-cols-3 gap-8 max-w-3xl mx-auto">
            {[
              { step: "1", title: "Learn with flashcards", desc: "Flip through high-yield cards. Mark what you know and what you don't." },
              { step: "2", title: "Test yourself", desc: "Take a USMLE-style quiz. Score 80%+ to unlock the next topic." },
              { step: "3", title: "Earn XP & badges", desc: "Get rewarded for every session. Build streaks. Climb the leaderboard." },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center mx-auto mb-4">
                  <span className="font-display font-bold text-primary">{item.step}</span>
                </div>
                <h3 className="font-display font-semibold text-foreground mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="container text-center">
          <div className="max-w-2xl mx-auto rounded-2xl border border-primary/30 bg-primary/5 p-12 glow-primary">
            <h2 className="text-4xl font-display font-bold mb-4 text-foreground">Ready to start?</h2>
            <p className="text-muted-foreground mb-8">Join students already using MedPass to prep smarter.</p>
            <Button size="lg" className="text-base px-10 glow-sm" onClick={() => window.location.href = getLoginUrl()}>
              Start for Free <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            <span className="font-display font-bold text-foreground">MedPass</span>
          </div>
          <p className="text-sm text-muted-foreground">Built for med students who want to actually pass.</p>
        </div>
      </footer>
    </div>
  );
}

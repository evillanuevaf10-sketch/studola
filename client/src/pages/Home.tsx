import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { BookOpen, Brain, CheckCircle, ChevronRight, Flame, Star, TrendingUp, Zap } from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "wouter";

export default function Home() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate("/dashboard");
    }
  }, [loading, isAuthenticated, navigate]);

  const features = [
    {
      icon: <Brain className="w-6 h-6" />,
      title: "Active Recall Flashcards",
      desc: "Flip through high-yield cards built from the official exam blueprints. Tap to reveal, swipe to rate.",
      color: "text-teal-600",
      bg: "bg-teal-50",
      border: "border-teal-100",
    },
    {
      icon: <CheckCircle className="w-6 h-6" />,
      title: "Mastery-Gated Quizzes",
      desc: "Score 80% or higher to unlock the next topic. No skipping ahead — every concept gets tested.",
      color: "text-blue-600",
      bg: "bg-blue-50",
      border: "border-blue-100",
    },
    {
      icon: <TrendingUp className="w-6 h-6" />,
      title: "Spaced Repetition",
      desc: "The SM-2 algorithm tracks your weak spots and resurfaces them at the right intervals for long-term retention.",
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      border: "border-emerald-100",
    },
    {
      icon: <Zap className="w-6 h-6" />,
      title: "XP & Leaderboards",
      desc: "Earn points for every card reviewed and quiz passed. Climb the leaderboard and stay accountable.",
      color: "text-amber-600",
      bg: "bg-amber-50",
      border: "border-amber-100",
    },
    {
      icon: <Flame className="w-6 h-6" />,
      title: "Daily Streaks",
      desc: "Build a consistent study habit with streak tracking. Miss a day and the chain breaks — stay sharp.",
      color: "text-orange-600",
      bg: "bg-orange-50",
      border: "border-orange-100",
    },
    {
      icon: <BookOpen className="w-6 h-6" />,
      title: "AI Study Tutor",
      desc: "Ask anything. Get clear, high-yield explanations of any concept, tailored to your exam and weak areas.",
      color: "text-violet-600",
      bg: "bg-violet-50",
      border: "border-violet-100",
    },
  ];

  const stats = [
    { value: "500+", label: "Flashcards" },
    { value: "300+", label: "Practice Questions" },
    { value: "2", label: "Exams Covered" },
    { value: "80%", label: "Pass Threshold" },
  ];

  const exams = [
    {
      name: "MCAT",
      desc: "Biology, Biochemistry, Gen Chem, Org Chem, Physics, Psych/Soc, CARS",
      color: "from-teal-500 to-cyan-600",
      subjects: 7,
    },
    {
      name: "USMLE Step 2 CK",
      desc: "Internal Medicine, Surgery, Pediatrics, OB/GYN, Psychiatry, Neurology, Family Medicine",
      color: "from-blue-500 to-indigo-600",
      subjects: 7,
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="sticky top-0 z-50 nav-glass">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-800 text-lg tracking-tight text-foreground">MedPass</span>
          </div>
          <a
            href={getLoginUrl()}
            className="btn-gradient px-5 py-2 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5"
          >
            Get Started <ChevronRight className="w-4 h-4" />
          </a>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero-gradient pt-20 pb-24 px-4">
        <div className="container max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-sm font-semibold mb-6">
            <Star className="w-3.5 h-3.5" />
            MCAT &amp; USMLE Step 2 CK
          </div>

          <h1 className="text-5xl md:text-6xl font-display font-800 text-foreground mb-6 leading-tight">
            Study smarter.<br />
            <span className="gradient-text">Pass with confidence.</span>
          </h1>

          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
            MedPass combines active recall, spaced repetition, and mastery-gated progression to help you retain everything you need for exam day — not just the night before.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href={getLoginUrl()}
              className="btn-gradient px-8 py-3.5 text-base font-semibold rounded-xl inline-flex items-center justify-center gap-2"
            >
              Start Studying Free <ChevronRight className="w-4 h-4" />
            </a>
            <a
              href="#how-it-works"
              className="px-8 py-3.5 text-base font-semibold rounded-xl border border-border text-foreground hover:border-teal-300 hover:bg-teal-50 transition-colors inline-flex items-center justify-center gap-2"
            >
              See How It Works
            </a>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="border-y border-border bg-white py-8">
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {stats.map((s) => (
              <div key={s.label}>
                <div className="text-3xl font-display font-800 gradient-text">{s.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Exams */}
      <section className="py-20 px-4">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-display font-700 text-foreground mb-3">Exams Covered</h2>
            <p className="text-muted-foreground">Structured content for the two most critical pre-clinical milestones.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {exams.map((exam) => (
              <div key={exam.name} className="glass-card p-6 rounded-2xl overflow-hidden relative">
                <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${exam.color}`} />
                <div className={`inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br ${exam.color} mb-4`}>
                  <BookOpen className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-display font-700 text-foreground mb-2">{exam.name}</h3>
                <p className="text-sm text-muted-foreground mb-4 leading-relaxed">{exam.desc}</p>
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-600">
                  <CheckCircle className="w-3.5 h-3.5" />
                  {exam.subjects} subjects available
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 px-4 bg-slate-50/60">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-display font-700 text-foreground mb-3">How It Works</h2>
            <p className="text-muted-foreground">A simple three-step loop designed around how memory actually works.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: "01", title: "Learn with Flashcards", desc: "Work through high-yield cards for each topic. Flip to reveal the answer and rate your confidence." },
              { step: "02", title: "Prove It with a Quiz", desc: "Take a board-style quiz. Score 80% or higher to pass and unlock the next topic in the sequence." },
              { step: "03", title: "Review What You Miss", desc: "The spaced repetition engine resurfaces weak cards automatically so nothing slips through the cracks." },
            ].map((item) => (
              <div key={item.step} className="glass-card p-6 rounded-2xl text-center">
                <div className="text-4xl font-display font-900 gradient-text mb-4">{item.step}</div>
                <h3 className="font-display font-700 text-foreground mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4">
        <div className="container max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-display font-700 text-foreground mb-3">Everything You Need to Pass</h2>
            <p className="text-muted-foreground">Built around the study techniques that actually work.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f) => (
              <div key={f.title} className={`glass-card p-5 rounded-2xl border ${f.border}`}>
                <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${f.bg} ${f.color} mb-4`}>
                  {f.icon}
                </div>
                <h3 className="font-display font-700 text-foreground mb-2 text-sm">{f.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4 bg-gradient-to-br from-teal-500 to-cyan-600">
        <div className="container max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-display font-800 text-white mb-4">Ready to start?</h2>
          <p className="text-teal-100 mb-8 leading-relaxed">
            Create a free account and begin your first topic today. No credit card required.
          </p>
          <a
            href={getLoginUrl()}
            className="inline-flex items-center gap-2 bg-white text-teal-700 font-display font-700 px-8 py-3.5 rounded-xl hover:bg-teal-50 transition-colors shadow-lg"
          >
            Get Started Free <ChevronRight className="w-4 h-4" />
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
              <Brain className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-display font-700 text-sm text-foreground">MedPass</span>
          </div>
          <p className="text-xs text-muted-foreground">© 2026 MedPass. Built for medical students.</p>
        </div>
      </footer>
    </div>
  );
}

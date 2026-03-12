import { useAuth } from "@/_core/hooks/useAuth";
import {
  BookOpen, Brain, CheckCircle, ChevronRight, Flame, Star,
  TrendingUp, Zap, Swords, ClipboardList, BarChart3, Sparkles,
  ArrowRight, Shield, Users, Target, GraduationCap
} from "lucide-react";
import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";
import { motion, useInView } from "framer-motion";

// ─── Reusable animated section wrapper ──────────────────────────────────────
function AnimatedSection({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export default function Home() {
  const { isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate("/dashboard");
    }
  }, [loading, isAuthenticated, navigate]);

  const features = [
    {
      icon: <Brain className="w-5 h-5" />,
      title: "Active Recall Flashcards",
      desc: "High-yield cards built from official exam blueprints. Flip, rate, and build lasting memory.",
      color: "text-violet-500",
      bg: "bg-violet-500/10",
      accent: "from-violet-500/20 to-violet-600/5",
    },
    {
      icon: <CheckCircle className="w-5 h-5" />,
      title: "Mastery-Gated Quizzes",
      desc: "Score 80%+ to unlock the next topic. No shortcuts — every concept gets tested by you.",
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      accent: "from-blue-500/20 to-blue-600/5",
    },
    {
      icon: <TrendingUp className="w-5 h-5" />,
      title: "Spaced Repetition (SRS)",
      desc: "SM-2 algorithm tracks weak spots and resurfaces them at optimal intervals.",
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      accent: "from-emerald-500/20 to-emerald-600/5",
    },
    {
      icon: <ClipboardList className="w-5 h-5" />,
      title: "Practice Tests",
      desc: "Timed tests with multiple questions. Build confidence before the real thing.",
      color: "text-indigo-500",
      bg: "bg-indigo-500/10",
      accent: "from-indigo-500/20 to-indigo-600/5",
    },
    {
      icon: <BarChart3 className="w-5 h-5" />,
      title: "Progress Tracker",
      desc: "Real-time performance data so you always know where you stand.",
      color: "text-purple-500",
      bg: "bg-purple-500/10",
      accent: "from-purple-500/20 to-purple-600/5",
    },
    {
      icon: <Swords className="w-5 h-5" />,
      title: "Study Battles & Groups",
      desc: "Challenge friends to real-time quiz battles. Join groups to stay accountable.",
      color: "text-rose-500",
      bg: "bg-rose-500/10",
      accent: "from-rose-500/20 to-rose-600/5",
    },
    {
      icon: <Zap className="w-5 h-5" />,
      title: "XP & Leaderboards",
      desc: "Earn points for every card and quiz. Climb weekly and all-time leaderboards.",
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      accent: "from-amber-500/20 to-amber-600/5",
    },
    {
      icon: <Flame className="w-5 h-5" />,
      title: "Daily Streaks & Challenges",
      desc: "Build consistency with streak tracking and daily challenges with 1.5× XP bonus.",
      color: "text-orange-500",
      bg: "bg-orange-500/10",
      accent: "from-orange-500/20 to-orange-600/5",
    },
    {
      icon: <BookOpen className="w-5 h-5" />,
      title: "AI Study Tutor",
      desc: "Ask anything. Get clear explanations tailored to your material and weak areas.",
      color: "text-violet-500",
      bg: "bg-violet-500/10",
      accent: "from-violet-500/20 to-violet-600/5",
    },
  ];

  const stats = [
    { value: "10k+", label: "Students", icon: <Users className="w-4 h-4" /> },
    { value: "500k+", label: "Flashcards Studied", icon: <BookOpen className="w-4 h-4" /> },
    { value: "Any", label: "Subject", icon: <Target className="w-4 h-4" /> },
    { value: "Free", label: "To Start", icon: <Shield className="w-4 h-4" /> },
  ];

  const steps = [
    {
      step: "01",
      title: "Upload Your Material",
      desc: "Drop in your notes, textbooks, or slides. Studola parses and organizes your content automatically.",
      icon: <Brain className="w-6 h-6" />,
      gradient: "from-violet-500 to-fuchsia-500",
    },
    {
      step: "02",
      title: "AI Generates Your Deck",
      desc: "Studola creates flashcards, quizzes, and study plans tailored to your material — in seconds.",
      icon: <Sparkles className="w-6 h-6" />,
      gradient: "from-blue-500 to-cyan-500",
    },
    {
      step: "03",
      title: "Study with Learn Mode, Feynman, and Quizzes",
      desc: "Use active recall, spaced repetition, and the Feynman technique to master any topic.",
      icon: <TrendingUp className="w-6 h-6" />,
      gradient: "from-emerald-500 to-emerald-400",
    },
  ];

  usePageTitle("Studola — Study anything. Master everything.", true);

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {/* ─── Navigation ─────────────────────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 nav-glass">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-violet-400 flex items-center justify-center shadow-sm">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-800 text-lg tracking-tight text-foreground">Studola</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/login"
              className="hidden sm:inline-flex text-base font-semibold text-muted-foreground hover:text-foreground transition-colors px-3 py-2"
            >
              Log in
            </a>
            <a
              href="/login"
              className="btn-gradient px-5 py-2 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 transition-transform hover:scale-105 active:scale-95"
            >
              Get Started <ChevronRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </nav>

      {/* ─── Hero ───────────────────────────────────────────────────────────── */}
      <section className="relative pt-20 pb-28 px-4">
        {/* Background effects */}
        <div className="absolute inset-0 hero-gradient" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-violet-500/[0.03] dark:bg-violet-500/[0.06] rounded-full blur-3xl pointer-events-none" />

        <div className="container max-w-4xl mx-auto text-center relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 text-sm font-semibold mb-8">
              <Sparkles className="w-3.5 h-3.5" />
              AI-Powered Study Platform
            </div>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="text-5xl sm:text-6xl md:text-7xl font-display font-800 text-foreground mb-6 leading-[1.08] tracking-tight"
          >
            Study anything.
            <br />
            <span className="gradient-text">Master everything.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed"
          >
            Upload your notes, textbooks, or slides — Studola turns them into a personalized study experience.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="flex flex-col sm:flex-row gap-3 justify-center"
          >
            <a
              href="/login"
              className="btn-gradient px-8 py-3.5 text-base font-semibold rounded-xl studola-card inline-flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95 shadow-lg shadow-violet-500/25"
            >
              Upload &amp; Start Studying <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#how-it-works"
              className="px-8 py-3.5 text-base font-semibold rounded-xl studola-card border border-border text-foreground hover:border-violet-400/50 hover:bg-violet-500/5 transition-all inline-flex items-center justify-center gap-2"
            >
              See How It Works
            </a>
          </motion.div>
        </div>
      </section>

      {/* ─── Stats Bar ──────────────────────────────────────────────────────── */}
      <section className="border-y border-border bg-card/50 py-10">
        <div className="container">
          <motion.div
            className="grid grid-cols-2 md:grid-cols-4 gap-8"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.1 } },
            }}
          >
            {stats.map((s) => (
              <motion.div
                key={s.label}
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } },
                }}
                className="text-center"
              >
                <div className="flex items-center justify-center gap-2 mb-2">
                  <span className="text-violet-500">{s.icon}</span>
                  <span className="text-3xl sm:text-4xl font-display font-800 gradient-text">{s.value}</span>
                </div>
                <div className="text-base text-muted-foreground font-medium">{s.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ─── How It Works (intro) ──────────────────────────────────────── */}
      <section className="py-24 px-4">
        <AnimatedSection className="container max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 text-xs font-bold uppercase tracking-wider mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              How It Works
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-800 tracking-tight text-foreground mb-3">From your notes to mastery in three steps</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">No pre-built content required. Studola works with whatever you already have.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: <BookOpen className="w-6 h-6 text-white" />,
                title: "Upload Your Material",
                desc: "Drop in your notes, textbooks, or slides. Any subject, any level.",
                gradient: "from-violet-500 to-fuchsia-500",
              },
              {
                icon: <Sparkles className="w-6 h-6 text-white" />,
                title: "AI Generates Your Deck",
                desc: "Studola creates flashcards and quizzes tailored to your content — in seconds.",
                gradient: "from-blue-500 to-cyan-500",
              },
              {
                icon: <TrendingUp className="w-6 h-6 text-white" />,
                title: "Study with Learn Mode, Feynman &amp; Quizzes",
                desc: "Master your material with active recall, spaced repetition, and the Feynman technique.",
                gradient: "from-emerald-500 to-emerald-400",
              },
            ].map((item, i) => (
              <AnimatedSection key={item.title} delay={i * 0.12}>
                <div className="relative glass-card p-7 rounded-2xl text-center group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 h-full">
                  <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${item.gradient} opacity-60`} />
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${item.gradient} flex items-center justify-center mx-auto mb-5 shadow-sm`}>
                    {item.icon}
                  </div>
                  <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Step {i + 1}</div>
                  <h3 className="font-display font-700 text-foreground mb-3 text-lg">{item.title}</h3>
                  <p className="text-base text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </AnimatedSection>
      </section>
            {/* ─── How It Works ───────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-4 bg-muted/30 dark:bg-muted/10">
        <AnimatedSection className="container max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-4">
              <Target className="w-3.5 h-3.5" />
              Method
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-800 tracking-tight text-foreground mb-3">Three steps. One loop.</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">Designed around how memory actually works — not how textbooks are organized.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {steps.map((item, i) => (
              <AnimatedSection key={item.step} delay={i * 0.12}>
                <div className="relative glass-card p-7 rounded-2xl text-center group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 h-full">
                  <div className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${item.gradient} opacity-60`} />
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${item.gradient} flex items-center justify-center mx-auto mb-5 shadow-sm text-white`}>
                    {item.icon}
                  </div>
                  <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Step {item.step}</div>
                  <h3 className="font-display font-700 text-foreground mb-3 text-lg">{item.title}</h3>
                  <p className="text-base text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </AnimatedSection>
      </section>

      {/* ─── Features Grid ──────────────────────────────────────────────────── */}
      <section className="py-24 px-4">
        <AnimatedSection className="container max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 text-xs font-bold uppercase tracking-wider mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Features
            </div>
            <h2 className="text-3xl sm:text-4xl font-display font-800 tracking-tight text-foreground mb-3">Everything you need to pass</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">Built around the study techniques that actually work — not gimmicks.</p>
          </div>
          <motion.div
            className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.06 } },
            }}
          >
            {features.map((f) => (
              <motion.div
                key={f.title}
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] } },
                }}
                className="relative glass-card p-6 rounded-2xl group hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 overflow-hidden"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${f.accent} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                <div className="relative">
                  <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${f.bg} ${f.color} mb-4`}>
                    {f.icon}
                  </div>
                  <h3 className="font-display font-700 text-foreground mb-2 text-base">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatedSection>
      </section>

      {/* ─── Social Proof ───────────────────────────────────────────────────── */}
      <section className="py-20 px-4 bg-muted/30 dark:bg-muted/10">
        <AnimatedSection className="container max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold uppercase tracking-wider mb-6">
            <Users className="w-3.5 h-3.5" />
            Community
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-800 tracking-tight text-foreground mb-4">
            Join students who study with intention
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-10 leading-relaxed">
            Studola is built for students who want to understand the material deeply — not just memorize it for a day.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { icon: <Star className="w-5 h-5 text-amber-500" />, label: "Active recall", sub: "Evidence-based" },
              { icon: <Shield className="w-5 h-5 text-emerald-500" />, label: "Free to start", sub: "No credit card" },
              { icon: <Flame className="w-5 h-5 text-orange-500" />, label: "Gamified", sub: "Stay motivated" },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-card border border-border flex items-center justify-center mx-auto mb-3 shadow-sm">
                  {item.icon}
                </div>
                <div className="text-base font-bold text-foreground">{item.label}</div>
                <div className="text-sm text-muted-foreground mt-0.5">{item.sub}</div>
              </div>
            ))}
          </div>
        </AnimatedSection>
      </section>

      {/* ─── CTA ────────────────────────────────────────────────────────────── */}
      <section className="py-24 px-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-600 via-violet-500 to-fuchsia-500" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.1),transparent_50%)]" />
        <AnimatedSection className="container max-w-2xl mx-auto text-center relative">
          <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mx-auto mb-6 shadow-lg">
            <Brain className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-display font-800 tracking-tight text-white mb-4">Ready to start?</h2>
          <p className="text-violet-100 mb-10 leading-relaxed text-lg">
            Create a free account and begin your first topic today. No credit card required.
          </p>
          <a
            href="/login"
            className="inline-flex items-center gap-2.5 bg-white text-violet-700 font-display font-700 px-8 py-4 rounded-xl studola-card hover:bg-violet-50 transition-all hover:scale-105 active:scale-95 shadow-xl shadow-violet-900/20 text-base"
          >
            Get Started Free <ArrowRight className="w-4 h-4" />
          </a>
        </AnimatedSection>
      </section>

      {/* ─── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="border-t border-border py-10 px-4 bg-card/50">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-violet-400 flex items-center justify-center shadow-sm">
              <Brain className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-display font-700 text-base text-foreground">Studola</span>
          </div>
          <p className="text-sm text-muted-foreground">&copy; 2026 Studola. Study anything. Master everything.</p>
        </div>
      </footer>
    </div>
  );
}

import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { BookOpen, Brain, CheckCircle, ChevronRight, Flame, Star, TrendingUp, Zap, Swords, ClipboardList, BarChart3, Mail, Lock, User, Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { usePageTitle } from "@/hooks/usePageTitle";
import { toast } from "sonner";

// ─── Intersection Observer hook for scroll animations ─────────────────────────
function useFadeIn(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("opacity-100", "translate-y-0");
          el.classList.remove("opacity-0", "translate-y-6");
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);
  return ref;
}

// ─── Email/Password Auth Form ─────────────────────────────────────────────────
function EmailAuthForm() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body = mode === "login"
        ? { email, password }
        : { name, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Something went wrong");
        return;
      }
      toast.success(mode === "login" ? `Welcome back, ${data.name}!` : `Account created! Welcome, ${data.name}!`);
      // Small delay so cookie is set before navigation
      setTimeout(() => navigate("/dashboard"), 200);
    } catch {
      toast.error("Network error — please try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="glass-card rounded-2xl p-6 shadow-lg border border-border">
        {/* Tab toggle */}
        <div className="flex rounded-xl bg-muted p-1 mb-5">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 py-1.5 text-sm font-semibold rounded-lg transition-all ${mode === "login" ? "bg-white shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 py-1.5 text-sm font-semibold rounded-lg transition-all ${mode === "register" ? "bg-white shadow text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "register" && (
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Full name"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-teal-400 transition"
              />
            </div>
          )}
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-teal-400 transition"
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type={showPw ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={8}
              className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-teal-400 transition"
            />
            <button
              type="button"
              onClick={() => setShowPw(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              tabIndex={-1}
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-gradient py-2.5 text-sm font-semibold rounded-lg transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs text-muted-foreground bg-white px-2 w-fit mx-auto">or</div>
        </div>

        <a
          href={getLoginUrl()}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-border hover:border-teal-300 hover:bg-teal-50 transition-colors text-foreground"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
            <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z" fill="#4285F4"/>
            <path d="M17.64 12.2c0-.38-.034-.74-.096-1.1H12v2.08h3.16c-.136.72-.55 1.33-1.17 1.74v1.44h1.9c1.1-1.02 1.74-2.52 1.74-4.16z" fill="#fff"/>
            <path d="M12 18c1.58 0 2.9-.52 3.87-1.42l-1.9-1.44c-.52.35-1.18.56-1.97.56-1.52 0-2.8-1.02-3.26-2.4H6.76v1.48C7.74 16.52 9.74 18 12 18z" fill="#fff"/>
            <path d="M8.74 13.3c-.12-.35-.18-.72-.18-1.1s.06-.75.18-1.1V9.62H6.76A5.98 5.98 0 0 0 6 12c0 .96.23 1.87.76 2.68l1.98-1.38z" fill="#fff"/>
            <path d="M12 8.5c.86 0 1.62.3 2.22.88l1.66-1.66C14.9 6.72 13.58 6 12 6 9.74 6 7.74 7.48 6.76 9.62l1.98 1.48C9.2 9.52 10.48 8.5 12 8.5z" fill="#fff"/>
          </svg>
          Continue with Manus
        </a>
      </div>
    </div>
  );
}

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
      title: "Spaced Repetition (SRS)",
      desc: "The SM-2 algorithm tracks your weak spots and resurfaces them at the right intervals for long-term retention.",
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      border: "border-emerald-100",
    },
    {
      icon: <ClipboardList className="w-6 h-6" />,
      title: "Full-Length Practice Exams",
      desc: "15 timed full-length practice exams with 230 questions each — section-by-section, just like the real thing.",
      color: "text-indigo-600",
      bg: "bg-indigo-50",
      border: "border-indigo-100",
    },
    {
      icon: <BarChart3 className="w-6 h-6" />,
      title: "Score Predictor",
      desc: "Real-time composite score prediction based on your performance. Know where you stand before exam day.",
      color: "text-purple-600",
      bg: "bg-purple-50",
      border: "border-purple-100",
    },
    {
      icon: <Swords className="w-6 h-6" />,
      title: "Study Battles & Groups",
      desc: "Challenge friends to real-time quiz battles. Join study groups to stay accountable and motivated.",
      color: "text-rose-600",
      bg: "bg-rose-50",
      border: "border-rose-100",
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
      title: "Daily Streaks & Challenges",
      desc: "Build a consistent study habit with streak tracking and daily 10-question challenges with 1.5× XP bonus.",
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
    { value: "5,473", label: "Flashcards" },
    { value: "5,304", label: "Practice Questions" },
    { value: "15", label: "Full Practice Exams" },
    { value: "80%", label: "Mastery Threshold" },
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

  // Refs for scroll animations
  const statsRef = useFadeIn();
  const examsRef = useFadeIn();
  const howRef = useFadeIn();
  const featuresRef = useFadeIn();
  const ctaRef = useFadeIn();

  usePageTitle("MedPass — Ace the MCAT", true);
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
            className="btn-gradient px-5 py-2 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 transition-transform hover:scale-105 active:scale-95"
          >
            Get Started <ChevronRight className="w-4 h-4" />
          </a>
        </div>
      </nav>

      {/* Hero — two-column: copy left, auth form right */}
      <section className="hero-gradient pt-16 pb-20 px-4">
        <div className="container max-w-5xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* Left: copy */}
            <div className="animate-fade-in-up">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-sm font-semibold mb-6">
                <Star className="w-3.5 h-3.5" />
                MCAT &amp; USMLE Step 2 CK
              </div>

              <h1 className="text-4xl md:text-5xl font-display font-800 text-foreground mb-5 leading-tight">
                Study smarter.<br />
                <span className="gradient-text">Pass with confidence.</span>
              </h1>

              <p className="text-base text-muted-foreground mb-8 leading-relaxed">
                MedPass combines active recall, spaced repetition, and mastery-gated progression to help you retain everything you need for exam day — not just the night before.
              </p>

              <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                {["5,473 flashcards across all MCAT subjects", "5,304 board-style practice questions", "15 full-length timed practice exams", "AI tutor available 24/7"].map(item => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-teal-500 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: auth form */}
            <div className="animate-fade-in-up" style={{ animationDelay: "100ms" }}>
              <EmailAuthForm />
            </div>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="border-y border-border bg-white py-8">
        <div
          ref={statsRef}
          className="container opacity-0 translate-y-6 transition-all duration-700"
        >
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
        <div
          ref={examsRef}
          className="container max-w-4xl mx-auto opacity-0 translate-y-6 transition-all duration-700"
        >
          <div className="text-center mb-12">
            <h2 className="text-3xl font-display font-700 text-foreground mb-3">Exams Covered</h2>
            <p className="text-muted-foreground">Structured content for the two most critical pre-clinical milestones.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {exams.map((exam) => (
              <div key={exam.name} className="glass-card p-6 rounded-2xl overflow-hidden relative hover:shadow-md transition-shadow">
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
        <div
          ref={howRef}
          className="container max-w-4xl mx-auto opacity-0 translate-y-6 transition-all duration-700"
        >
          <div className="text-center mb-12">
            <h2 className="text-3xl font-display font-700 text-foreground mb-3">How It Works</h2>
            <p className="text-muted-foreground">A simple three-step loop designed around how memory actually works.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: "01", title: "Learn with Flashcards", desc: "Work through high-yield cards for each topic. Flip to reveal the answer and rate your confidence." },
              { step: "02", title: "Prove It with a Quiz", desc: "Take a board-style quiz. Score 80% or higher to pass and unlock the next topic in the sequence." },
              { step: "03", title: "Review What You Miss", desc: "The spaced repetition engine resurfaces weak cards automatically so nothing slips through the cracks." },
            ].map((item, i) => (
              <div
                key={item.step}
                className="glass-card p-6 rounded-2xl text-center hover:shadow-md transition-all hover:-translate-y-1"
                style={{ transitionDelay: `${i * 100}ms` }}
              >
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
        <div
          ref={featuresRef}
          className="container max-w-4xl mx-auto opacity-0 translate-y-6 transition-all duration-700"
        >
          <div className="text-center mb-12">
            <h2 className="text-3xl font-display font-700 text-foreground mb-3">Everything You Need to Pass</h2>
            <p className="text-muted-foreground">Built around the study techniques that actually work.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <div
                key={f.title}
                className={`glass-card p-5 rounded-2xl border ${f.border} hover:shadow-md transition-all hover:-translate-y-0.5`}
                style={{ transitionDelay: `${(i % 3) * 60}ms` }}
              >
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
        <div
          ref={ctaRef}
          className="container max-w-2xl mx-auto text-center opacity-0 translate-y-6 transition-all duration-700"
        >
          <h2 className="text-3xl font-display font-800 text-white mb-4">Ready to start?</h2>
          <p className="text-teal-100 mb-8 leading-relaxed">
            Create a free account and begin your first topic today. No credit card required.
          </p>
          <a
            href="#"
            onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            className="inline-flex items-center gap-2 bg-white text-teal-700 font-display font-700 px-8 py-3.5 rounded-xl hover:bg-teal-50 transition-all hover:scale-105 active:scale-95 shadow-lg"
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

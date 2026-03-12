import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  Brain,
  FlaskConical,
  GraduationCap,
  Stethoscope,
  BookOpen,
  Target,
  CalendarDays,
  BarChart3,
  Zap,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Sparkles,
  ClipboardList,
  Clock,
} from "lucide-react";

type StudyGoal = "premed_classes" | "mcat_prep" | "med_student_classes" | "step2_prep";

interface Slide {
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  title: string;
  subtitle: string;
  bullets: { icon: React.ElementType; text: string }[];
}

const TRACK_SLIDES: Record<StudyGoal, Slide[]> = {
  mcat_prep: [
    {
      icon: Brain,
      iconColor: "text-violet-600 dark:text-violet-400",
      iconBg: "bg-violet-50 dark:bg-violet-900/20",
      title: "Welcome to MCAT Prep",
      subtitle: "Your dashboard is now tuned for MCAT success.",
      bullets: [
        { icon: CalendarDays, text: "Set your exam date to unlock your personalised countdown" },
        { icon: BarChart3, text: "Score Predictor tracks your composite across all 4 sections" },
        { icon: Target, text: "Study Plan generates a week-by-week schedule to your goal score" },
      ],
    },
    {
      icon: BookOpen,
      iconColor: "text-violet-600 dark:text-violet-400",
      iconBg: "bg-violet-50 dark:bg-violet-900/20",
      title: "How to Study on MCAT Track",
      subtitle: "Three paths, one goal — master every topic.",
      bullets: [
        { icon: Zap, text: "Study Mode — adaptive flashcard sessions with SM-2 spaced repetition" },
        { icon: ClipboardList, text: "Quiz — 10-question topic quizzes, must score 80 % to advance" },
        { icon: BookOpen, text: "Passages — CARS-style reading passages with embedded questions" },
      ],
    },
    {
      icon: Target,
      iconColor: "text-violet-600 dark:text-violet-400",
      iconBg: "bg-violet-50 dark:bg-violet-900/20",
      title: "Daily Habits That Move the Needle",
      subtitle: "Small consistent actions compound into a 515+.",
      bullets: [
        { icon: Zap, text: "Daily Challenge — 10 timed questions every day for a 1.5× XP bonus" },
        { icon: Clock, text: "Daily Review — clear your due-today flashcard queue before new topics" },
        { icon: BarChart3, text: "Check your Score Predictor weekly to spot weak sections early" },
      ],
    },
  ],
  step2_prep: [
    {
      icon: Stethoscope,
      iconColor: "text-indigo-600",
      iconBg: "bg-indigo-50 dark:bg-indigo-900/20",
      title: "Welcome to Step 2 CK Prep",
      subtitle: "Your dashboard is now tuned for clinical exam success.",
      bullets: [
        { icon: CalendarDays, text: "Set your exam date to unlock your personalised countdown" },
        { icon: BarChart3, text: "Score Predictor tracks your predicted Step 2 score (1–300 scale)" },
        { icon: Target, text: "Study Plan maps your rotation schedule to daily review tasks" },
      ],
    },
    {
      icon: ClipboardList,
      iconColor: "text-indigo-600",
      iconBg: "bg-indigo-50 dark:bg-indigo-900/20",
      title: "How to Study on Step 2 Track",
      subtitle: "Clinical reasoning is the core skill — practice it daily.",
      bullets: [
        { icon: Zap, text: "Study Mode — adaptive sessions prioritise your weakest clinical topics" },
        { icon: ClipboardList, text: "Quiz — vignette-style questions with detailed explanations" },
        { icon: BookOpen, text: "Passages — clinical case passages to sharpen diagnostic reasoning" },
      ],
    },
    {
      icon: Target,
      iconColor: "text-indigo-600",
      iconBg: "bg-indigo-50 dark:bg-indigo-900/20",
      title: "Daily Habits for Step 2",
      subtitle: "Consistency over cramming — every day counts.",
      bullets: [
        { icon: Zap, text: "Daily Challenge — 10 clinical vignettes with a 1.5× XP bonus" },
        { icon: Clock, text: "Daily Review — spaced repetition keeps clinical facts fresh" },
        { icon: BarChart3, text: "Track your Score Predictor — aim for 240+ as your baseline goal" },
      ],
    },
  ],
  premed_classes: [
    {
      icon: FlaskConical,
      iconColor: "text-blue-600 dark:text-blue-400",
      iconBg: "bg-blue-50 dark:bg-blue-900/20",
      title: "Welcome to Pre-med Classes",
      subtitle: "Your dashboard is now focused on your coursework.",
      bullets: [
        { icon: BookOpen, text: "Study by subject — Biology, Chemistry, Physics, and more" },
        { icon: Zap, text: "Flashcards and quizzes mapped to your undergrad curriculum" },
        { icon: Target, text: "Track mastery per topic so you know exactly where to focus" },
      ],
    },
    {
      icon: CalendarDays,
      iconColor: "text-blue-600 dark:text-blue-400",
      iconBg: "bg-blue-50 dark:bg-blue-900/20",
      title: "Build Your Study Routine",
      subtitle: "Consistent daily review is what separates A students.",
      bullets: [
        { icon: Clock, text: "Daily Review — due-today cards surface what you're about to forget" },
        { icon: Zap, text: "Daily Challenge — 10 questions to keep your streak alive" },
        { icon: BarChart3, text: "Progress bars on every subject show you how close you are to mastery" },
      ],
    },
  ],
  med_student_classes: [
    {
      icon: GraduationCap,
      iconColor: "text-violet-600 dark:text-violet-400",
      iconBg: "bg-violet-50 dark:bg-violet-900/20",
      title: "Welcome to Med School Classes",
      subtitle: "Your dashboard is now tuned for MS1/MS2 coursework.",
      bullets: [
        { icon: BookOpen, text: "Study by organ system — Cardio, Neuro, Renal, and more" },
        { icon: Zap, text: "Flashcards and quizzes aligned to your block schedule" },
        { icon: Target, text: "Mastery ratings decay over time — keep reviewing to stay sharp" },
      ],
    },
    {
      icon: CalendarDays,
      iconColor: "text-violet-600 dark:text-violet-400",
      iconBg: "bg-violet-50 dark:bg-violet-900/20",
      title: "Keep Up With Your Blocks",
      subtitle: "Med school moves fast — let spaced repetition do the heavy lifting.",
      bullets: [
        { icon: Clock, text: "Daily Review — clear your due-today queue every morning" },
        { icon: Zap, text: "Daily Challenge — 10 high-yield questions to reinforce the week's block" },
        { icon: BarChart3, text: "Check weak topics in your Profile to prioritise review sessions" },
      ],
    },
  ],
};

const TRACK_LABELS: Record<StudyGoal, string> = {
  mcat_prep: "MCAT Prep",
  step2_prep: "Step 2 CK Prep",
  premed_classes: "Pre-med Classes",
  med_student_classes: "Med School Classes",
};

interface TrackSwitchModalProps {
  newGoal: StudyGoal;
  onComplete: () => void;
}

export default function TrackSwitchModal({ newGoal, onComplete }: TrackSwitchModalProps) {
  const [step, setStep] = useState(0);
  const utils = trpc.useUtils();

  const clearReOnboarding = trpc.onboarding.clearReOnboarding.useMutation({
    onSuccess: () => {
      utils.auth.me.invalidate();
    },
  });

  const slides = TRACK_SLIDES[newGoal] ?? TRACK_SLIDES.mcat_prep;
  const total = slides.length;
  const current = slides[step];
  const Icon = current.icon;
  const isLast = step === total - 1;

  function handleNext() {
    if (isLast) {
      clearReOnboarding.mutate();
      onComplete();
    } else {
      setStep((s) => s + 1);
    }
  }

  function handleSkip() {
    clearReOnboarding.mutate();
    onComplete();
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div className="bg-background rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Progress bar */}
        <div className="flex gap-1 p-4 pb-0">
          {slides.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                i <= step ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="p-6 pt-5">
          {/* Icon + header */}
          <div className="flex items-start gap-4 mb-5">
            <div className={`w-14 h-14 rounded-2xl ${current.iconBg} flex items-center justify-center flex-shrink-0`}>
              <Icon className={`w-7 h-7 ${current.iconColor}`} />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                  {TRACK_LABELS[newGoal]}
                </span>
                <Sparkles className="w-3.5 h-3.5 text-primary" />
              </div>
              <h2 className="text-2xl font-display font-700 tracking-tight text-foreground leading-tight">{current.title}</h2>
              <p className="text-base text-muted-foreground mt-0.5">{current.subtitle}</p>
            </div>
          </div>

          {/* Bullets */}
          <div className="space-y-3 mb-6">
            {current.bullets.map((b, i) => {
              const BIcon = b.icon;
              return (
                <div key={i} className="flex items-start gap-3 bg-muted/50 rounded-xl studola-card p-3">
                  <div className="w-7 h-7 rounded-lg bg-background border border-border flex items-center justify-center flex-shrink-0 mt-0.5">
                    <BIcon className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <p className="text-base text-foreground leading-snug">{b.text}</p>
                </div>
              );
            })}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
                  <ChevronLeft className="w-4 h-4 mr-1" /> Back
                </Button>
              )}
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={handleSkip}>
                Skip
              </Button>
            </div>
            <Button onClick={handleNext} className="gap-2" disabled={clearReOnboarding.isPending}>
              {isLast ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Let's go!
                </>
              ) : (
                <>
                  Next <ChevronRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

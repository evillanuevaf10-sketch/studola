import React, { useState, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import {
  CalendarIcon,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  XCircle,
  Target,
  ClipboardList,
  BarChart3,
  Sparkles,
  Clock,
  BookOpen,
  GraduationCap,
  FlaskConical,
  Stethoscope,
  Brain,
  Heart,
} from "lucide-react";

interface OnboardingWizardProps {
  onComplete: () => void;
}

type StudyGoal = "premed_classes" | "mcat_prep" | "med_student_classes" | "step2_prep";
type Section = "CP" | "CARS" | "BB" | "PS";

const SECTIONS: { id: Section; label: string; color: string }[] = [
  { id: "CP", label: "Chem/Phys", color: "bg-blue-500" },
  { id: "CARS", label: "CARS", color: "bg-purple-500" },
  { id: "BB", label: "Bio/Biochem", color: "bg-violet-500" },
  { id: "PS", label: "Psych/Soc", color: "bg-orange-500" },
];

const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const SCORE_MILESTONES = [
  { score: 500, label: "50th %ile", color: "text-yellow-600" },
  { score: 508, label: "75th %ile", color: "text-orange-600 dark:text-orange-400" },
  { score: 515, label: "90th %ile", color: "text-red-600 dark:text-red-400" },
  { score: 520, label: "97th %ile", color: "text-purple-600" },
];

const GOAL_OPTIONS: {
  id: StudyGoal;
  icon: React.ElementType;
  title: string;
  subtitle: string;
  color: string;
  bgColor: string;
  borderColor: string;
  track: "class" | "exam";
}[] = [
  {
    id: "premed_classes",
    icon: FlaskConical,
    title: "Pre-med Classes",
    subtitle: "Crushing orgo, bio, physics & more",
    color: "text-blue-600 dark:text-blue-400",
    bgColor: "bg-blue-50 dark:bg-blue-900/20",
    borderColor: "border-blue-500",
    track: "class",
  },
  {
    id: "mcat_prep",
    icon: Brain,
    title: "MCAT Prep",
    subtitle: "Building a personalized study plan",
    color: "text-violet-600 dark:text-violet-400",
    bgColor: "bg-violet-50 dark:bg-violet-900/20",
    borderColor: "border-violet-500",
    track: "exam",
  },
  {
    id: "med_student_classes",
    icon: GraduationCap,
    title: "Med School Classes",
    subtitle: "Surviving M1/M2 with your sanity intact",
    color: "text-purple-600",
    bgColor: "bg-purple-50 dark:bg-purple-900/20",
    borderColor: "border-purple-500",
    track: "class",
  },
  {
    id: "step2_prep",
    icon: Stethoscope,
    title: "Step 2 / Shelf Prep",
    subtitle: "Targeting a competitive score",
    color: "text-orange-600 dark:text-orange-400",
    bgColor: "bg-orange-50 dark:bg-orange-900/20",
    borderColor: "border-orange-500",
    track: "exam",
  },
];

export default function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  // Step 0 = goal selector (always first)
  // Class track: 0 → myWhy → done
  // Exam track: 0 → 1 (exam date) → 2 (target score) → 3 (diagnostic) → 4 (availability) → myWhy → 6 (plan preview) → done
  const [step, setStep] = useState(0);
  const [studyGoal, setStudyGoal] = useState<StudyGoal | null>(null);

  const selectedGoalOption = GOAL_OPTIONS.find(g => g.id === studyGoal);
  const isClassTrack = selectedGoalOption?.track === "class";
  const isExamTrack = selectedGoalOption?.track === "exam";

  // Exam-prep steps only
  const [examDate, setExamDate] = useState<Date | undefined>();
  const [notScheduled, setNotScheduled] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [targetScore, setTargetScore] = useState(510);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showExplanation, setShowExplanation] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [studyDays, setStudyDays] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  const [planPreview, setPlanPreview] = useState<any>(null);

  // Class track: exam/class info
  const [classExamName, setClassExamName] = useState("");
  const [classExamDate, setClassExamDate] = useState<Date | undefined>();
  const [classCalendarOpen, setClassCalendarOpen] = useState(false);
  const [classExamStep, setClassExamStep] = useState(false);

  // My Why (both tracks)
  const [myWhy, setMyWhy] = useState("");
  const [myWhyStep, setMyWhyStep] = useState(false);

  // Diagnostic data
  const { data: diagnosticData, isLoading: diagnosticLoading, isError: diagnosticError } = trpc.onboarding.getDiagnosticQuestions.useQuery(
    undefined,
    { retry: 1, retryDelay: 1000, enabled: isExamTrack }
  );
  const [diagnosticTimedOut, setDiagnosticTimedOut] = useState(false);
  useEffect(() => {
    if (step !== 3) return;
    const timer = setTimeout(() => {
      if (!diagnosticData) setDiagnosticTimedOut(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [step, diagnosticData]);

  const completeOnboarding = trpc.onboarding.completeOnboarding.useMutation();
  const setMyWhyMutation = trpc.myWhy.set.useMutation();

  const allQuestions = useMemo(() => {
    if (!diagnosticData?.diagnostic_exam?.sections) return [];
    return diagnosticData.diagnostic_exam.sections.flatMap((s: any) => s.questions ?? []);
  }, [diagnosticData]);

  const diagnosticResults = useMemo(() => {
    if (!diagnosticData?.diagnostic_exam?.sections) return { CP: 0.5, CARS: 0.5, BB: 0.5, PS: 0.5 };
    const results: Record<string, { correct: number; total: number }> = {
      CP: { correct: 0, total: 0 },
      CARS: { correct: 0, total: 0 },
      BB: { correct: 0, total: 0 },
      PS: { correct: 0, total: 0 },
    };
    for (const section of diagnosticData.diagnostic_exam.sections) {
      const sectionId = section.section_id as string;
      for (const q of section.questions ?? []) {
        const userAnswer = answers[q.question_id];
        if (userAnswer !== undefined) {
          results[sectionId].total++;
          if (userAnswer === q.correct_answer) results[sectionId].correct++;
        }
      }
    }
    return Object.fromEntries(
      Object.entries(results).map(([k, v]) => [k, v.total > 0 ? v.correct / v.total : 0.5])
    );
  }, [answers, diagnosticData]);

  const currentQuestion = allQuestions[currentQuestionIdx];
  const isLastQuestion = currentQuestionIdx >= allQuestions.length - 1;

  function handleSelectAnswer(choice: string) {
    if (showExplanation) return;
    setSelectedAnswer(choice);
    setShowExplanation(true);
    if (currentQuestion) {
      setAnswers(prev => ({ ...prev, [currentQuestion.question_id]: choice }));
    }
  }

  function handleNextQuestion() {
    setShowExplanation(false);
    setSelectedAnswer(null);
    if (isLastQuestion) {
      setStep(4);
    } else {
      setCurrentQuestionIdx(i => i + 1);
    }
  }

  function toggleStudyDay(day: string) {
    setStudyDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  }

  function getSectionScore(sectionId: string) {
    return Math.round((diagnosticResults[sectionId] ?? 0.5) * 100);
  }

  function getSectionScoreLabel(score: number) {
    if (score >= 80) return { label: "Strong", color: "text-violet-600 dark:text-violet-400" };
    if (score >= 60) return { label: "Good", color: "text-blue-600 dark:text-blue-400" };
    if (score >= 40) return { label: "Needs Work", color: "text-orange-600 dark:text-orange-400" };
    return { label: "Focus Area", color: "text-red-600 dark:text-red-400" };
  }

  async function handleGoalSelected() {
    if (!studyGoal) return;
    if (isClassTrack) {
      // Class track: go to class/exam info step
      setClassExamStep(true);
    } else {
      // Exam track: go to exam date step
      setStep(1);
    }
  }

  async function handleClassExamNext() {
    // Move from class exam step to My Why
    setClassExamStep(false);
    setMyWhyStep(true);
  }

  async function handleGeneratePlan() {
    const dateStr = notScheduled
      ? "not_scheduled"
      : examDate
      ? format(examDate, "yyyy-MM-dd")
      : "not_scheduled";

    try {
      const result = await completeOnboarding.mutateAsync({
        studyGoal: studyGoal ?? undefined,
        examDate: dateStr,
        targetScore,
        diagnosticResults,
        userAvailability: { hoursPerDay, days: studyDays },
      });
      setPlanPreview(result);
      setMyWhyStep(true);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleMyWhyNext() {
    if (myWhy.trim()) {
      try {
        await setMyWhyMutation.mutateAsync({ myWhy: myWhy.trim() });
      } catch {
        // Non-blocking
      }
    }
    if (isClassTrack) {
      // Complete onboarding for class track (save classExamName + classExamDate as examDate)
      try {
        await completeOnboarding.mutateAsync({
          studyGoal: studyGoal ?? undefined,
          myWhy: myWhy.trim() || undefined,
          examDate: classExamDate ? format(classExamDate, "yyyy-MM-dd") : undefined,
          classExamName: classExamName.trim() || undefined,
        });
      } catch {
        // Non-blocking
      }
      onComplete();
    } else {
      setStep(6);
    }
  }

  const weeksUntilExam = planPreview?.weeksUntilExam ?? 16;
  const totalTasks = planPreview?.totalTasks ?? 0;

  // Progress calculation — exam track: 7 steps (0-6), class track: 3 steps (0, classExam, myWhy)
  // Exam track steps: 0=goal(14%), 1=date(28%), 2=score(42%), 3=diagnostic(57%), 4=availability(71%), myWhy(85%), 6=plan(100%)
  // Class track steps: 0=goal(25%), classExam(50%), myWhy(75%), done(100%)
  let progressValue = 0;
  if (step === 6) {
    // Final step (plan preview) = 100%
    progressValue = 100;
  } else if (myWhyStep) {
    progressValue = isClassTrack ? 75 : 85;
  } else if (classExamStep) {
    progressValue = 50;
  } else if (step === 0) {
    progressValue = isClassTrack ? 25 : 14;
  } else {
    // Exam track: steps 1-4 map to 28%, 42%, 57%, 71%
    const examStepPcts = [14, 28, 42, 57, 71];
    progressValue = examStepPcts[step] ?? 14;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background overflow-y-auto">
      <div className="flex-1 flex flex-col w-full max-w-2xl mx-auto min-h-full">
        {/* Header */}
        <div className="px-8 pt-8 pb-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                {myWhyStep ? "Almost there!" : step === 6 ? "You're all set!" : "Setting up your experience"}
              </span>
            </div>
            <span className="text-sm text-gray-400">{Math.round(progressValue)}%</span>
          </div>
          <Progress value={progressValue} className="h-1.5" />
        </div>

        {/* ── Class Track: Exam/Class Info Step ── */}
        {classExamStep && !myWhyStep && (
          <div className="px-8 pb-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">
                  Tell us about your {studyGoal === "med_student_classes" ? "class" : "course"}
                </h2>
                <p className="text-base text-gray-500 dark:text-gray-400">We'll personalize your AI Study Hub for it.</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Class / Exam name <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={classExamName}
                  onChange={(e) => setClassExamName(e.target.value)}
                  placeholder={studyGoal === "med_student_classes" ? "e.g. Biochemistry, Anatomy, Physiology" : "e.g. Orgo 2, Biochem, Physics"}
                  maxLength={80}
                  className="w-full rounded-xl studola-card border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40 dark:bg-gray-800 px-4 py-3 text-sm text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Exam date <span className="text-gray-400">(optional)</span>
                </label>
                <Popover open={classCalendarOpen} onOpenChange={setClassCalendarOpen}>
                  <PopoverTrigger asChild>
                    <button
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl studola-card border-2 text-left transition-colors ${
                        classExamDate
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400"
                          : "border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:border-blue-700 text-gray-500 dark:text-gray-400"
                      }`}
                    >
                      <CalendarIcon className="w-5 h-5 shrink-0" />
                      <span className="font-medium">
                        {classExamDate ? format(classExamDate, "MMMM d, yyyy") : "Select exam date (optional)"}
                      </span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={classExamDate}
                      onSelect={(d) => { setClassExamDate(d); setClassCalendarOpen(false); }}
                      disabled={(d) => d < new Date()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {classExamDate && (
                  <button
                    onClick={() => setClassExamDate(undefined)}
                    className="mt-1.5 text-xs text-gray-400 hover:text-gray-600 dark:text-gray-400"
                  >
                    Clear date
                  </button>
                )}
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl studola-card p-6 text-sm text-blue-700 dark:text-blue-300">
                <strong>How it helps:</strong> The AI Study Hub will use this context to generate notes, flashcards, and quizzes tuned to your specific class.
              </div>
            </div>

            <div className="mt-8 flex justify-between">
              <Button variant="ghost" onClick={() => { setClassExamStep(false); setStep(0); }}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button
                onClick={handleClassExamNext}
                className="bg-blue-600 hover:bg-blue-700 text-white px-8"
              >
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 0: Goal Selector ── */}
        {step === 0 && !myWhyStep && !classExamStep && (
          <div className="px-8 pb-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 dark:text-white mb-1">Hey! What are you studying for?</h2>
              <p className="text-base text-gray-500 dark:text-gray-400">We'll set up the right experience for you.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
              {GOAL_OPTIONS.map(goal => {
                const Icon = goal.icon;
                const isSelected = studyGoal === goal.id;
                return (
                  <button
                    key={goal.id}
                    onClick={() => setStudyGoal(goal.id)}
                    className={`flex items-start gap-4 p-5 rounded-xl studola-card border-2 text-left transition-all ${
                      isSelected
                        ? `${goal.borderColor} ${goal.bgColor}`
                        : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600"
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isSelected ? goal.bgColor : "bg-gray-100 dark:bg-gray-800/50 dark:bg-gray-800"}`}>
                      <Icon className={`w-5 h-5 ${isSelected ? goal.color : "text-gray-500"}`} />
                    </div>
                    <div>
                      <div className={`font-semibold text-sm ${isSelected ? "text-gray-900 dark:text-gray-100 dark:text-white" : "text-gray-800 dark:text-gray-200"}`}>
                        {goal.title}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{goal.subtitle}</div>
                      {goal.track === "exam" && (
                        <span className="inline-block mt-1.5 text-xs px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 font-medium">Includes study plan</span>
                      )}
                    </div>
                    {isSelected && (
                      <CheckCircle2 className={`w-5 h-5 ml-auto shrink-0 ${goal.color}`} />
                    )}
                  </button>
                );
              })}
            </div>

            <Button
              onClick={handleGoalSelected}
              disabled={!studyGoal}
              className="w-full bg-violet-600 hover:bg-violet-700 text-white py-3 text-base font-semibold"
            >
              Let's go <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}

        {/* ── Step 1: Exam Date (exam track only) ── */}
        {step === 1 && !myWhyStep && (
          <div className="px-8 pb-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                <CalendarIcon className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">
                  When is your {studyGoal === "step2_prep" ? "Step 2" : "MCAT"}?
                </h2>
                <p className="text-base text-gray-500 dark:text-gray-400">We'll build your plan around your test date.</p>
              </div>
            </div>

            <div className="space-y-4">
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <button
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl studola-card border-2 text-left transition-colors ${
                      examDate
                        ? "border-violet-500 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300"
                        : "border-gray-200 dark:border-gray-700 hover:border-violet-300 dark:border-violet-700 text-gray-500 dark:text-gray-400"
                    }`}
                    onClick={() => { if (notScheduled) setNotScheduled(false); }}
                  >
                    <CalendarIcon className="w-5 h-5 shrink-0" />
                    <span className="font-medium">
                      {examDate ? format(examDate, "MMMM d, yyyy") : "Select your exam date"}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={examDate}
                    onSelect={(d) => { setExamDate(d); setNotScheduled(false); setCalendarOpen(false); }}
                    disabled={(d) => d < new Date()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              <button
                onClick={() => { setNotScheduled(!notScheduled); setExamDate(undefined); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl studola-card border-2 text-left transition-colors ${
                  notScheduled
                    ? "border-violet-500 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300"
                    : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400"
                }`}
              >
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 ${notScheduled ? "border-violet-500 bg-violet-500" : "border-gray-300 dark:border-gray-700"}`}>
                  {notScheduled && <CheckCircle2 className="w-3 h-3 text-white" />}
                </div>
                <span className="font-medium">I haven't scheduled my exam yet</span>
              </button>

              {notScheduled && (
                <p className="text-base text-gray-500 bg-gray-50 dark:bg-gray-800/40 dark:bg-gray-800 rounded-lg px-4 py-3">
                  No problem! We'll create a 16-week plan. You can update your exam date anytime.
                </p>
              )}
            </div>

            <div className="mt-8 flex justify-between">
              <Button variant="ghost" onClick={() => setStep(0)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button
                onClick={() => setStep(2)}
                disabled={!examDate && !notScheduled}
                className="bg-violet-600 hover:bg-violet-700 text-white px-8"
              >
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 2: Target Score (exam track only) ── */}
        {step === 2 && !myWhyStep && (
          <div className="px-8 pb-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">What's your target score?</h2>
                <p className="text-base text-gray-500 dark:text-gray-400">We'll tailor the difficulty and pacing to your goal.</p>
              </div>
            </div>

            <div className="text-center mb-8">
              <div className="text-6xl font-bold text-gray-900 dark:text-gray-100 dark:text-white mb-1">{targetScore}</div>
              <div className="text-sm text-gray-500">out of 528</div>
            </div>

            <div className="px-4 mb-8">
              <Slider
                min={472}
                max={528}
                step={1}
                value={[targetScore]}
                onValueChange={([v]) => setTargetScore(v)}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-400 mt-2">
                <span>472</span>
                <span>528</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {SCORE_MILESTONES.map(m => (
                <button
                  key={m.score}
                  onClick={() => setTargetScore(m.score)}
                  className={`px-4 py-3 rounded-xl studola-card border-2 text-left transition-colors ${
                    targetScore === m.score
                      ? "border-violet-500 bg-violet-50 dark:bg-violet-900/20"
                      : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:border-gray-700"
                  }`}
                >
                  <div className="font-bold text-gray-900 dark:text-gray-100 dark:text-white">{m.score}</div>
                  <div className={`text-xs font-medium ${m.color}`}>{m.label}</div>
                </button>
              ))}
            </div>

            <div className="mt-8 flex justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button onClick={() => setStep(3)} className="bg-violet-600 hover:bg-violet-700 text-white px-8">
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 3: Diagnostic Exam (exam track only) ── */}
        {step === 3 && !myWhyStep && (
          <div className="px-8 pb-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">Quick Diagnostic</h2>
                <p className="text-base text-gray-500 dark:text-gray-400">12 questions · No time limit · Finds your weak spots</p>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-6">
              <Progress value={((currentQuestionIdx + 1) / Math.max(allQuestions.length, 1)) * 100} className="flex-1 h-2" />
              <span className="text-xs text-gray-500 shrink-0">{currentQuestionIdx + 1}/{allQuestions.length}</span>
            </div>

            <div className="flex gap-2 mb-4 flex-wrap">
              {SECTIONS.map(s => (
                <div key={s.id} className="flex items-center gap-1 text-xs bg-gray-100 dark:bg-gray-800/50 dark:bg-gray-800 rounded-full px-2 py-1">
                  <div className={`w-2 h-2 rounded-full ${s.color}`} />
                  <span className="text-gray-600 dark:text-gray-400">{s.label}</span>
                </div>
              ))}
            </div>

            {(diagnosticError || diagnosticTimedOut) ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mx-auto mb-4">
                  <ClipboardList className="w-6 h-6 text-orange-500" />
                </div>
                <p className="text-gray-700 dark:text-gray-300 font-semibold mb-2">Couldn't load diagnostic questions</p>
                <p className="text-base text-gray-500 mb-6">No worries — you can skip this and we'll calibrate your plan as you go.</p>
                <Button onClick={() => setStep(4)} className="bg-violet-600 hover:bg-violet-700 text-white px-8">
                  Continue Without Diagnostic →
                </Button>
              </div>
            ) : diagnosticLoading && allQuestions.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-base text-gray-500 mb-4">Loading questions...</p>
                <Button variant="outline" onClick={() => setStep(4)} className="text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:bg-gray-800/40">
                  Skip Diagnostic →
                </Button>
              </div>
            ) : currentQuestion ? (
              <div className="space-y-4">
                {currentQuestion.passage_text && (
                  <div className="bg-gray-50 dark:bg-gray-800/40 dark:bg-gray-800 rounded-xl studola-card p-6 max-h-48 overflow-y-auto">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Passage</p>
                    <p className="text-base text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                      {currentQuestion.passage_text.slice(0, 600)}
                      {currentQuestion.passage_text.length > 600 && "..."}
                    </p>
                  </div>
                )}

                <div className="studola-card bg-card dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6">
                  <p className="text-base font-semibold text-gray-500 mb-2">
                    Q{currentQuestionIdx + 1} · {currentQuestion.topic ?? "General"}
                  </p>
                  <p className="text-base font-medium text-gray-900 dark:text-gray-100 dark:text-white leading-relaxed">
                    {currentQuestion.question_text}
                  </p>
                </div>

                <div className="space-y-2">
                  {Object.entries(currentQuestion.choices ?? {}).map(([key, text]) => {
                    const isCorrect = key === currentQuestion.correct_answer;
                    const isSelected = key === selectedAnswer;
                    let cls = "w-full text-left px-4 py-3 rounded-xl studola-card border-2 text-sm transition-all ";
                    if (!showExplanation) {
                      cls += "border-gray-200 dark:border-gray-700 hover:border-violet-300 dark:border-violet-700 hover:bg-violet-50 dark:bg-violet-900/20 text-gray-700 dark:text-gray-300";
                    } else if (isCorrect) {
                      cls += "border-violet-500 bg-violet-50 dark:bg-violet-900/20 text-violet-800 dark:text-violet-300 font-medium";
                    } else if (isSelected) {
                      cls += "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300";
                    } else {
                      cls += "border-gray-200 dark:border-gray-700 text-gray-400";
                    }
                    return (
                      <button key={key} className={cls} onClick={() => handleSelectAnswer(key)}>
                        <span className="font-bold mr-2">{key}.</span>
                        {text as string}
                        {showExplanation && isCorrect && <CheckCircle2 className="inline w-4 h-4 ml-2 text-violet-600 dark:text-violet-400" />}
                        {showExplanation && isSelected && !isCorrect && <XCircle className="inline w-4 h-4 ml-2 text-red-500" />}
                      </button>
                    );
                  })}
                </div>

                {showExplanation && (
                  <div className="bg-blue-50 dark:bg-blue-900/20 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-xl studola-card p-6">
                    <p className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-1">Explanation</p>
                    <p className="text-base text-blue-900 dark:text-blue-200">{currentQuestion.explanation}</p>
                  </div>
                )}

                {showExplanation && (
                  <Button onClick={handleNextQuestion} className="w-full bg-violet-600 hover:bg-violet-700 text-white">
                    {isLastQuestion ? "See My Results →" : "Next Question →"}
                  </Button>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">Loading questions...</div>
            )}

            <div className="mt-4 flex justify-between">
              <Button variant="ghost" onClick={() => setStep(2)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button variant="outline" onClick={() => setStep(4)} className="text-gray-500">
                Skip diagnostic
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 4: Results + Availability (exam track only) ── */}
        {step === 4 && !myWhyStep && (
          <div className="px-8 pb-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">Your Diagnostic Results</h2>
                <p className="text-base text-gray-500 dark:text-gray-400">We'll prioritize your weakest sections.</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-8">
              {SECTIONS.map(s => {
                const score = getSectionScore(s.id);
                const { label, color } = getSectionScoreLabel(score);
                return (
                  <div key={s.id} className="bg-gray-50 dark:bg-gray-800/40 dark:bg-gray-800 rounded-xl studola-card p-6">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{s.label}</span>
                      <span className={`text-xs font-bold ${color}`}>{label}</span>
                    </div>
                    <div className="flex items-end gap-2">
                      <span className="text-2xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">{score}%</span>
                    </div>
                    <div className="mt-2 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${s.color}`} style={{ width: `${score}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t dark:border-gray-700 pt-6">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-gray-500" />
                <h3 className="font-semibold text-gray-900 dark:text-gray-100 dark:text-white">Study Availability</h3>
              </div>

              <div className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm text-gray-600 dark:text-gray-400">Hours per study day</label>
                  <span className="font-bold text-violet-600 dark:text-violet-400">{hoursPerDay}h</span>
                </div>
                <Slider
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={[hoursPerDay]}
                  onValueChange={([v]) => setHoursPerDay(v)}
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>30 min</span>
                  <span>8 hours</span>
                </div>
              </div>

              <div>
                <label className="text-sm text-gray-600 dark:text-gray-400 block mb-2">Study days</label>
                <div className="flex gap-2 flex-wrap">
                  {DAYS_OF_WEEK.map(day => (
                    <button
                      key={day}
                      onClick={() => toggleStudyDay(day)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                        studyDays.includes(day)
                          ? "bg-violet-600 text-white"
                          : "bg-gray-100 dark:bg-gray-800/50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-8 flex justify-between">
              <Button variant="ghost" onClick={() => setStep(3)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button
                onClick={handleGeneratePlan}
                disabled={studyDays.length === 0 || completeOnboarding.isPending}
                className="bg-violet-600 hover:bg-violet-700 text-white px-8"
              >
                {completeOnboarding.isPending ? "Generating..." : "Generate My Plan →"}
              </Button>
            </div>
          </div>
        )}

        {/* ── My Why (both tracks) ── */}
        {myWhyStep && step !== 6 && (
          <div className="px-8 pb-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center">
                <Heart className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">What's Your Why?</h2>
                <p className="text-base text-gray-500 dark:text-gray-400">Your motivation will keep you going on tough days.</p>
              </div>
            </div>

            <p className="text-base text-gray-600 dark:text-gray-400 mb-4">
              Write a sentence or two about <strong>why you're pursuing medicine</strong>. We'll surface this on your dashboard to keep you anchored.
            </p>

            <div className="flex flex-wrap gap-2 mb-4">
              {[
                "I want to help underserved communities",
                "I want to follow in my family's footsteps",
                "I want to make a difference in people's lives",
                "I want to solve complex medical puzzles",
              ].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => setMyWhy(prompt)}
                  className="text-xs px-3 py-1.5 rounded-full border border-rose-200 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:bg-rose-900/30 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <textarea
              value={myWhy}
              onChange={(e) => setMyWhy(e.target.value)}
              placeholder="e.g. I want to become a doctor to give back to my community and honor my grandmother's memory…"
              rows={4}
              maxLength={500}
              className="w-full rounded-xl studola-card border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40 dark:bg-gray-800 p-6 text-sm text-gray-800 dark:text-gray-200 resize-none focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent"
            />
            <div className="text-right text-xs text-gray-400 mt-1">{myWhy.length}/500</div>

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" className="text-gray-400" onClick={async () => {
                if (isClassTrack) {
                  try { await completeOnboarding.mutateAsync({ studyGoal: studyGoal ?? undefined }); } catch {}
                  onComplete();
                } else {
                  setStep(6);
                }
              }}>
                Skip
              </Button>
              <Button
                onClick={handleMyWhyNext}
                disabled={setMyWhyMutation.isPending || completeOnboarding.isPending}
                className="bg-violet-600 hover:bg-violet-700 text-white px-8"
              >
                {(setMyWhyMutation.isPending || completeOnboarding.isPending) ? "Saving..." : "Save & Continue →"}
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 6: Plan Preview (exam track only) ── */}
        {step === 6 && (
          <div className="px-8 pb-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 dark:text-white">Your Study Plan is Ready!</h2>
                <p className="text-base text-gray-500 dark:text-gray-400">Personalized to your strengths and schedule.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-violet-50 dark:bg-violet-900/20 dark:bg-violet-900/30 rounded-xl studola-card p-6 text-center">
                <div className="text-2xl font-bold text-violet-700 dark:text-violet-300 dark:text-violet-400">{weeksUntilExam}</div>
                <div className="text-xs text-violet-600 dark:text-violet-400 dark:text-violet-500 mt-1">Weeks to Exam</div>
              </div>
              <div className="bg-blue-50 dark:bg-blue-900/20 dark:bg-blue-900/30 rounded-xl studola-card p-6 text-center">
                <div className="text-2xl font-bold text-blue-700 dark:text-blue-400">{totalTasks}</div>
                <div className="text-xs text-blue-600 dark:text-blue-400 dark:text-blue-500 mt-1">Study Sessions</div>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 dark:bg-purple-900/30 rounded-xl studola-card p-6 text-center">
                <div className="text-2xl font-bold text-purple-700 dark:text-purple-300 dark:text-purple-400">{targetScore}</div>
                <div className="text-xs text-purple-600 dark:text-purple-500 mt-1">Target Score</div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-800/40 dark:bg-gray-800 rounded-xl studola-card p-6 mb-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Priority Focus Areas</h3>
              <div className="space-y-2">
                {SECTIONS
                  .map(s => ({ ...s, score: getSectionScore(s.id) }))
                  .sort((a, b) => a.score - b.score)
                  .slice(0, 2)
                  .map(s => (
                    <div key={s.id} className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${s.color}`} />
                      <span className="text-sm text-gray-700 dark:text-gray-300 flex-1">{s.label}</span>
                      <Badge variant="secondary" className="text-xs">{getSectionScore(s.id)}% diagnostic</Badge>
                    </div>
                  ))}
              </div>
            </div>

            <div className="space-y-2 mb-8">
              {[
                "48 MCAT topics organized by priority",
                "15 full-length practice exams anchored to milestones",
                "Daily study sessions tailored to your schedule",
                "Automatic rescheduling if you fall behind",
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <CheckCircle2 className="w-4 h-4 text-violet-500 shrink-0" />
                  {item}
                </div>
              ))}
            </div>

            <Button
              onClick={onComplete}
              className="w-full bg-violet-600 hover:bg-violet-700 text-white py-4 text-base font-semibold"
            >
              Start Studying!
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { playDeckComplete } from "@/lib/sounds";
import {
  Flag,
  ChevronLeft,
  ChevronRight,
  Clock,
  Menu,
  X,
  AlertTriangle,
  Coffee,
  CheckCircle2,
  BookOpen,
  Pause,
  Play,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

// ── Types ──────────────────────────────────────────────────────────────────────
interface Choice { A: string; B: string; C: string; D: string }
interface Question {
  question_id: string;
  question_number: number;
  question: string;
  choices: Choice;
  answer: string;
  explanation: string;
  topic?: string;
  difficulty?: string;
}
interface Item {
  type: "passage" | "standalone";
  passage_id?: string;
  passage_text?: string;
  topic?: string;
  difficulty?: string;
  questions: Question[];
}
interface Section {
  section_name: string;
  section_code: string;
  time_minutes: number;
  total_questions: number;
  items: Item[];
}
interface ExamData {
  exam_id: string;
  exam_name: string;
  total_questions: number;
  total_time_minutes: number;
  sections: Section[];
}

// ── Flatten sections into a flat question list with passage context ─────────────
function flattenSection(section: Section) {
  const flat: Array<{ q: Question; passageText?: string; passageId?: string; passageQuestions?: Question[] }> = [];
  for (const item of section.items) {
    if (item.type === "passage") {
      for (const q of item.questions) {
        flat.push({ q, passageText: item.passage_text, passageId: item.passage_id, passageQuestions: item.questions });
      }
    } else {
      for (const q of (item.questions ?? [])) {
        flat.push({ q });
      }
    }
  }
  return flat;
}

// ── Timer display ──────────────────────────────────────────────────────────────
function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ── Section break screen ───────────────────────────────────────────────────────
function SectionBreakScreen({
  nextSectionName,
  onContinue,
}: {
  nextSectionName: string;
  onContinue: () => void;
}) {
  usePageTitle("Practice Exam");
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="max-w-md w-full mx-4 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mx-auto">
          <Coffee className="w-8 h-8 text-violet-400" />
        </div>
        <div>
          <h2 className="text-3xl font-display font-800 tracking-tight text-foreground mb-2">Section Complete</h2>
          <p className="text-muted-foreground">
            Take a short break. When you're ready, continue to:
          </p>
          <p className="text-lg font-semibold text-violet-400 mt-2">{nextSectionName}</p>
        </div>
        <Button
          className="bg-violet-600 hover:bg-violet-700 text-white px-8"
          onClick={onContinue}
        >
          Start Next Section
        </Button>
      </div>
    </div>
  );
}

// ── Submission confirmation screen ─────────────────────────────────────────────
function SubmitConfirmScreen({
  unansweredCount,
  flaggedCount,
  onConfirm,
  onCancel,
  isSubmitting,
}: {
  unansweredCount: number;
  flaggedCount: number;
  onConfirm: () => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="max-w-md w-full mx-4 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8 text-amber-400" />
        </div>
        <div>
          <h2 className="text-3xl font-display font-800 tracking-tight text-foreground mb-2">Submit Exam?</h2>
          {unansweredCount > 0 && (
            <p className="text-amber-400 text-base mb-1">{unansweredCount} question{unansweredCount !== 1 ? "s" : ""} unanswered</p>
          )}
          {flaggedCount > 0 && (
            <p className="text-orange-400 text-base mb-1">{flaggedCount} question{flaggedCount !== 1 ? "s" : ""} flagged for review</p>
          )}
          <p className="text-muted-foreground text-base mt-2">
            Once submitted, you cannot change your answers.
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onCancel} disabled={isSubmitting}>
            Go Back
          </Button>
          <Button
            className="flex-1 bg-violet-600 hover:bg-violet-700 text-white"
            onClick={onConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Submitting..." : "Submit Exam"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Main exam component ────────────────────────────────────────────────────────
export default function PracticeExamTakePage() {
  const { examId } = useParams<{ examId: string }>();
  const [, navigate] = useLocation();
  // Detect testDayMode from URL query param
  const isTestDayMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("testDayMode") === "true";

  const { data: examData, isLoading } = trpc.practiceExams.getExamData.useQuery(
    { examId: examId ?? "" },
    { enabled: !!examId }
  );
  const { data: existingAttempt } = trpc.practiceExams.getAttempt.useQuery(
    { examId: examId ?? "" },
    { enabled: !!examId }
  );

  const startExam = trpc.practiceExams.startExam.useMutation();
  const saveProgress = trpc.practiceExams.saveProgress.useMutation();
  const completeExam = trpc.practiceExams.completeExam.useMutation();

  // ── State ──────────────────────────────────────────────────────────────────
  const [currentSectionIdx, setCurrentSectionIdx] = useState(0);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [timeRemaining, setTimeRemaining] = useState<number[]>([]);
  const [showBreak, setShowBreak] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showNav, setShowNav] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  // Track answer timestamps for Test Day Mode pressure report
  const [answerTimestamps, setAnswerTimestamps] = useState<Array<{ questionId: string; answeredAt: number }>>([]);
  const pauseExam = trpc.practiceExamEnhanced.pause.useMutation();
  const resumeExam = trpc.practiceExamEnhanced.resume.useMutation();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoSaveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const answersRef = useRef(answers);
  const flaggedRef = useRef(flagged);
  answersRef.current = answers;
  flaggedRef.current = flagged;

  // ── Flatten all sections ───────────────────────────────────────────────────
  const sections: Section[] = (examData as ExamData | null)?.sections ?? [];
  const currentSection = sections[currentSectionIdx];
  const flatQuestions = currentSection ? flattenSection(currentSection) : [];
  const currentEntry = flatQuestions[currentQIdx];

  // ── Initialize from existing attempt or start fresh ────────────────────────
  useEffect(() => {
    if (!examData || isStarted) return;
    const exam = examData as ExamData;
    const initialTimes = exam.sections.map((s: Section) => s.time_minutes * 60);

    if (existingAttempt?.status === "in_progress") {
      // Resume
      const savedAnswers = existingAttempt.answers ? JSON.parse(existingAttempt.answers) : {};
      const savedTimes = existingAttempt.sectionTimeRemaining
        ? JSON.parse(existingAttempt.sectionTimeRemaining)
        : initialTimes;
      const savedSectionIdx = existingAttempt.currentSectionIndex ?? 0;
      const savedQIdx = existingAttempt.currentQuestionIndex ?? 0;
      const savedFlagged = existingAttempt.flaggedQuestions
        ? JSON.parse(existingAttempt.flaggedQuestions)
        : [];
      setAnswers(savedAnswers);
      setTimeRemaining(savedTimes);
      setCurrentSectionIdx(savedSectionIdx);
      setCurrentQIdx(savedQIdx);
      setFlagged(new Set(savedFlagged));
      setIsStarted(true);
    } else {
      // Start fresh
      setTimeRemaining(initialTimes);
      startExam.mutate({ examId: examId!, sectionTimeRemaining: initialTimes });
      setIsStarted(true);
    }
  }, [examData, existingAttempt, isStarted, examId]);

  // ── Pause / Resume ─────────────────────────────────────────────────────────
  const handlePause = async () => {
    if (!existingAttempt?.id) return;
    clearInterval(timerRef.current!);
    setIsPaused(true);
    await pauseExam.mutateAsync({ attemptId: existingAttempt.id });
    toast.info("Exam paused. Your progress is saved.");
  };
  const handleResume = async () => {
    if (!existingAttempt?.id) return;
    setIsPaused(false);
    await resumeExam.mutateAsync({ attemptId: existingAttempt.id });
  };

  // ── Timer ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isStarted || showBreak || showSubmitConfirm || timeRemaining.length === 0 || isPaused) return;
    timerRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        const next = [...prev];
        if (next[currentSectionIdx] > 0) {
          next[currentSectionIdx]--;
        } else {
          // Time's up for this section
          clearInterval(timerRef.current!);
          handleSectionComplete();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, [isStarted, currentSectionIdx, showBreak, showSubmitConfirm, isPaused]);

  // ── Auto-save every 30 seconds ─────────────────────────────────────────────
  useEffect(() => {
    if (!isStarted) return;
    autoSaveRef.current = setInterval(() => {
      saveProgress.mutate({
        examId: examId!,
        currentSectionIndex: currentSectionIdx,
        currentQuestionIndex: currentQIdx,
        answers: answersRef.current,
        flaggedQuestions: Array.from(flaggedRef.current),
        sectionTimeRemaining: timeRemaining,
      });
    }, 30000);
    return () => clearInterval(autoSaveRef.current!);
  }, [isStarted, currentSectionIdx, currentQIdx, examId]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleAnswer = (questionId: string, choice: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: choice }));
    // Track timestamps for Test Day Mode pressure report
    if (isTestDayMode) {
      setAnswerTimestamps(prev => {
        const filtered = prev.filter(t => t.questionId !== questionId);
        return [...filtered, { questionId, answeredAt: Date.now() }];
      });
    }
  };

  const handleFlag = (questionId: string) => {
    setFlagged(prev => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const handleSectionComplete = useCallback(() => {
    clearInterval(timerRef.current!);
    if (currentSectionIdx < sections.length - 1) {
      setShowBreak(true);
    } else {
      setShowSubmitConfirm(true);
    }
  }, [currentSectionIdx, sections.length]);

  const handleNextSection = () => {
    setShowBreak(false);
    setCurrentSectionIdx(prev => prev + 1);
    setCurrentQIdx(0);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const result = await completeExam.mutateAsync({
        examId: examId!,
        answers: answersRef.current,
        testDayMode: isTestDayMode || undefined,
        answerTimestamps: isTestDayMode ? answerTimestamps : undefined,
      });
      playDeckComplete();
      if (result.newBadge) {
        toast.success(`Badge Unlocked: ${result.newBadge.name}!`, { duration: 5000 });
      }
      if (result.xpAwarded > 0) {
        toast.success(`+${result.xpAwarded} XP earned!`, { duration: 3000 });
      }
      if (isTestDayMode) {
        navigate(`/test-day/results/${examId}`);
      } else {
        navigate(`/practice-exams/${examId}/results`);
      }
    } catch {
      toast.error("Failed to submit exam. Please try again.");
      setIsSubmitting(false);
    }
  };

  const unansweredCount = flatQuestions.filter(e => !answers[e.q.question_id]).length;
  const flaggedCount = flagged.size;

  // ── Loading ────────────────────────────────────────────────────────────────
  if (isLoading || !isStarted || !currentEntry) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground">Loading exam...</div>
      </div>
    );
  }

  // ── Section break ──────────────────────────────────────────────────────────
  if (showBreak) {
    return (
      <SectionBreakScreen
        nextSectionName={sections[currentSectionIdx + 1]?.section_name ?? ""}
        onContinue={handleNextSection}
      />
    );
  }

  // ── Submit confirm ─────────────────────────────────────────────────────────
  if (showSubmitConfirm) {
    return (
      <SubmitConfirmScreen
        unansweredCount={unansweredCount}
        flaggedCount={flaggedCount}
        onConfirm={handleSubmit}
        onCancel={() => setShowSubmitConfirm(false)}
        isSubmitting={isSubmitting}
      />
    );
  }

  const { q, passageText } = currentEntry;
  const sectionTimeLeft = timeRemaining[currentSectionIdx] ?? 0;
  const isLowTime = sectionTimeLeft < 300; // < 5 min
  const totalAnswered = Object.keys(answers).length;
  const totalQs = sections.reduce((sum, s) => sum + s.total_questions, 0);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ── Top bar ── */}
      <div className="sticky top-0 z-20 bg-card/95 backdrop-blur border-b border-border/50 px-4 py-2 flex items-center gap-3">
        <button
          className="text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => setShowNav(!showNav)}
        >
          {showNav ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-sm text-muted-foreground truncate">{currentSection.section_name}</div>
          <div className="text-sm text-foreground font-medium">
            Q{q.question_number} of {currentSection.total_questions}
          </div>
        </div>
        <div className={`flex items-center gap-1.5 font-mono text-sm font-semibold ${
          isLowTime ? "text-red-400 animate-pulse" : sectionTimeLeft < 600 ? "text-amber-400" : isTestDayMode ? "text-orange-400" : "text-violet-400"
        }`}>
          <Clock className="w-4 h-4" />
          {formatTime(sectionTimeLeft)}
          {isTestDayMode && <span className="text-[10px] ml-1 bg-red-500/20 text-red-400 px-1 rounded">TEST DAY</span>}
        </div>
        {!isTestDayMode && (
          <Button
            size="sm"
            variant="outline"
            className="text-xs px-2 sm:px-3"
            onClick={isPaused ? handleResume : handlePause}
          >
            {isPaused ? <><Play className="w-3 h-3 sm:mr-1" /><span className="hidden sm:inline">Resume</span></> : <><Pause className="w-3 h-3 sm:mr-1" /><span className="hidden sm:inline">Pause</span></>}
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          className="text-xs px-2 sm:px-3"
          onClick={() => {
            if (currentSectionIdx < sections.length - 1) {
              setShowBreak(true);
            } else {
              setShowSubmitConfirm(true);
            }
          }}
        >
          <span className="hidden sm:inline">End Section</span>
          <span className="sm:hidden">End</span>
        </Button>
      </div>

      {/* ── Overall progress bar (color-shifts in Test Day Mode) ── */}
      <div className="h-1.5 bg-muted">
        <div
          className={`h-full transition-all duration-500 ${
            isTestDayMode
              ? totalAnswered / totalQs > 0.75
                ? "bg-red-500"
                : totalAnswered / totalQs > 0.5
                ? "bg-amber-500"
                : "bg-green-500"
              : "bg-violet-500"
          }`}
          style={{ width: `${(totalAnswered / totalQs) * 100}%` }}
        />
      </div>

      {/* ── Side nav drawer ── */}
      {showNav && (
        <div className="fixed inset-0 z-30 flex">
          <div className="w-72 bg-card border-r border-border/50 overflow-y-auto p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-base text-foreground">Question Navigator</h3>
              <button onClick={() => setShowNav(false)}>
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            {sections.map((sec, sIdx) => {
              const flat = flattenSection(sec);
              return (
                <div key={sIdx}>
                  <div className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                    {sec.section_code}
                  </div>
                  <div className="grid grid-cols-6 sm:grid-cols-8 gap-1">
                    {flat.map((entry, qIdx) => {
                      const qId = entry.q.question_id;
                      const isAnswered = !!answers[qId];
                      const isFlagged = flagged.has(qId);
                      const isCurrent = sIdx === currentSectionIdx && qIdx === currentQIdx;
                      return (
                        <button
                          key={qId}
                          className={`w-7 h-7 rounded text-[10px] font-medium transition-colors ${
                            isCurrent
                              ? "bg-violet-500 text-white"
                              : isFlagged
                              ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                              : isAnswered
                              ? "bg-emerald-500/20 text-emerald-400"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                          onClick={() => {
                            if (sIdx === currentSectionIdx) {
                              setCurrentQIdx(qIdx);
                              setShowNav(false);
                            }
                          }}
                          disabled={sIdx !== currentSectionIdx}
                        >
                          {entry.q.question_number}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <div className="mt-auto pt-4 border-t border-border/50 flex gap-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-emerald-500/20 inline-block" /> Answered</span>
              <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-orange-500/20 inline-block" /> Flagged</span>
            </div>
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setShowNav(false)} />
        </div>
      )}

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-7xl mx-auto w-full">
        {/* Passage panel */}
        {passageText && (
          <div className="lg:w-1/2 border-b lg:border-b-0 lg:border-r border-border/50 overflow-y-auto max-h-[40vh] lg:max-h-none">
            <div className="p-4 lg:p-6">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-violet-400" />
                <span className="text-xs font-medium text-violet-400 uppercase tracking-wide">Passage</span>
              </div>
              <div className="text-base text-foreground leading-relaxed whitespace-pre-wrap">
                {passageText}
              </div>
            </div>
          </div>
        )}

        {/* Question panel */}
        <div className={`${passageText ? "lg:w-1/2" : "w-full"} flex flex-col`}>
          <div className="flex-1 p-4 lg:p-6 overflow-y-auto">
            {/* Question header */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-muted-foreground">Q{q.question_number}</span>
                {q.topic && (
                  <Badge variant="outline" className="text-[10px] py-0 text-muted-foreground">
                    {q.topic}
                  </Badge>
                )}
              </div>
              <button
                className={`flex items-center gap-1 text-xs transition-colors ${
                  flagged.has(q.question_id) ? "text-orange-400" : "text-muted-foreground hover:text-orange-400"
                }`}
                onClick={() => handleFlag(q.question_id)}
              >
                <Flag className="w-3.5 h-3.5" />
                {flagged.has(q.question_id) ? "Flagged" : "Flag"}
              </button>
            </div>

            {/* Question text */}
            <p className="text-base text-foreground leading-relaxed mb-6">{q.question}</p>

            {/* Choices */}
            <div className="space-y-2">
              {(["A", "B", "C", "D"] as const).map(letter => {
                const choiceText = q.choices?.[letter];
                if (!choiceText) return null;
                const isSelected = answers[q.question_id] === letter;
                return (
                  <button
                    key={letter}
                    className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-all ${
                      isSelected
                        ? "border-violet-500 bg-violet-500/10 text-foreground"
                        : "border-border/50 bg-card/30 text-foreground hover:border-violet-500/50 hover:bg-violet-500/5"
                    }`}
                    onClick={() => handleAnswer(q.question_id, letter)}
                  >
                    <span className={`font-semibold mr-2 ${isSelected ? "text-violet-400" : "text-muted-foreground"}`}>
                      {letter}.
                    </span>
                    {choiceText}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navigation footer */}
          <div className="border-t border-border/50 px-4 py-3 flex items-center justify-between bg-card/30">
            <Button
              variant="outline"
              size="sm"
              disabled={currentQIdx === 0}
              onClick={() => setCurrentQIdx(prev => prev - 1)}
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {answers[q.question_id] && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>{currentQIdx + 1} / {flatQuestions.length}</span>
            </div>
            {currentQIdx < flatQuestions.length - 1 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentQIdx(prev => prev + 1)}
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                size="sm"
                className="bg-violet-600 hover:bg-violet-700 text-white"
                onClick={handleSectionComplete}
              >
                {currentSectionIdx < sections.length - 1 ? "End Section" : "Submit Exam"}
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

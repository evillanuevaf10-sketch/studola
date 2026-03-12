import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  ClipboardList,
  Clock,
  PlayCircle,
  RotateCcw,
  CheckCircle2,
  BarChart3,
  Lock,
  ChevronRight,
  Trophy,
  BookOpen,
  GitCompare,
  FileText,
  AlertTriangle,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

const SECTION_COLORS: Record<string, string> = {
  CP: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  CARS: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  BB: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  PS: "bg-amber-500/20 text-amber-400 border-amber-500/30",
};

const SECTION_FULL: Record<string, string> = {
  CP: "Chem/Phys",
  CARS: "CARS",
  BB: "Bio/Biochem",
  PS: "Psych/Soc",
};

const CLASS_TRACK_GOALS = ["premed_classes", "med_student_classes"];

function DeckPracticeView() {
  const [, navigate] = useLocation();
  const { data: decks, isLoading } = trpc.customDecks.list.useQuery();
  usePageTitle("Practice Exams");

  if (isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-muted-foreground">Loading your exams...</div>
        </div>
      </AppLayout>
    );
  }

  const deckList = (decks ?? []) as any[];

  return (
    <AppLayout>
      <div className="min-h-screen bg-background">
        <div className="border-b border-border/50 bg-card/30 backdrop-blur-sm sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-violet-400" />
              </div>
              <div>
                <h1 className="text-lg font-display font-semibold tracking-tight text-foreground">Practice Exams</h1>
                <p className="text-sm text-muted-foreground">Quiz yourself on your own study material</p>
              </div>
            </div>
            <button
              onClick={() => navigate("/ai-study-hub")}
              className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl studola-card bg-violet-500 text-white text-sm font-semibold hover:bg-violet-400 transition-colors shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Add Exam Material</span>
            </button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-8">
          {deckList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mb-4">
                <FileText className="w-8 h-8 text-violet-400" />
              </div>
              <h2 className="text-2xl font-display font-700 tracking-tight text-foreground mb-2">No exam material yet</h2>
              <p className="text-base text-muted-foreground mb-6 max-w-sm">
                Upload your notes, slides, or textbook pages in Review Builder and we'll generate a full practice exam for you.
              </p>
              <button
                onClick={() => navigate("/ai-study-hub")}
                className="px-6 py-3 rounded-xl studola-card bg-violet-500 text-white font-semibold hover:bg-violet-400 transition-colors"
              >
                Go to Review Builder
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deckList.map((deck: any) => {
                const cardCount = deck.cardCount ?? deck._count?.cards ?? 0;
                const examDate = deck.examDate ? new Date(deck.examDate) : null;
                const daysLeft = examDate ? Math.ceil((examDate.getTime() - Date.now()) / 86400000) : null;

                return (
                  <Card key={deck.id} className="border-border/50 bg-card/50 hover:bg-card/80 transition-all duration-200 cursor-pointer" onClick={() => navigate(`/my-decks?deckId=${deck.id}&mode=quiz`)}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-base font-semibold text-foreground truncate">{deck.examName || deck.title}</CardTitle>
                          {deck.examName && deck.title !== deck.examName && (
                            <p className="text-sm text-muted-foreground mt-0.5 truncate">{deck.title}</p>
                          )}
                        </div>
                        {daysLeft !== null && daysLeft > 0 && (
                          <Badge className="ml-2 shrink-0 bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">
                            {daysLeft}d left
                          </Badge>
                        )}
                        {daysLeft !== null && daysLeft <= 0 && (
                          <Badge className="ml-2 shrink-0 bg-red-500/20 text-red-400 border-red-500/30 text-xs">Exam day!</Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                        <span className="flex items-center gap-2">
                          <BookOpen className="w-3.5 h-3.5" />
                          {cardCount} cards
                        </span>
                        {examDate && (
                          <span className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5" />
                            {examDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); navigate(`/my-decks?deckId=${deck.id}&mode=quiz`); }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-semibold hover:bg-violet-500/20 transition-colors"
                        >
                          <PlayCircle className="w-3.5 h-3.5" /> Take Quiz
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); navigate(`/my-decks?deckId=${deck.id}&mode=learn`); }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-card border border-border/50 text-muted-foreground text-sm font-semibold hover:bg-card/80 transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" /> Learn
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

export default function PracticeExamsPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();

  const isClassTrack = user?.studyGoal ? CLASS_TRACK_GOALS.includes(user.studyGoal) : false;
  if (isClassTrack) return <DeckPracticeView />;

  const { data: exams, isLoading: examsLoading } = trpc.practiceExams.listExams.useQuery();
  const { data: attempts, isLoading: attemptsLoading } = trpc.practiceExams.getAllAttempts.useQuery(undefined, {
    enabled: !!user,
  });
  const { data: scoreTrend } = trpc.practiceExamEnhanced.getScoreTrend.useQuery(undefined, {
    enabled: !!user,
  });

  const isLoading = examsLoading || attemptsLoading;

  const attemptMap = new Map<string, any>();
  if (attempts) {
    for (const a of attempts) {
      if (!attemptMap.has(a.examId) || a.status === "completed") {
        attemptMap.set(a.examId, a);
      }
    }
  }

  // Track which exams have multiple completed attempts (eligible for comparison)
  const multiAttemptExams = new Set<string>();
  if (attempts) {
    const countMap: Record<string, number> = {};
    for (const a of attempts) {
      if (a.status === "completed") {
        countMap[a.examId] = (countMap[a.examId] ?? 0) + 1;
      }
    }
    for (const [examId, count] of Object.entries(countMap)) {
      if (count >= 2) multiAttemptExams.add(examId);
    }
  }

  const attemptValues = Array.from(attemptMap.values());
  const completedCount = attemptValues.filter(a => a.status === "completed").length;
  const inProgressCount = attemptValues.filter(a => a.status === "in_progress").length;

  const handleStartExam = (examId: string) => {
    navigate(`/practice-exams/${examId}/take`);
  };
  const handleViewResults = (examId: string) => {
    navigate(`/practice-exams/${examId}/results`);
  };
  const handleCompare = (examId: string) => {
    navigate(`/practice-exams/${examId}/compare`);
  };

  usePageTitle("Practice Exams");

  if (isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-muted-foreground">Loading exams...</div>
        </div>
      </AppLayout>
    );
  }

  const trendChartData = scoreTrend?.map((t: any, i: number) => ({
    attempt: `Exam ${i + 1}`,
    composite: t.composite,
    CP: t.CP,
    CARS: t.CARS,
    BB: t.BB,
    PS: t.PS,
  })) ?? [];
  return (
    <AppLayout>
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/30 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-violet-400" />
            </div>
            <div>
              <h1 className="text-lg font-display font-semibold tracking-tight text-foreground">Full-Length Practice Exams</h1>
              <p className="text-sm text-muted-foreground">15 MCAT-style exams · 290–320 questions each</p>
            </div>
          </div>
          {user && (
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span className="font-medium">{completedCount}</span>
                <span className="text-muted-foreground">completed</span>
              </div>
              {inProgressCount > 0 && (
                <div className="flex items-center gap-1.5 text-amber-400">
                  <Clock className="w-4 h-4" />
                  <span className="font-medium">{inProgressCount}</span>
                  <span className="text-muted-foreground">in progress</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Score trend chart */}
        {user && trendChartData.length >= 2 && (
          <div className="studola-card mb-8 rounded-xl bg-card/50 border border-border/50 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                <BarChart3 className="w-4 h-4" /> Score Progression
              </h2>
              <span className="text-sm text-muted-foreground">{trendChartData.length} completed attempts</span>
            </div>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="attempt" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <YAxis domain={[472, 528]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                    labelStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <ReferenceLine y={510} stroke="#f59e0b" strokeDasharray="4 2" label={{ value: "510 target", fill: "#f59e0b", fontSize: 10 }} />
                  <Line type="monotone" dataKey="composite" stroke="#a78bfa" strokeWidth={2.5} dot={{ fill: "#a78bfa", r: 4 }} name="Composite" />
                  <Line type="monotone" dataKey="CP" stroke="#60a5fa" strokeWidth={1.5} dot={false} name="CP" />
                  <Line type="monotone" dataKey="CARS" stroke="#a78bfa" strokeWidth={1.5} dot={false} name="CARS" />
                  <Line type="monotone" dataKey="BB" stroke="#34d399" strokeWidth={1.5} dot={false} name="BB" />
                  <Line type="monotone" dataKey="PS" stroke="#fbbf24" strokeWidth={1.5} dot={false} name="PS" />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 rounded bg-violet-500 inline-block" /> Composite</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 rounded bg-blue-400 inline-block" /> CP</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 rounded bg-purple-400 inline-block" /> CARS</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 rounded bg-emerald-400 inline-block" /> BB</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 rounded bg-amber-400 inline-block" /> PS</span>
            </div>
          </div>
        )}

        {/* First-attempt encouragement banner for new users */}
        {user && completedCount === 0 && inProgressCount === 0 && (
          <div className="mb-8 rounded-xl studola-card border border-violet-500/30 bg-gradient-to-br from-violet-950/40 to-violet-950/30 p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-14 h-14 rounded-xl bg-violet-500/20 flex items-center justify-center flex-shrink-0">
              <FileText className="w-7 h-7 text-violet-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-bold text-foreground mb-1">No attempts yet — start with Exam 1</h2>
              <p className="text-base text-muted-foreground mb-3">
                Each full-length exam is 291 questions across 4 sections, timed to match the real MCAT. You can pause and resume anytime.
              </p>
              <button
                onClick={() => handleStartExam((exams as any[])?.[0]?.examId ?? "exam_1")}
                className="px-5 py-2.5 rounded-xl studola-card bg-violet-500 text-white text-sm font-semibold hover:bg-violet-400 transition-colors"
              >
                Start Practice Exam 1
              </button>
            </div>
          </div>
        )}

        {/* Stats bar */}
        {user && completedCount > 0 && (
          <div className="studola-card mb-8 p-5 rounded-xl bg-card/50 border border-border/50 flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span className="text-base text-muted-foreground">Progress:</span>
              <span className="text-base font-semibold text-foreground">{completedCount} / 15 exams</span>
            </div>
            <div className="flex-1">
              <Progress value={(completedCount / 15) * 100} className="h-2" />
            </div>
            {completedCount >= 15 && (
              <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">Exam Master</Badge>
            )}
          </div>
        )}

        {/* Exam grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(exams ?? []).map((exam: any, idx: number) => {
            const attempt = attemptMap.get(exam.examId);
            const isCompleted = attempt?.status === "completed";
            const isInProgress = attempt?.status === "in_progress";
            const scoreReport = isCompleted && attempt?.scoreReport
              ? JSON.parse(attempt.scoreReport)
              : null;
            const canCompare = multiAttemptExams.has(exam.examId);

            return (
              <Card
                key={exam.examId}
                className={`border-border/50 bg-card/50 hover:bg-card/80 transition-all duration-200 ${
                  isCompleted ? "border-emerald-500/30" : isInProgress ? "border-amber-500/30" : ""
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-muted-foreground">
                          EXAM {String(idx + 1).padStart(2, "0")}
                        </span>
                        {isCompleted && (
                          <Badge className="text-[10px] bg-emerald-500/20 text-emerald-400 border-emerald-500/30 py-0">
                            <CheckCircle2 className="w-2.5 h-2.5 mr-1" />
                            Done
                          </Badge>
                        )}
                        {isInProgress && (
                          <Badge className="text-[10px] bg-amber-500/20 text-amber-400 border-amber-500/30 py-0">
                            <Clock className="w-2.5 h-2.5 mr-1" />
                            In Progress
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-base font-semibold text-foreground leading-tight">
                        {exam.examName}
                      </CardTitle>
                    </div>
                    {scoreReport && (
                      <div className="text-right">
                        <div className="text-2xl font-bold text-violet-400">{scoreReport.totalScaled}</div>
                        <div className="text-[10px] text-muted-foreground">{scoreReport.percentile}th %ile</div>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Section badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {exam.sections.map((s: any) => (
                      <span
                        key={s.sectionCode}
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${SECTION_COLORS[s.sectionCode] ?? "bg-muted text-muted-foreground"}`}
                      >
                        {SECTION_FULL[s.sectionCode] ?? s.sectionCode}
                      </span>
                    ))}
                  </div>

                  {/* Meta */}
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="flex items-center gap-2">
                      <BookOpen className="w-3 h-3" />
                      {exam.totalQuestions} questions
                    </span>
                    <span className="flex items-center gap-2">
                      <Clock className="w-3 h-3" />
                      {Math.round(exam.totalTimeMinutes / 60)}h {exam.totalTimeMinutes % 60}m
                    </span>
                  </div>

                  {/* Section scores if completed */}
                  {scoreReport && (
                    <div className="grid grid-cols-2 gap-1">
                      {scoreReport.sections.map((s: any) => (
                        <div key={s.sectionCode} className="flex items-center justify-between text-xs bg-muted/30 rounded px-2 py-1">
                          <span className="text-muted-foreground">{s.sectionCode}</span>
                          <span className="font-semibold text-foreground">{s.scaledScore}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Action button */}
                  {!user ? (
                    <Button size="sm" variant="outline" className="w-full" disabled>
                      <Lock className="w-3 h-3 mr-1.5" />
                      Sign in to take exam
                    </Button>
                  ) : isCompleted ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs"
                          onClick={() => handleViewResults(exam.examId)}
                        >
                          <BarChart3 className="w-3 h-3 mr-1.5" />
                          Score Report
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 text-xs"
                          onClick={() => handleStartExam(exam.examId)}
                        >
                          <RotateCcw className="w-3 h-3 mr-1.5" />
                          Retake
                        </Button>
                      </div>
                      {canCompare && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full text-xs text-indigo-400 border-indigo-500/30 hover:bg-indigo-500/10"
                          onClick={() => handleCompare(exam.examId)}
                        >
                          <GitCompare className="w-3 h-3 mr-1.5" />
                          Compare Attempts
                        </Button>
                      )}
                    </div>
                  ) : isInProgress ? (
                    <Button
                      size="sm"
                      className="w-full bg-amber-500 hover:bg-amber-600 text-white text-xs"
                      onClick={() => handleStartExam(exam.examId)}
                    >
                      <PlayCircle className="w-3 h-3 mr-1.5" />
                      Resume Exam
                      <ChevronRight className="w-3 h-3 ml-auto" />
                    </Button>
                  ) : (
                    <div className="space-y-1.5">
                      <Button
                        size="sm"
                        className="w-full bg-violet-600 hover:bg-violet-700 text-white text-xs"
                        onClick={() => handleStartExam(exam.examId)}
                      >
                        <PlayCircle className="w-3 h-3 mr-1.5" />
                        Start Exam
                        <ChevronRight className="w-3 h-3 ml-auto" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full text-xs border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50"
                        onClick={() => navigate(`/test-day/${exam.examId}`)}
                      >
                        <AlertTriangle className="w-3 h-3 inline mr-1" /> Test Day Mode
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
    </AppLayout>
  );
}

import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
} from "lucide-react";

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

export default function PracticeExamsPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();

  const { data: exams, isLoading: examsLoading } = trpc.practiceExams.listExams.useQuery();
  const { data: attempts, isLoading: attemptsLoading } = trpc.practiceExams.getAllAttempts.useQuery(undefined, {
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

  const attemptValues = Array.from(attemptMap.values());
  const completedCount = attemptValues.filter(a => a.status === "completed").length;
  const inProgressCount = attemptValues.filter(a => a.status === "in_progress").length;

  const handleStartExam = (examId: string) => {
    navigate(`/practice-exams/${examId}/take`);
  };

  const handleViewResults = (examId: string) => {
    navigate(`/practice-exams/${examId}/results`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground">Loading exams...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border/50 bg-card/30 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-teal-400" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">Full-Length Practice Exams</h1>
              <p className="text-xs text-muted-foreground">15 MCAT-style exams · 250 questions each</p>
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
        {/* Stats bar */}
        {user && completedCount > 0 && (
          <div className="mb-8 p-4 rounded-xl bg-card/50 border border-border/50 flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span className="text-sm text-muted-foreground">Progress:</span>
              <span className="text-sm font-semibold text-foreground">{completedCount} / 15 exams</span>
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
                      <CardTitle className="text-sm font-semibold text-foreground leading-tight">
                        {exam.examName}
                      </CardTitle>
                    </div>
                    {scoreReport && (
                      <div className="text-right">
                        <div className="text-2xl font-bold text-teal-400">{scoreReport.totalScaled}</div>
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
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3 h-3" />
                      {exam.totalQuestions} questions
                    </span>
                    <span className="flex items-center gap-1">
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
                    <Button
                      size="sm"
                      className="w-full bg-teal-600 hover:bg-teal-700 text-white text-xs"
                      onClick={() => handleStartExam(exam.examId)}
                    >
                      <PlayCircle className="w-3 h-3 mr-1.5" />
                      Start Exam
                      <ChevronRight className="w-3 h-3 ml-auto" />
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

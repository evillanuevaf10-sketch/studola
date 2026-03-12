import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  BarChart2,
  BookOpen,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Trophy,
  Target,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";

// ── Section color map ──────────────────────────────────────────────────────────
const SECTION_COLORS: Record<string, string> = {
  CP: "text-blue-400",
  CARS: "text-purple-400",
  BB: "text-emerald-400",
  PS: "text-amber-400",
};
const SECTION_BG: Record<string, string> = {
  CP: "bg-blue-500/10 border-blue-500/20",
  CARS: "bg-purple-500/10 border-purple-500/20",
  BB: "bg-emerald-500/10 border-emerald-500/20",
  PS: "bg-amber-500/10 border-amber-500/20",
};

function ScoreBand({ score }: { score: number }) {
  const pct = ((score - 472) / (528 - 472)) * 100;
  const color = score >= 515 ? "bg-emerald-500" : score >= 505 ? "bg-violet-500" : score >= 495 ? "bg-amber-500" : "bg-red-500";
  usePageTitle("Exam Results");
  return (
    <div className="relative h-3 bg-muted rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function QuestionReviewItem({ q, idx }: { q: any; idx: number }) {
  const [open, setOpen] = useState(false);
  const isCorrect = q.isCorrect;
  return (
    <div className={`rounded-lg border ${isCorrect ? "border-emerald-500/20 bg-emerald-500/5" : "border-red-500/20 bg-red-500/5"}`}>
      <button
        className="w-full text-left px-4 py-3 flex items-start gap-3"
        onClick={() => setOpen(!open)}
      >
        <span className="mt-0.5 shrink-0">
          {isCorrect
            ? <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            : <XCircle className="w-4 h-4 text-red-400" />}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono text-muted-foreground">Q{q.questionNumber}</span>
            {q.topic && <Badge variant="outline" className="text-[10px] py-0">{q.topic}</Badge>}
          </div>
          <p className="text-base text-foreground line-clamp-2">{q.questionText}</p>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-border/30 pt-3">
          {q.passageText && (
            <div className="text-sm text-muted-foreground bg-muted/30 rounded p-5 max-h-40 overflow-y-auto whitespace-pre-wrap">
              {q.passageText}
            </div>
          )}
          <div className="space-y-1.5">
            {q.choices && Object.entries(q.choices as Record<string, string>).map(([letter, text]) => {
              const isCorrectChoice = letter === q.correctAnswer;
              const isUserChoice = letter === q.userAnswer;
              return (
                <div
                  key={letter}
                  className={`px-3 py-2 rounded text-sm flex items-start gap-2 ${
                    isCorrectChoice
                      ? "bg-emerald-500/15 border border-emerald-500/30"
                      : isUserChoice && !isCorrectChoice
                      ? "bg-red-500/15 border border-red-500/30"
                      : "bg-muted/20"
                  }`}
                >
                  <span className={`font-semibold shrink-0 ${isCorrectChoice ? "text-emerald-400" : isUserChoice ? "text-red-400" : "text-muted-foreground"}`}>
                    {letter}.
                  </span>
                  <span className="text-foreground">{text}</span>
                  {isCorrectChoice && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 ml-auto shrink-0 mt-0.5" />}
                  {isUserChoice && !isCorrectChoice && <XCircle className="w-3.5 h-3.5 text-red-400 ml-auto shrink-0 mt-0.5" />}
                </div>
              );
            })}
          </div>
          {q.explanation && (
            <div className="text-sm text-muted-foreground bg-muted/20 rounded p-5">
              <span className="font-semibold text-foreground">Explanation: </span>
              {q.explanation}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PracticeExamResultsPage() {
  const { examId } = useParams<{ examId: string }>();
  const [, navigate] = useLocation();
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<"all" | "wrong" | "flagged">("wrong");

  const { data: attempt, isLoading } = trpc.practiceExams.getAttempt.useQuery(
    { examId: examId ?? "" },
    { enabled: !!examId }
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground">Loading results...</div>
      </div>
    );
  }

  if (!attempt?.scoreReport) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
          <p className="text-muted-foreground">No results found for this exam.</p>
          <Button variant="outline" onClick={() => navigate("/practice-exams")}>
            Back to Practice Exams
          </Button>
        </div>
      </div>
    );
  }

  const report = JSON.parse(attempt.scoreReport);
  const { totalScaled, percentile, sections, topicBreakdown } = report;

  const allQuestions = sections.flatMap((s: any) => s.questions);
  const wrongQuestions = allQuestions.filter((q: any) => !q.isCorrect);
  const displayedTopics = showAllTopics ? topicBreakdown : topicBreakdown.slice(0, 8);

  const currentSectionData = activeSection
    ? sections.find((s: any) => s.sectionCode === activeSection)
    : null;

  const reviewQuestions = currentSectionData
    ? (reviewFilter === "wrong" ? currentSectionData.questions.filter((q: any) => !q.isCorrect) : currentSectionData.questions)
    : (reviewFilter === "wrong" ? wrongQuestions : allQuestions);

  return (
    <AppLayout>
    <div className="min-h-screen bg-background">
      {/* ── Header ── */}
      <div className="sticky top-0 z-10 bg-card/95 backdrop-blur border-b border-border/50 px-4 py-3 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate("/practice-exams")}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          Practice Exams
        </Button>
        <div className="flex-1" />
        <Button
          size="sm"
          className="bg-violet-600 hover:bg-violet-700 text-white"
          onClick={() => navigate(`/practice-exams/${examId}/take`)}
        >
          Retake Exam
        </Button>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {/* ── Composite score hero ── */}
        <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-6 text-center space-y-4">
          <div className="flex items-center justify-center gap-2 text-muted-foreground text-base">
            <Trophy className="w-4 h-4 text-amber-400" />
            Exam Complete
          </div>
          <div>
            <div className="text-7xl font-bold text-foreground tabular-nums">{totalScaled}</div>
            <div className="text-muted-foreground text-base mt-1">Composite Score (472–528)</div>
          </div>
          <ScoreBand score={totalScaled} />
          <div className="flex items-center justify-center gap-2">
            <Badge variant="outline" className="text-violet-400 border-violet-500/30">
              Top {100 - percentile}% of test-takers
            </Badge>
            {attempt.xpAwarded > 0 && (
              <Badge variant="outline" className="text-amber-400 border-amber-500/30">
                +{attempt.xpAwarded} XP
              </Badge>
            )}
          </div>
        </div>

        {/* ── Section scores ── */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4 flex items-center gap-2">
            <BarChart2 className="w-4 h-4" /> Section Breakdown
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {sections.map((s: any) => (
              <button
                key={s.sectionCode}
                className={`rounded-xl studola-card border p-6 text-left transition-all hover:scale-[1.02] ${
                  activeSection === s.sectionCode
                    ? SECTION_BG[s.sectionCode] ?? "bg-violet-500/10 border-violet-500/20"
                    : "bg-card/30 border-border/50 hover:border-border"
                }`}
                onClick={() => setActiveSection(prev => prev === s.sectionCode ? null : s.sectionCode)}
              >
                <div className={`text-xs font-semibold uppercase tracking-wide mb-1 ${SECTION_COLORS[s.sectionCode] ?? "text-violet-400"}`}>
                  {s.sectionCode}
                </div>
                <div className="text-3xl font-display font-800 tracking-tight text-foreground tabular-nums">{s.scaledScore}</div>
                <div className="text-sm text-muted-foreground mt-1">{s.rawCorrect}/{s.rawTotal} correct</div>
                <Progress value={s.pctCorrect} className="h-1 mt-2" />
              </button>
            ))}
          </div>
        </div>

        {/* ── Section radar chart ── */}
        <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-6">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4 flex items-center gap-2">
            <Target className="w-4 h-4" /> Section Performance vs. National Average
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={sections.map((s: any) => ({
                section: s.sectionCode,
                score: s.scaledScore,
                average: 125,
                fullMark: 132,
              }))}>
                <PolarGrid stroke="hsl(var(--border))" />
                <PolarAngleAxis dataKey="section" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                <Radar name="Your Score" dataKey="score" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.3} />
                <Radar name="National Avg" dataKey="average" stroke="#6366f1" fill="#6366f1" fillOpacity={0.15} strokeDasharray="4 2" />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-6 mt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="w-3 h-1 rounded bg-violet-500 inline-block" /> Your Score</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-1 rounded bg-indigo-500 inline-block" /> National Avg (125)</span>
          </div>
        </div>

        {/* ── Topic breakdown ── */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4 flex items-center gap-2">
            <Target className="w-4 h-4" /> Topic Accuracy
          </h2>
          <div className="space-y-2">
            {displayedTopics.map((t: any) => (
              <div key={t.topic} className="flex items-center gap-3">
                <div className="w-40 lg:w-56 text-sm text-foreground truncate shrink-0">{t.topic}</div>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      t.accuracy >= 70 ? "bg-emerald-500" : t.accuracy >= 50 ? "bg-amber-500" : "bg-red-500"
                    }`}
                    style={{ width: `${t.accuracy}%` }}
                  />
                </div>
                <div className="text-xs font-mono text-muted-foreground w-10 text-right shrink-0">{t.accuracy}%</div>
                <Badge variant="outline" className={`text-[10px] py-0 shrink-0 ${SECTION_COLORS[t.section] ?? ""}`}>
                  {t.section}
                </Badge>
              </div>
            ))}
          </div>
          {topicBreakdown.length > 8 && (
            <button
              className="text-xs text-violet-400 hover:text-violet-300 mt-3 flex items-center gap-2"
              onClick={() => setShowAllTopics(!showAllTopics)}
            >
              {showAllTopics ? <><ChevronUp className="w-3 h-3" /> Show less</> : <><ChevronDown className="w-3 h-3" /> Show all {topicBreakdown.length} topics</>}
            </button>
          )}
        </div>

        {/* ── Question review ── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Question Review
              {activeSection && <span className="text-violet-400">— {activeSection}</span>}
            </h2>
            <div className="flex gap-1">
              {(["wrong", "all"] as const).map(f => (
                <button
                  key={f}
                  className={`text-xs px-2 py-1 rounded transition-colors ${
                    reviewFilter === f
                      ? "bg-violet-500/20 text-violet-400"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setReviewFilter(f)}
                >
                  {f === "wrong" ? `Wrong (${wrongQuestions.length})` : `All (${allQuestions.length})`}
                </button>
              ))}
            </div>
          </div>
          {reviewQuestions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-base">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
              {reviewFilter === "wrong" ? "No wrong answers in this section!" : "No questions to show."}
            </div>
          ) : (
            <div className="space-y-2">
              {reviewQuestions.map((q: any, i: number) => (
                <QuestionReviewItem key={q.questionId} q={q} idx={i} />
              ))}
            </div>
          )}
        </div>

        {/* ── Weak areas CTA ── */}
        {wrongQuestions.length > 0 && (
          <div className="rounded-xl studola-card border border-amber-500/20 bg-amber-500/5 p-5 flex items-start gap-4">
            <TrendingUp className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-base font-medium text-foreground">
                You missed {wrongQuestions.length} question{wrongQuestions.length !== 1 ? "s" : ""}.
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Your weakest topics: {topicBreakdown.slice(0, 3).map((t: any) => t.topic).join(", ")}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10 shrink-0"
              onClick={() => navigate("/dashboard?drill=1")}
            >
              Drill Weak Areas
            </Button>
          </div>
        )}
      </div>
    </div>
    </AppLayout>
  );
}

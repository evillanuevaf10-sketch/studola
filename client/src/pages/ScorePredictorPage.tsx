import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { TrendingUp, Target, BookOpen, AlertCircle, ChevronRight, Loader2, CalendarCheck, CheckCircle2, Clock, PartyPopper, Star, AlertTriangle, ThumbsUp } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useAuth } from "@/_core/hooks/useAuth";

const SECTION_META: Record<string, { label: string; color: string; description: string }> = {
  cp: { label: "Chem/Phys", color: "#0ea5e9", description: "General Chemistry, Organic Chemistry, Physics" },
  cars: { label: "CARS", color: "#8b5cf6", description: "Critical Analysis & Reasoning Skills" },
  bb: { label: "Bio/Biochem", color: "#10b981", description: "Biology, Biochemistry" },
  ps: { label: "Psych/Soc", color: "#f59e0b", description: "Psychology, Sociology, Biology" },
};

function estimateReadinessDate(
  history: Array<{ snapshotDate: string; composite: number | null }>,
  currentScore: number,
  targetScore: number
): { date: string | null; daysNeeded: number | null; onTrack: boolean } {
  const points = history
    .filter((h) => h.composite != null)
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate))
    .map((h) => ({ t: new Date(h.snapshotDate).getTime(), score: h.composite as number }));
  if (points.length < 2) return { date: null, daysNeeded: null, onTrack: false };
  const n = points.length;
  const sumX = points.reduce((s, p) => s + p.t, 0);
  const sumY = points.reduce((s, p) => s + p.score, 0);
  const sumXY = points.reduce((s, p) => s + p.t * p.score, 0);
  const sumX2 = points.reduce((s, p) => s + p.t * p.t, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const slopePerDay = slope * 86400000;
  if (slopePerDay <= 0) return { date: null, daysNeeded: null, onTrack: false };
  const pointsNeeded = targetScore - currentScore;
  if (pointsNeeded <= 0) return { date: new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }), daysNeeded: 0, onTrack: true };
  const daysNeeded = Math.ceil(pointsNeeded / slopePerDay);
  return {
    date: new Date(Date.now() + daysNeeded * 86400000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    daysNeeded,
    onTrack: daysNeeded <= 120,
  };
}

export default function ScorePredictorPage() {
  usePageTitle("Score Predictor");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const studyGoalSP = (user as any)?.studyGoal as string | undefined;
  const isStep2SP = studyGoalSP === "step2_prep" || studyGoalSP === "med_student_classes";
  const examSlugSP = isStep2SP ? "usmle-step-2-ck" : "mcat";
  const examLabelSP = isStep2SP ? "Step 2 CK" : "MCAT";
  const [drillSection, setDrillSection] = useState<string | null>(null);
  const [drillAnswers, setDrillAnswers] = useState<Record<number, number>>({});
  const [drillSubmitted, setDrillSubmitted] = useState(false);
  const [drillResult, setDrillResult] = useState<{ score: number; sectionScore: number } | null>(null);

  const { data: prediction, isLoading: loadingPred } = trpc.scorePrediction.get.useQuery();
  const { data: history, isLoading: loadingHistory } = trpc.scorePrediction.history.useQuery();
  const { data: calibrationData } = trpc.scorePrediction.confidenceCalibration.useQuery();
  const { data: drillQuestions, isLoading: loadingDrill } = trpc.scorePrediction.sectionDrill.useQuery(
    { section: drillSection as "bb" | "cp" | "ps" | "cars" },
    { enabled: !!drillSection }
  );
  const submitDrill = trpc.scorePrediction.submitSectionDrill.useMutation({
    onSuccess: (data) => {
      const toIdx = (opt: string) => ["A","B","C","D"].indexOf(opt);
      const correct = Object.values(drillAnswers).filter((a, i) => a === toIdx(drillQuestions?.[i]?.correctOption ?? "A")).length;
      setDrillResult({ score: Math.round((correct / (drillQuestions?.length ?? 1)) * 100), sectionScore: data.sectionScore });
      setDrillSubmitted(true);
    },
  });

  // Build chart data from history (group by date, take last composite per day)
  const chartData = (() => {
    if (!history || history.length === 0) return [];
    const byDate: Record<string, number> = {};
    for (const row of history) {
      if (row.composite != null) byDate[row.snapshotDate] = row.composite;
    }
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, score]) => ({ date: date.slice(5), score })); // MM-DD format
  })();

  const handleDrillSubmit = () => {
    if (!drillSection || !drillQuestions) return;
    const correctOptionToIndex = (opt: string) => ["A","B","C","D"].indexOf(opt);
    const correct = drillQuestions.filter((q, i) => drillAnswers[i] === correctOptionToIndex(q.correctOption)).length;
    const accuracy = Math.round((correct / drillQuestions.length) * 100);
    submitDrill.mutate({ section: drillSection as "bb" | "cp" | "ps" | "cars", score: accuracy });
  };

  // Drill modal
  if (drillSection && drillQuestions) {
    if (drillSubmitted && drillResult) {
      return (
        <AppLayout>
          <div className="max-w-2xl mx-auto px-4 py-10 text-center">
            <Target className="w-16 h-16 text-violet-500 mx-auto mb-4" />
            <h2 className="text-2xl font-display font-bold tracking-tight mb-2">Section Drill Complete</h2>
            <p className="text-gray-500 mb-6">You scored <strong>{drillResult.score}%</strong> accuracy → projected section score <strong>{drillResult.sectionScore}</strong></p>
            <Button onClick={() => { setDrillSection(null); setDrillAnswers({}); setDrillSubmitted(false); setDrillResult(null); }}>
              Back to Score Predictor
            </Button>
          </div>
        </AppLayout>
      );
    }
    const correctOptionToIndex = (opt: string) => ["A","B","C","D"].indexOf(opt);
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className="flex items-center gap-3 mb-6">
            <Button variant="ghost" size="sm" onClick={() => { setDrillSection(null); setDrillAnswers({}); }}>← Back</Button>
            <h2 className="text-xl font-display font-700 tracking-tight">{SECTION_META[drillSection]?.label} Section Drill</h2>
          </div>
          {loadingDrill ? (
            <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-violet-500" /></div>
          ) : (
            <div className="space-y-6">
              {drillQuestions.map((q, qi) => (
                <Card key={qi}>
                  <CardContent className="pt-5">
                    <p className="font-medium mb-3 text-base">{qi + 1}. {q.question}</p>
                    <div className="space-y-2">
                      {([q.optionA, q.optionB, q.optionC, q.optionD] as string[]).map((opt: string, oi: number) => (
                        <button
                          key={oi}
                          onClick={() => setDrillAnswers(prev => ({ ...prev, [qi]: oi }))}
                          className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${drillAnswers[qi] === oi ? "border-violet-500 bg-violet-50 dark:bg-violet-900/20 text-violet-800 dark:text-violet-300" : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:border-gray-700"}`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
              <Button
                className="w-full"
                disabled={Object.keys(drillAnswers).length < drillQuestions.length || submitDrill.isPending}
                onClick={handleDrillSubmit}
              >
                {submitDrill.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Submit Drill ({Object.keys(drillAnswers).length}/{drillQuestions.length} answered)
              </Button>
            </div>
          )}
        </div>
      </AppLayout>
    );
    void correctOptionToIndex; // used in handleDrillSubmit
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-violet-500" />
            Score Predictor
          </h1>
          <p className="text-gray-500 text-base mt-1">Predicted {examLabelSP} composite based on your quiz accuracy, SRS retention, and daily challenge performance.</p>
        </div>

        {loadingPred ? (
          <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-violet-500" /></div>
        ) : !prediction || !prediction.hasEnoughData ? (
          <Card>
            <CardContent className="py-12 text-center">
              <AlertCircle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
              <h3 className="font-display font-semibold text-lg mb-1">Not enough data yet</h3>
              <p className="text-gray-500 text-base mb-4">Complete at least 20 quiz questions across different topics to unlock your score prediction.</p>
              <Button onClick={() => navigate(`/exam/${examSlugSP}`)}>
                <BookOpen className="w-4 h-4 mr-2" /> Start Studying
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Composite score banner */}
            <Card className="bg-gradient-to-r from-violet-500 to-violet-400 text-white border-0">
              <CardContent className="py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-violet-100 text-sm font-medium uppercase tracking-wide">Predicted Composite</p>
                  <div className="flex items-end gap-2 mt-1">
                    <span className="text-5xl font-bold">{prediction.composite}</span>
                    <span className="text-violet-200 text-lg mb-1">({prediction.bandLow}–{prediction.bandHigh})</span>
                  </div>
                  <p className="text-violet-100 text-sm mt-1">Based on {prediction.totalQuestions} quiz answers</p>
                </div>
                <div className="flex gap-3 text-center">
                  {prediction.srsModifier !== 0 && (
                    <div className="bg-white/20 rounded-lg px-3 py-2">
                      <p className="text-sm text-violet-100">SRS Boost</p>
                      <p className="font-bold">{prediction.srsModifier > 0 ? "+" : ""}{prediction.srsModifier}</p>
                    </div>
                  )}
                  {prediction.dcModifier !== 0 && (
                    <div className="bg-white/20 rounded-lg px-3 py-2">
                      <p className="text-sm text-violet-100">Daily Challenge</p>
                      <p className="font-bold">{prediction.dcModifier > 0 ? "+" : ""}{prediction.dcModifier}</p>
                    </div>
                  )}
                  {prediction.daysModifier !== 0 && (
                    <div className="bg-white/20 rounded-lg px-3 py-2">
                      <p className="text-sm text-violet-100">Exam Timing</p>
                      <p className="font-bold">{prediction.daysModifier > 0 ? "+" : ""}{prediction.daysModifier}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Section breakdown */}
            <div>
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Target className="w-5 h-5 text-violet-500" /> Section Breakdown
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {prediction.sections.map((s) => {
                  const meta = SECTION_META[s.name] ?? { label: s.label, color: "#6b7280", description: "" };
                  const hasData = s.sectionScore != null;
                  return (
                    <Card key={s.name} className="overflow-hidden">
                      <CardHeader className="pb-2 pt-4 px-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-base">{meta.label}</CardTitle>
                            <p className="text-sm text-gray-400 mt-0.5">{meta.description}</p>
                          </div>
                          {hasData ? (
                            <Badge style={{ backgroundColor: meta.color }} className="text-white text-sm px-2.5 py-0.5">
                              {s.sectionScore}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-gray-400">No data</Badge>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="px-4 pb-4 space-y-3">
                        {hasData ? (
                          <>
                            <div>
                              <div className="flex justify-between text-xs text-gray-500 mb-1">
                                <span>Quiz accuracy</span>
                                <span>{s.accuracy}%</span>
                              </div>
                              <Progress value={s.accuracy ?? 0} className="h-1.5" style={{ "--progress-color": meta.color } as React.CSSProperties} />
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-xs"
                              onClick={() => { setDrillSection(s.name); setDrillAnswers({}); setDrillSubmitted(false); }}
                            >
                              Practice this section <ChevronRight className="w-3 h-3 ml-1" />
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full text-xs"
                            onClick={() => navigate(`/exam/${examSlugSP}`)}
                          >
                            Study topics to unlock <ChevronRight className="w-3 h-3 ml-1" />
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Predicted Readiness Date */}
            {history && history.length >= 2 && prediction && (() => {
              const targetScore = (user as any)?.goalScore ?? 510;
              const readiness = estimateReadinessDate(history, prediction.composite, targetScore);
              return (
                <Card className={readiness.onTrack ? "border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20" : "border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20"}>
                  <CardContent className="py-5 flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${readiness.onTrack ? "bg-emerald-100 dark:bg-emerald-900/30" : "bg-amber-100 dark:bg-amber-900/30"}`}>
                      {readiness.daysNeeded === 0
                        ? <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                        : readiness.onTrack
                        ? <CalendarCheck className="w-6 h-6 text-emerald-500" />
                        : <Clock className="w-6 h-6 text-amber-500" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-bold uppercase tracking-wide mb-0.5 ${readiness.onTrack ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-400"}`}>
                        Predicted Readiness Date
                      </p>
                      {readiness.daysNeeded === 0 ? (
                        <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">You\'ve reached your goal score of {targetScore}! <PartyPopper className="w-5 h-5 inline-block text-emerald-600 dark:text-emerald-400" /></p>
                      ) : readiness.date ? (
                        <>
                          <p className="text-xl font-display font-700 text-foreground">{readiness.date}</p>
                          <p className={`text-sm mt-0.5 ${readiness.onTrack ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                            {readiness.daysNeeded} days at your current pace to reach {targetScore}
                            {readiness.onTrack ? " — you\\'re on track!" : " — consider increasing your daily study time"}                          </p>
                        </>
                      ) : (
                        <p className="text-base text-muted-foreground">Keep studying to unlock your readiness prediction</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })()}

            {/* Confidence Calibration */}
            <div>
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Star className="w-5 h-5 text-yellow-400" /> Confidence Calibration
              </h2>
              {!calibrationData || calibrationData.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-gray-400 text-base">
                    Review flashcards with confidence ratings to see your calibration data here.
                    <p className="text-sm mt-2 opacity-70">Requires at least 5 reviews per topic with confidence ratings in the last 30 days.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {calibrationData.map((topic: { topicId: number; topicName: string; avgConfidence: number; avgAccuracy: number; delta: number; reviewCount: number }) => {
                    const isOverconfident = topic.delta > 0.5;
                    const isUnderconfident = topic.delta < -0.5;
                    const isCalibrated = !isOverconfident && !isUnderconfident;
                    return (
                      <Card key={topic.topicId} className={isOverconfident ? "border-orange-200 dark:border-orange-700" : isUnderconfident ? "border-blue-200 dark:border-blue-700" : "border-emerald-200 dark:border-emerald-700"}>
                        <CardContent className="py-3 px-4 flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            isOverconfident ? "bg-orange-100 dark:bg-orange-900/30" : isUnderconfident ? "bg-blue-100 dark:bg-blue-900/30" : "bg-emerald-100 dark:bg-emerald-900/30"
                          }`}>
                            {isOverconfident ? <AlertTriangle className="w-4 h-4 text-orange-500" /> : isUnderconfident ? <AlertCircle className="w-4 h-4 text-blue-500" /> : <ThumbsUp className="w-4 h-4 text-emerald-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-base font-semibold truncate">{topic.topicName}</p>
                            <div className="flex items-center gap-3 mt-0.5">
                              <span className="text-sm text-muted-foreground">Confidence: <strong>{topic.avgConfidence}/5</strong></span>
                              <span className="text-sm text-muted-foreground">Accuracy: <strong>{topic.avgAccuracy}%</strong></span>
                              <span className="text-sm text-muted-foreground">{topic.reviewCount} reviews</span>
                            </div>
                          </div>
                          <Badge variant="outline" className={`text-xs flex-shrink-0 ${
                            isOverconfident ? "border-orange-300 dark:border-orange-700 text-orange-700 bg-orange-50 dark:bg-orange-900/20" : isUnderconfident ? "border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20" : "border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20"
                          }`}>
                            {isOverconfident ? `Overconfident +${topic.delta}` : isUnderconfident ? `Underconfident ${topic.delta}` : "Calibrated"}
                          </Badge>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Score history chart */}
            <div>
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-violet-500" /> Score Trend (Last 30 Days)
              </h2>
              {!loadingHistory && chartData.length < 2 ? (
                <Card>
                  <CardContent className="py-8 text-center text-gray-400 text-base">
                    Complete more section drills to see your score trend over time.
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="pt-4 pb-2">
                    <ResponsiveContainer width="100%" height={220}>
                      <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis domain={isStep2SP ? [1, 300] : [472, 528]} tick={{ fontSize: 11 }} />
                        <Tooltip
                          formatter={(value: number) => [`${value}`, "Predicted Score"]}
                          contentStyle={{ fontSize: 12 }}
                        />
                        <ReferenceLine y={isStep2SP ? 240 : 510} stroke="#10b981" strokeDasharray="4 4" label={{ value: isStep2SP ? "240" : "510", position: "right", fontSize: 11, fill: "#10b981" }} />
                        <Line
                          type="monotone"
                          dataKey="score"
                          stroke="#7c3aed"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: "#7c3aed" }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              )}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

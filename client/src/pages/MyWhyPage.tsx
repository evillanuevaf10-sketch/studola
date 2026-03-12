import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Heart, Target, AlertTriangle, TrendingUp, CheckCircle2, Edit2, Save, X, Zap, Calendar, ChevronRight } from "lucide-react";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useLocation } from "wouter";

const WHY_PROMPTS = [
  "I want to become a doctor to help people in my community who lack access to care.",
  "I'm doing this for my family who sacrificed so much for my education.",
  "I want to specialize in pediatrics and give children a fighting chance.",
  "I'm pursuing medicine to honor a loved one who inspired me.",
  "I want to be the first doctor in my family and show what's possible.",
];

export default function MyWhyPage() {
  usePageTitle("My Why");
  const [, navigate] = useLocation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const utils = trpc.useUtils();
  const { data: myWhyData, isLoading } = trpc.myWhy.get.useQuery();
  const { data: retake } = trpc.retakePrediction.get.useQuery();

  const setMyWhy = trpc.myWhy.set.useMutation({
    onSuccess: () => {
      utils.myWhy.get.invalidate();
      setEditing(false);
      toast.success("Your 'Why' has been saved!");
    },
    onError: () => toast.error("Failed to save. Please try again."),
  });

  const handleEdit = () => {
    setDraft(myWhyData?.myWhy ?? "");
    setEditing(true);
  };

  const handleSave = () => {
    if (!draft.trim()) {
      toast.error("Please write something.");
      return;
    }
    setMyWhy.mutate({ myWhy: draft.trim() });
  };

  const handlePrompt = (prompt: string) => {
    setDraft(prompt);
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-8 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </AppLayout>
    );
  }

  const hasWhy = !!myWhyData?.myWhy;
  const examDate = myWhyData?.examDate;
  const goalScore = myWhyData?.goalScore ?? 511;
  const daysToExam = examDate
    ? Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <AppLayout>
      <div className="container py-8 max-w-2xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-display font-800 tracking-tight text-foreground flex items-center gap-2 mb-2">
            <Heart className="w-6 h-6 text-pink-400" />
            My Why
          </h1>
          <p className="text-muted-foreground text-base">
            Your personal motivation anchor. Read it when you feel like giving up.
          </p>
        </div>

        {/* Retake Prediction Alert */}
        {retake && retake.hasData && retake.atRisk && (
          <div className="rounded-xl studola-card border border-red-500/30 bg-red-950/20 p-5 mb-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-300 mb-1">Retake Risk Alert</h3>
                <p className="text-base text-red-200/70 mb-3">
                  Your predicted score ({retake.currentComposite}) is {retake.gap} points below your goal ({retake.goalScore}).
                  With {retake.daysToExam} days until your exam, you may need to consider a retake or intensify your prep.
                </p>
                {retake.weakestSection && (
                  <p className="text-base text-red-200/70 mb-3">
                    Weakest section: <span className="font-semibold text-red-300">{retake.weakestSection.name}</span> ({retake.weakestSection.sectionScore}/132)
                  </p>
                )}
                <Button
                  size="sm"
                  className="bg-red-600 hover:bg-red-700 text-white gap-1.5"
                  onClick={() => navigate("/study-plan")}
                >
                  <Target className="w-3.5 h-3.5" />
                  Adjust Study Plan
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Score prediction summary (non-critical) */}
        {retake && retake.hasData && !retake.atRisk && (
          <div className={`rounded-xl studola-card border p-5 mb-6 ${
            retake.needsRetake
              ? "border-amber-500/30 bg-amber-950/20"
              : "border-green-500/30 bg-green-950/20"
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  retake.needsRetake ? "bg-amber-500/20" : "bg-green-500/20"
                }`}>
                  {retake.needsRetake
                    ? <TrendingUp className="w-5 h-5 text-amber-400" />
                    : <CheckCircle2 className="w-5 h-5 text-green-400" />
                  }
                </div>
                <div>
                  <p className="font-semibold text-foreground text-base">
                    {retake.needsRetake ? "Keep pushing — you're close" : "On track for your goal!"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Predicted: {retake.currentComposite} · Goal: {retake.goalScore}
                    {daysToExam !== null && ` · ${daysToExam} days to exam`}
                  </p>
                </div>
              </div>
              <Badge className={`text-xs ${
                retake.needsRetake
                  ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                  : "bg-green-500/20 text-green-400 border-green-500/30"
              }`}>
                {retake.needsRetake ? `${retake.gap} pts gap` : "On track"}
              </Badge>
            </div>
          </div>
        )}

        {/* Exam countdown */}
        {daysToExam !== null && (
          <div className="studola-card rounded-xl border border-border/50 bg-card/50 p-4 mb-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-violet-500/20 border border-violet-500/30 flex flex-col items-center justify-center">
              <span className="text-lg font-black text-violet-400 leading-none">{daysToExam}</span>
              <span className="text-[9px] text-violet-400/70 uppercase tracking-wide">days</span>
            </div>
            <div>
              <p className="font-semibold text-foreground text-base">Until Your Exam</p>
              <p className="text-sm text-muted-foreground">
                {examDate} · Goal: {goalScore}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-1 text-sm text-muted-foreground">
              <Calendar className="w-3.5 h-3.5" />
              {daysToExam > 60 ? "Plenty of time" : daysToExam > 30 ? "Final stretch" : "Crunch time!"}
            </div>
          </div>
        )}

        {/* My Why card */}
        <div className="rounded-xl studola-card border border-pink-500/20 bg-gradient-to-br from-pink-950/20 to-purple-950/20 p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <Heart className="w-4 h-4 text-pink-400" />
              My Motivation
            </h2>
            {hasWhy && !editing && (
              <button
                onClick={handleEdit}
                className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground border border-border/50 px-2.5 py-1 rounded-lg transition-colors"
              >
                <Edit2 className="w-3 h-3" />
                Edit
              </button>
            )}
          </div>

          {editing ? (
            <div className="space-y-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write your personal 'why' here. Be specific and personal — this is for you."
                className="w-full h-32 rounded-xl studola-card border border-pink-500/20 bg-pink-950/20 p-5 text-sm text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none focus:ring-2 focus:ring-pink-500/30 transition-all"
                maxLength={500}
              />
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{draft.length}/500</span>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => setEditing(false)}
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="flex-1 bg-pink-600 hover:bg-pink-700 text-white gap-1.5"
                  onClick={handleSave}
                  disabled={setMyWhy.isPending || !draft.trim()}
                >
                  <Save className="w-3.5 h-3.5" />
                  {setMyWhy.isPending ? "Saving..." : "Save My Why"}
                </Button>
              </div>
            </div>
          ) : hasWhy ? (
            <blockquote className="text-foreground/90 leading-relaxed italic border-l-2 border-pink-500/40 pl-4">
              "{myWhyData?.myWhy}"
            </blockquote>
          ) : (
            <div className="text-center py-4">
              <p className="text-muted-foreground text-base mb-4">
                You haven't set your "Why" yet. Having a clear motivation helps you push through tough study sessions.
              </p>
              <Button
                className="bg-pink-600 hover:bg-pink-700 text-white gap-2"
                onClick={() => setEditing(true)}
              >
                <Heart className="w-4 h-4" />
                Set My Why
              </Button>
            </div>
          )}
        </div>

        {/* Prompt suggestions */}
        {(editing || !hasWhy) && (
          <div className="studola-card rounded-xl border border-border/50 bg-card/30 p-6">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
              Need inspiration? Click a prompt:
            </h3>
            <div className="space-y-2">
              {WHY_PROMPTS.map((prompt, i) => (
                <button
                  key={i}
                  onClick={() => { handlePrompt(prompt); if (!editing) setEditing(true); }}
                  className="w-full text-left text-base text-muted-foreground hover:text-foreground border border-border/30 hover:border-pink-500/30 rounded-lg p-3 transition-all hover:bg-pink-950/10"
                >
                  "{prompt}"
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick links */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            onClick={() => navigate("/study-plan")}
            className="studola-card rounded-xl border border-border/50 bg-card/50 p-6 text-left hover:bg-card/80 transition-all"
          >
            <Target className="w-5 h-5 text-violet-400 mb-2" />
            <p className="text-base font-semibold text-foreground">Study Plan</p>
            <p className="text-sm text-muted-foreground">Review your roadmap</p>
          </button>
          <button
            onClick={() => navigate("/score-predictor")}
            className="studola-card rounded-xl border border-border/50 bg-card/50 p-6 text-left hover:bg-card/80 transition-all"
          >
            <Zap className="w-5 h-5 text-amber-400 mb-2" />
            <p className="text-base font-semibold text-foreground">Score Predictor</p>
            <p className="text-sm text-muted-foreground">Track your progress</p>
          </button>
        </div>
      </div>
    </AppLayout>
  );
}

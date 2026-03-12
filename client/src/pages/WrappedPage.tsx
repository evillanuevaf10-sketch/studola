import { useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Sparkles, BookOpen, Brain, Trophy, Flame, Target,
  TrendingUp, Calendar, Star, Zap, BarChart3, RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

export default function WrappedPage() {
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  const { data: wrapped, refetch, isLoading } = trpc.wrapped.get.useQuery({ month: selectedMonth });
  const generate = trpc.wrapped.generate.useMutation({
    onSuccess: () => { refetch(); toast.success("Your Wrapped is ready!"); },
    onError: (e) => toast.error(e.message),
  });

  // Build last 6 months for selector
  const months: { value: string; label: string }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const val = d.toISOString().slice(0, 7);
    const label = d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    months.push({ value: val, label });
  }

  const statCards = wrapped ? [
    { icon: <Zap className="w-5 h-5" />, label: "XP Earned", value: `+${wrapped.totalXpEarned ?? 0}`, color: "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20" },
    { icon: <BookOpen className="w-5 h-5" />, label: "Flashcards Reviewed", value: wrapped.totalFlashcards ?? 0, color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20" },
    { icon: <Brain className="w-5 h-5" />, label: "Questions Answered", value: wrapped.totalQuestions ?? 0, color: "text-purple-600 bg-purple-50 dark:bg-purple-900/20" },
    { icon: <Flame className="w-5 h-5" />, label: "Best Streak", value: `${wrapped.longestStreak ?? 0} days`, color: "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20" },
    { icon: <Trophy className="w-5 h-5" />, label: "Battles Won", value: wrapped.battlesWon ?? 0, color: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20" },
    { icon: <Star className="w-5 h-5" />, label: "Badges Earned", value: wrapped.badgesEarned ?? 0, color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20" },
    { icon: <Target className="w-5 h-5" />, label: "Total Battles", value: wrapped.totalBattles ?? 0, color: "text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20" },
  ] : [];

  usePageTitle("Monthly Wrapped");
  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 via-pink-500 to-orange-400 flex items-center justify-center shadow-lg">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground">Monthly Wrapped</h1>
            <p className="text-base text-muted-foreground">Your study story, one month at a time</p>
          </div>
        </div>

        {/* Month selector */}
        <div className="flex gap-2 flex-wrap">
          {months.map((m) => (
            <button
              key={m.value}
              onClick={() => setSelectedMonth(m.value)}
              className={cn(
                "px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                selectedMonth === m.value
                  ? "bg-purple-600 text-white border-purple-600"
                  : "border-border text-foreground hover:border-purple-400"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Generate / refresh */}
        {!wrapped && !isLoading && (
          <Card className="border-dashed border-2 border-purple-200">
            <CardContent className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center mx-auto">
                <BarChart3 className="w-8 h-8 text-purple-400" />
              </div>
              <div>
                <p className="font-semibold text-foreground">No Wrapped yet for this month</p>
                <p className="text-base text-muted-foreground mt-1">Generate your monthly study summary to see your stats.</p>
              </div>
              <Button
                className="bg-purple-600 hover:bg-purple-700 text-white"
                onClick={() => generate.mutateAsync({ month: selectedMonth })}
                disabled={generate.isPending}
              >
                {generate.isPending ? "Generating..." : "Generate Wrapped"}
              </Button>
            </CardContent>
          </Card>
        )}

        {isLoading && (
          <div className="text-center py-12 text-muted-foreground">
            <RefreshCw className="w-8 h-8 mx-auto mb-2 animate-spin opacity-40" />
            <p>Loading your Wrapped...</p>
          </div>
        )}

        {wrapped && (
          <>
            {/* Headline stat */}
            <div className="relative overflow-hidden rounded-xl studola-card bg-gradient-to-br from-purple-600 via-pink-600 to-orange-500 p-8 text-white shadow-xl">
              <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize: "30px 30px" }} />
              <div className="relative z-10">
                <p className="text-base font-medium opacity-80 mb-1">
                  {months.find((m) => m.value === selectedMonth)?.label ?? selectedMonth}
                </p>
                <h2 className="text-4xl font-display font-black tracking-tight mb-2">+{wrapped.totalXpEarned ?? 0} XP</h2>
                <p className="text-lg opacity-90">earned this month</p>
                {wrapped.topSubject && (
                  <div className="mt-4 inline-flex items-center gap-2 bg-white/20 rounded-full px-4 py-1.5">
                    <TrendingUp className="w-4 h-4" />
                    <span className="text-sm font-medium">Top subject: {wrapped.topSubject}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Stat grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {statCards.map((s) => (
                <Card key={s.label} className="border">
                  <CardContent className="p-4 text-center space-y-2">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center mx-auto", s.color)}>
                      {s.icon}
                    </div>
                    <p className="text-2xl font-display font-700 tracking-tight text-foreground">{s.value}</p>
                    <p className="text-sm text-muted-foreground leading-tight">{s.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Subject accuracy breakdown */}
            {wrapped.subjectAccuracy && Object.keys(wrapped.subjectAccuracy).length > 0 && (
              <Card className="border">
                <CardContent className="p-5 space-y-3">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <Brain className="w-4 h-4 text-purple-500" />
                    Subject Accuracy
                  </h3>
                  <div className="space-y-2">
                    {Object.entries(wrapped.subjectAccuracy as Record<string, number>)
                      .sort(([, a], [, b]) => b - a)
                      .map(([subject, accuracy]) => (
                        <div key={subject} className="flex items-center gap-3">
                          <span className="text-base text-foreground w-32 truncate">{subject}</span>
                          <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800/50 rounded-full overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                accuracy >= 80 ? "bg-green-500" : accuracy >= 60 ? "bg-yellow-500" : "bg-red-400"
                              )}
                              style={{ width: `${accuracy}%` }}
                            />
                          </div>
                          <span className="text-sm font-medium text-muted-foreground w-10 text-right">{accuracy}%</span>
                        </div>
                      ))
                    }
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Regenerate */}
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => generate.mutateAsync({ month: selectedMonth })}
                disabled={generate.isPending}
                className="text-xs"
              >
                <RefreshCw className={cn("w-3 h-3 mr-1", generate.isPending && "animate-spin")} />
                Regenerate
              </Button>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

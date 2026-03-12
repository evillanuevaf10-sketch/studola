import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Heart, Zap, Brain, Coffee, CheckCircle2, Moon, Lightbulb } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const EMOJI_SCALE = ["😴", "😔", "😐", "🙂", "🤩"];
const ANXIETY_SCALE = ["😌", "🙂", "😐", "😰", "😱"];

interface SliderProps {
  label: string;
  icon: React.ReactNode;
  value: number;
  onChange: (v: number) => void;
  emojis: string[];
  color: string;
}

function EmojiSlider({ label, icon, value, onChange, emojis, color }: SliderProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-base font-medium text-foreground">
        {icon}
        <span>{label}</span>
        <span className="ml-auto text-2xl">{emojis[value - 1]}</span>
      </div>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            onClick={() => onChange(v)}
            className={`flex-1 h-10 rounded-lg border-2 text-lg transition-all ${
              value === v
                ? `${color} border-current scale-110`
                : "border-border/30 bg-muted/20 hover:border-border text-muted-foreground"
            }`}
          >
            {emojis[v - 1]}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function MentalHealthWidget() {
  const [showModal, setShowModal] = useState(false);
  const [energy, setEnergy] = useState(3);
  const [motivation, setMotivation] = useState(3);
  const [anxiety, setAnxiety] = useState(2);

  const utils = trpc.useUtils();
  const { data: todayCheckin } = trpc.wellness.getTodayCheckin.useQuery();
  const { data: recentCheckins } = trpc.wellness.getRecentCheckins.useQuery();

  const logCheckin = trpc.wellness.logCheckin.useMutation({
    onSuccess: () => {
      utils.wellness.getTodayCheckin.invalidate();
      utils.wellness.getRecentCheckins.invalidate();
      setShowModal(false);
      toast.success("Check-in saved! Keep going");
    },
    onError: () => toast.error("Failed to save check-in"),
  });

  const logRestDay = trpc.wellness.logRestDay.useMutation({
    onSuccess: () => {
      utils.wellness.getRestDays.invalidate();
      setShowModal(false);
      toast.success("Rest day logged. Recovery is part of the process");
    },
    onError: () => toast.error("Failed to log rest day"),
  });

  const handleSubmit = () => {
    logCheckin.mutate({ energy, motivation, anxiety });
  };

  const handleRestDay = () => {
    const today = new Date().toISOString().split("T")[0];
    logRestDay.mutate({ date: today });
  };

  // Calculate average mood from recent checkins
  const avgMood = recentCheckins && recentCheckins.length > 0
    ? Math.round(recentCheckins.reduce((sum: number, c: any) => sum + (c.energy + c.motivation) / 2, 0) / recentCheckins.length)
    : null;

  const hasTodayCheckin = !!todayCheckin;

  return (
    <>
      <div
        className={`rounded-2xl border p-6 cursor-pointer transition-all hover:shadow-md ${
          hasTodayCheckin
            ? "border-violet-500/30 bg-violet-950/20"
            : "border-border/50 bg-card/50 hover:border-violet-500/30"
        }`}
        onClick={() => !hasTodayCheckin && setShowModal(true)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center">
              <Heart className="w-4 h-4 text-pink-400" />
            </div>
            <div>
              <p className="text-base font-semibold text-foreground">Mental Health</p>
              <p className="text-sm text-muted-foreground">
                {hasTodayCheckin ? "Today's check-in done ✓" : "How are you feeling today?"}
              </p>
            </div>
          </div>
          {avgMood !== null && (
            <div className="text-2xl">{EMOJI_SCALE[avgMood - 1]}</div>
          )}
          {!hasTodayCheckin && (
            <Button size="sm" variant="outline" className="text-xs border-pink-500/30 text-pink-400 hover:bg-pink-500/10">
              Check In
            </Button>
          )}
        </div>

        {/* 7-day mood trend chart */}
        {recentCheckins && recentCheckins.length > 0 && (() => {
          const chartData = [...recentCheckins].reverse().slice(0, 7).map((c: any) => ({
            day: new Date(c.createdAt).toLocaleDateString(undefined, { weekday: "short" }),
            Energy: c.energy,
            Motivation: c.motivation,
            Anxiety: c.anxiety,
          }));
          return (
            <div className="mt-3" onClick={e => e.stopPropagation()}>
              <ResponsiveContainer width="100%" height={68}>
                <LineChart data={chartData} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                  <XAxis dataKey="day" tick={{ fontSize: 9, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                  <YAxis domain={[1, 5]} ticks={[1, 3, 5]} tick={{ fontSize: 9, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ fontSize: 11, background: "#1e293b", border: "none", borderRadius: 8, color: "#e2e8f0" }}
                    itemStyle={{ color: "#e2e8f0" }}
                    labelStyle={{ color: "#94a3b8", marginBottom: 2 }}
                  />
                  <Line type="monotone" dataKey="Energy" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="Motivation" stroke="#a78bfa" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="Anxiety" stroke="#60a5fa" strokeWidth={1.5} dot={false} strokeDasharray="3 2" />
                </LineChart>
              </ResponsiveContainer>
              <div className="flex gap-3 mt-0.5 justify-center">
                {([["#f59e0b","Energy"],["#a78bfa","Motivation"],["#60a5fa","Anxiety"]] as [string,string][]).map(([color, label]) => (
                  <span key={label} className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <span className="inline-block w-3 h-0.5 rounded" style={{ background: color }} />{label}
                  </span>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-md bg-card border-border/50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <Heart className="w-5 h-5 text-pink-400" />
              Daily Check-In
            </DialogTitle>
          </DialogHeader>

          <p className="text-base text-muted-foreground">
            A quick check-in helps you track your mental state over time. No judgment — just awareness.
          </p>

          <div className="space-y-5">
            <EmojiSlider
              label="Energy Level"
              icon={<Zap className="w-4 h-4 text-amber-400" />}
              value={energy}
              onChange={setEnergy}
              emojis={EMOJI_SCALE}
              color="text-amber-400 bg-amber-500/20 border-amber-400"
            />
            <EmojiSlider
              label="Motivation"
              icon={<Brain className="w-4 h-4 text-purple-400" />}
              value={motivation}
              onChange={setMotivation}
              emojis={EMOJI_SCALE}
              color="text-purple-400 bg-purple-500/20 border-purple-400"
            />
            <EmojiSlider
              label="Anxiety (1=calm, 5=very anxious)"
              icon={<Coffee className="w-4 h-4 text-blue-400" />}
              value={anxiety}
              onChange={setAnxiety}
              emojis={ANXIETY_SCALE}
              color="text-blue-400 bg-blue-500/20 border-blue-400"
            />
          </div>

          {/* Low energy / high anxiety suggestions */}
          {(energy <= 2 || anxiety >= 4) && (
            <div className="rounded-xl studola-card bg-amber-950/30 border border-amber-700/30 p-5 text-base text-amber-200/80">
              <p className="font-semibold text-amber-300 mb-1 flex items-center"><Lightbulb className="w-4 h-4 mr-1.5" />Gentle reminder</p>
              {energy <= 2 && <p>Low energy is normal during intense study periods. Consider a rest day or shorter sessions today.</p>}
              {anxiety >= 4 && <p>High anxiety can hurt retention. Try 5 minutes of box breathing before studying.</p>}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button
              className="w-full bg-pink-600 hover:bg-pink-500 text-white"
              onClick={handleSubmit}
              disabled={logCheckin.isPending}
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              {logCheckin.isPending ? "Saving..." : "Save Check-In"}
            </Button>
            <Button
              variant="outline"
              className="w-full border-slate-600 text-slate-400 hover:bg-slate-800"
              onClick={handleRestDay}
              disabled={logRestDay.isPending}
            >
              <Moon className="w-4 h-4 mr-2" />
              {logRestDay.isPending ? "Logging..." : "Log as Rest Day Instead"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

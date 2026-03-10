import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Palmtree, Calendar, Shuffle } from "lucide-react";

interface BreakModeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBreakStarted?: () => void;
}

export function BreakModeDialog({ open, onOpenChange, onBreakStarted }: BreakModeDialogProps) {
  const [days, setDays] = useState(7);
  const [spreadDays, setSpreadDays] = useState(7);
  const utils = trpc.useUtils();

  const startBreak = trpc.srs.startBreak.useMutation({
    onSuccess: () => {
      toast.success(`Break mode activated! Your cards will be paused for ${days} day${days !== 1 ? "s" : ""}.`);
      utils.srs.dueCount.invalidate();
      utils.srs.breakStatus.invalidate();
      onOpenChange(false);
      onBreakStarted?.();
    },
    onError: (err) => toast.error(`Failed to start break: ${err.message}`),
  });

  const handleStart = () => {
    startBreak.mutate({ days });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palmtree className="w-5 h-5 text-violet-500" />
            Take a Break
          </DialogTitle>
          <DialogDescription>
            Pause your daily review queue while you're away. When you return, your overdue cards will be
            spread out so you're not overwhelmed.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Break duration */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                Break duration
              </label>
              <span className="text-sm font-bold text-violet-600 dark:text-violet-400">
                {days} day{days !== 1 ? "s" : ""}
              </span>
            </div>
            <Slider
              min={1}
              max={30}
              step={1}
              value={[days]}
              onValueChange={([v]) => setDays(v!)}
              className="w-full"
            />
            <div className="flex justify-between text-sm text-muted-foreground mt-1">
              <span>1 day</span>
              <span>30 days</span>
            </div>
          </div>

          {/* Spread days */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium flex items-center gap-1.5">
                <Shuffle className="w-4 h-4 text-muted-foreground" />
                Spread overdue cards over
              </label>
              <span className="text-sm font-bold text-violet-600 dark:text-violet-400">
                {spreadDays} day{spreadDays !== 1 ? "s" : ""}
              </span>
            </div>
            <Slider
              min={1}
              max={14}
              step={1}
              value={[spreadDays]}
              onValueChange={([v]) => setSpreadDays(v!)}
              className="w-full"
            />
            <p className="text-sm text-muted-foreground mt-1">
              When your break ends, overdue cards will be redistributed across this many days so you ease back in gradually.
            </p>
          </div>

          {/* Info box */}
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg p-3 text-base text-amber-800 dark:text-amber-300">
            <p className="font-semibold mb-1">What happens during your break?</p>
            <ul className="space-y-0.5 text-amber-700 dark:text-amber-400 text-sm list-disc list-inside">
              <li>Your review queue is hidden — no due card counts shown</li>
              <li>No review notifications will be sent</li>
              <li>Break ends automatically on the return date</li>
              <li>Overdue cards are redistributed when you return</li>
            </ul>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="btn-gradient"
            onClick={handleStart}
            disabled={startBreak.isPending}
          >
            <Palmtree className="w-4 h-4 mr-2" />
            {startBreak.isPending ? "Starting…" : `Start ${days}-Day Break`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

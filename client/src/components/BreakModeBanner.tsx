import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Palmtree, X } from "lucide-react";

interface BreakModeBannerProps {
  endDate: number | null;
  daysRemaining: number | null;
  onEndBreak?: () => void;
  spreadDays?: number;
}

export function BreakModeBanner({ endDate, daysRemaining, onEndBreak, spreadDays = 7 }: BreakModeBannerProps) {
  const [showConfirm, setShowConfirm] = useState(false);
  const utils = trpc.useUtils();

  const endBreak = trpc.srs.endBreak.useMutation({
    onSuccess: (data) => {
      toast.success(
        data.redistributed > 0
          ? `Welcome back! ${data.redistributed} overdue cards have been spread across ${spreadDays} days.`
          : "Welcome back! Your break has ended."
      );
      utils.srs.dueCount.invalidate();
      utils.srs.breakStatus.invalidate();
      onEndBreak?.();
    },
    onError: (err) => toast.error(`Failed to end break: ${err.message}`),
  });

  const returnDate = endDate
    ? new Date(endDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })
    : null;

  return (
    <div className="mb-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl studola-card p-4 flex items-start gap-3">
      <div className="w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 flex items-center justify-center shrink-0">
        <Palmtree className="w-5 h-5 text-amber-600 dark:text-amber-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-base font-semibold text-amber-800 dark:text-amber-300">
          Break Mode Active
          {daysRemaining !== null && (
            <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-normal">
              — {daysRemaining} day{daysRemaining !== 1 ? "s" : ""} remaining
              {returnDate && ` (returns ${returnDate})`}
            </span>
          )}
        </p>
        <p className="text-sm text-amber-700 dark:text-amber-400 mt-0.5">
          Your review queue is paused. Cards will be redistributed when your break ends.
        </p>
        {!showConfirm ? (
          <button
            className="mt-2 text-xs text-amber-700 dark:text-amber-400 underline underline-offset-2 hover:text-amber-900 dark:text-amber-100"
            onClick={() => setShowConfirm(true)}
          >
            End break early
          </button>
        ) : (
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs text-amber-800 dark:text-amber-300">End break now?</span>
            <Button
              size="sm"
              variant="outline"
              className="h-6 px-2 text-xs border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:bg-amber-900/30"
              onClick={() => endBreak.mutate({ spreadDays })}
              disabled={endBreak.isPending}
            >
              {endBreak.isPending ? "Ending…" : "Yes, end break"}
            </Button>
            <button
              className="text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setShowConfirm(false)}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

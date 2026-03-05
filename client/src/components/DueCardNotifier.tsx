import { useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation } from "wouter";

/**
 * Fires a one-time in-app toast when the user has due flashcards
 * and has opted into due-card reminders (pushSubscription = "browser").
 * Runs once per session so it doesn't spam the user.
 */
export default function DueCardNotifier() {
  const [, navigate] = useLocation();
  const { data: stats } = trpc.gamification.stats.useQuery();
  const { data: pushSub } = trpc.pushNotifications.getSubscription.useQuery();
  const notified = useRef(false);

  useEffect(() => {
    if (notified.current) return;
    if (!pushSub?.hasSubscription) return;
    const dueCount = stats?.dueCount ?? 0;
    if (dueCount === 0) return;

    notified.current = true;
    toast(`${dueCount} flashcard${dueCount !== 1 ? "s" : ""} due for review`, {
      description: "Keep your streak strong — review them now.",
      action: {
        label: "Review",
        onClick: () => navigate("/review"),
      },
      duration: 8000,
    });
  }, [stats?.dueCount, pushSub?.hasSubscription, navigate]);

  return null;
}

import { useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";

/**
 * Fires in-app toasts for:
 * 1. Due flashcards (once per session, opt-in only)
 * 2. Streak rescue reminder at 8pm if user hasn't studied today
 *
 * Both queries are disabled until the user is authenticated to prevent
 * "Please login" errors on the /login page.
 */
export default function DueCardNotifier() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const isLoggedIn = !!user;

  const { data: stats } = trpc.gamification.stats.useQuery(undefined, {
    enabled: isLoggedIn,
  });
  const { data: pushSub } = trpc.pushNotifications.getSubscription.useQuery(undefined, {
    enabled: isLoggedIn,
  });
  const notified = useRef(false);
  const streakNotified = useRef(false);

  // Due card toast (opt-in)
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

  // Streak rescue reminder at 8pm local time if not studied today
  useEffect(() => {
    if (streakNotified.current) return;
    if (!stats) return;
    const streakDays = stats.streakDays ?? 0;
    if (streakDays === 0) return; // no streak to protect
    const lastStudied = stats.lastStudiedAt ? new Date(stats.lastStudiedAt) : null;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const studiedToday = lastStudied && lastStudied >= todayStart;
    if (studiedToday) return; // already studied today

    const fireReminder = () => {
      if (streakNotified.current) return;
      streakNotified.current = true;
      toast.warning(`Your ${streakDays}-day streak is at risk!`, {
        description: "Review 5 cards to keep it alive before midnight.",
        action: { label: "Review Now", onClick: () => navigate("/review") },
        duration: 12000,
      });
    };

    const hour = now.getHours();
    if (hour >= 20) {
      // Already past 8pm — fire immediately
      fireReminder();
    } else {
      // Schedule for 8pm
      const eightPm = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0, 0);
      const msUntil8pm = eightPm.getTime() - now.getTime();
      const timer = setTimeout(fireReminder, msUntil8pm);
      return () => clearTimeout(timer);
    }
  }, [stats, navigate]);

  return null;
}

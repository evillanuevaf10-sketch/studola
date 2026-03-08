import { useEffect, useRef, useState } from "react";

/**
 * useCountUp — animates a number from 0 to `target` over `duration` ms with ease-out.
 * Robinhood/Stripe standard: numbers "count up" when they first appear.
 *
 * @param target   The final value to animate to
 * @param duration Animation duration in ms (default: 600)
 * @param enabled  Whether to run the animation (default: true). Pass false to skip.
 */
export function useCountUp(
  target: number,
  duration = 600,
  enabled = true
): number {
  const [value, setValue] = useState(enabled ? 0 : target);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const startValueRef = useRef(0);

  useEffect(() => {
    if (!enabled) {
      setValue(target);
      return;
    }

    // If target changes mid-animation, start from current value
    startValueRef.current = value;
    startTimeRef.current = null;

    function easeOut(t: number) {
      return 1 - Math.pow(1 - t, 3); // cubic ease-out
    }

    function tick(timestamp: number) {
      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }
      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const easedProgress = easeOut(progress);
      const current = Math.round(
        startValueRef.current + (target - startValueRef.current) * easedProgress
      );
      setValue(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    }

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [target, duration, enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  return value;
}

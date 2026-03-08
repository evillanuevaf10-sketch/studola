import { useLocation } from "wouter";
import { useEffect, useRef, useState } from "react";

/**
 * PageTransition — wraps route content with a 150ms fade-in + translateY(8px → 0)
 * on every route change. Matches the Phase 4 spec (Stripe/Robinhood standard).
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [key, setKey] = useState(location);
  const [animating, setAnimating] = useState(false);
  const prevLocation = useRef(location);

  useEffect(() => {
    if (location !== prevLocation.current) {
      prevLocation.current = location;
      setKey(location);
      setAnimating(true);
      const timer = setTimeout(() => setAnimating(false), 150);
      return () => clearTimeout(timer);
    }
  }, [location]);

  return (
    <div
      key={key}
      className={animating ? "page-enter" : undefined}
      style={{ minHeight: "100%" }}
    >
      {children}
    </div>
  );
}

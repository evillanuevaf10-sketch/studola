import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

/**
 * PageTransition — wraps route content with smooth framer-motion fade + slide
 * on every route change. Premium feel inspired by Stripe/Linear.
 */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{
          duration: 0.18,
          ease: [0.25, 0.46, 0.45, 0.94],
        }}
        style={{ minHeight: "100%" }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

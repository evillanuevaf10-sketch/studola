import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * Premium toast — minimal, single-line, left accent bar.
 * Inspired by Linear/Stripe: no title, no icon clutter, just the message.
 * Position: bottom-right, 320px wide, 4px gap between toasts.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="bottom-right"
      gap={6}
      toastOptions={{
        classNames: {
          toast:
            "group toast flex items-center gap-3 rounded-lg border border-border bg-card text-card-foreground shadow-md px-4 py-3 text-sm font-medium min-w-[280px] max-w-[360px] relative overflow-hidden before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[3px] before:bg-primary before:rounded-l-lg",
          description: "text-xs text-muted-foreground font-normal mt-0.5",
          actionButton:
            "ml-auto shrink-0 text-xs font-semibold text-primary hover:text-primary/80 transition-colors",
          cancelButton:
            "ml-auto shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors",
          error:
            "before:bg-destructive",
          success:
            "before:bg-emerald-500",
          warning:
            "before:bg-amber-500",
          info:
            "before:bg-primary",
        },
      }}
      style={
        {
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--card-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };

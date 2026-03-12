import { useState } from "react";
import { Bell, X, Zap, Wrench, Megaphone, TrendingUp } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

const TYPE_CONFIG = {
  feature: { label: "New Feature", icon: Zap, color: "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 dark:bg-violet-900/40 dark:text-violet-300" },
  improvement: { label: "Improvement", icon: TrendingUp, color: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 dark:bg-blue-900/40 dark:text-blue-300" },
  fix: { label: "Bug Fix", icon: Wrench, color: "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300" },
  announcement: { label: "Announcement", icon: Megaphone, color: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 dark:bg-purple-900/40 dark:text-purple-300" },
};

function formatDate(d: Date | string) {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function ChangelogModal() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();

  const { data: entries = [] } = trpc.changelog.list.useQuery();
  const { data: unread = 0, refetch: refetchUnread } = trpc.changelog.unreadCount.useQuery(undefined, {
    enabled: !!user,
  });
  const markRead = trpc.changelog.markRead.useMutation({
    onSuccess: () => refetchUnread(),
  });

  const handleOpen = () => {
    setOpen(true);
    if (user && unread > 0) {
      markRead.mutate();
    }
  };

  return (
    <>
      {/* Bell button — meant to be placed in the nav */}
      <button
        onClick={handleOpen}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label="What's new"
      >
        <Bell className="h-5 w-5" />
        {user && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-violet-500 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* Modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-end pt-16 pr-4 sm:pt-14 sm:pr-6">
          {/* Backdrop */}
          <div
            className="absolute inset-0"
            onClick={() => setOpen(false)}
          />

          {/* Panel */}
          <div className="studola-card relative z-10 w-full max-w-sm rounded-2xl bg-card border border-border shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">What's New</h2>
                <p className="text-sm text-muted-foreground">Latest Studola updates</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto">
              {entries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center px-6">
                  <Bell className="h-10 w-10 text-muted-foreground/40 mb-3" />
                  <p className="text-base text-muted-foreground">No updates yet. Check back soon!</p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {entries.map((entry) => {
                    const cfg = TYPE_CONFIG[entry.type as keyof typeof TYPE_CONFIG] ?? TYPE_CONFIG.announcement;
                    const Icon = cfg.icon;
                    return (
                      <div key={entry.id} className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full ${cfg.color}`}>
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${cfg.color}`}>
                                {cfg.label}
                              </span>
                              <span className="text-sm text-muted-foreground">{formatDate(entry.publishedAt)}</span>
                            </div>
                            <p className="text-base font-semibold text-foreground mb-1">{entry.title}</p>
                            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{entry.body}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

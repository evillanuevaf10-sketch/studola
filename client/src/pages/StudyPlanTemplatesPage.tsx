import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { BookOpen, Clock, Copy, Plus, Eye, EyeOff, ChevronDown, ChevronUp, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const TASK_TYPE_COLORS: Record<string, string> = {
  quiz: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400",
  flashcards: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300",
  practice_exam: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
  passages: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400",
  review: "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300",
  feynman: "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700",
  rest: "bg-slate-100 dark:bg-slate-800/50 text-slate-500",
};

export default function StudyPlanTemplatesPage() {
  usePageTitle("Study Plan Templates");
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const isAdmin = (user as any)?.role === "admin";

  // Queries
  const { data: templates, isLoading } = trpc.planTemplates.list.useQuery();
  const { data: allTemplates } = trpc.planTemplates.listAll.useQuery(undefined, { enabled: isAdmin });

  // Clone state
  const [cloningId, setCloningId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const { data: expandedTemplate } = trpc.planTemplates.get.useQuery(
    { id: expandedId! },
    { enabled: expandedId !== null }
  );

  const cloneTemplate = trpc.planTemplates.clone.useMutation({
    onSuccess: ({ planId }) => {
      toast.success("Plan created from template! Redirecting to your study plan…");
      setCloningId(null);
      setTimeout(() => navigate("/study-plan"), 1200);
    },
    onError: (err) => toast.error(err.message),
  });

  // Admin: publish toggle
  const publishTemplate = trpc.planTemplates.publish.useMutation({
    onSuccess: () => {
      toast.success("Template updated!");
      utils.planTemplates.list.invalidate();
      utils.planTemplates.listAll.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  // Admin: create new template
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newWeeks, setNewWeeks] = useState(8);
  const createTemplate = trpc.planTemplates.create.useMutation({
    onSuccess: () => {
      toast.success("Template created! Add tasks from the admin panel.");
      utils.planTemplates.listAll.invalidate();
      setShowCreate(false);
      setNewName("");
      setNewDesc("");
      setNewWeeks(8);
    },
    onError: (err) => toast.error(err.message),
  });

  const displayTemplates = isAdmin ? allTemplates : templates;

  return (
    <AppLayout>
      <div className="container py-8 max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-display font-black tracking-tight text-foreground">Study Plan Templates</h1>
            <p className="text-base text-muted-foreground mt-1">
              Start from a pre-built plan and customise it to your schedule
            </p>
          </div>
          {isAdmin && (
            <Button onClick={() => setShowCreate(v => !v)} size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              New Template
            </Button>
          )}
        </div>

        {/* Admin: Create form */}
        {isAdmin && showCreate && (
          <div className="studola-card mb-6 bg-card border border-border rounded-xl p-6 shadow-sm">
            <h2 className="font-bold text-foreground mb-4">Create Template</h2>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Template name (e.g. 8-Week MCAT Sprint)"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                className="w-full border border-border rounded-lg px-3 py-2 text-base text-foreground bg-background"
              />
              <textarea
                placeholder="Description (optional)"
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                rows={2}
                className="w-full border border-border rounded-lg px-3 py-2 text-base text-foreground bg-background resize-none"
              />
              <div className="flex items-center gap-3">
                <label className="text-sm text-muted-foreground">Duration (weeks):</label>
                <input
                  type="number" min={1} max={52}
                  value={newWeeks}
                  onChange={e => setNewWeeks(Number(e.target.value))}
                  className="w-20 border border-border rounded-lg px-2 py-1 text-base text-foreground bg-background"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => createTemplate.mutate({ name: newName, description: newDesc || undefined, durationWeeks: newWeeks })}
                  disabled={!newName.trim() || createTemplate.isPending}
                >
                  {createTemplate.isPending ? "Creating…" : "Create"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              </div>
            </div>
          </div>
        )}

        {/* Template list */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        )}

        {!isLoading && (!displayTemplates || displayTemplates.length === 0) && (
          <div className="text-center py-16 text-muted-foreground">
            <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-semibold">No templates published yet</p>
            {isAdmin && <p className="text-base mt-1">Create one above and publish it for students to use.</p>}
          </div>
        )}

        <div className="space-y-4">
          {displayTemplates?.map((t) => {
            const isExpanded = expandedId === t.id;
            const isCloning = cloningId === t.id;
            return (
              <div key={t.id} className="studola-card bg-card border border-border rounded-xl shadow-sm overflow-hidden">
                {/* Template card header */}
                <div className="p-5">
                  <div className="flex items-start gap-4">
                    <div className="w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-bold text-foreground">{t.name}</h2>
                        {isAdmin && (
                          <span className={cn(
                            "text-xs px-2 py-0.5 rounded-full font-semibold",
                            t.isPublished ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400" : "bg-slate-100 dark:bg-slate-800/50 text-slate-500"
                          )}>
                            {t.isPublished ? "Published" : "Draft"}
                          </span>
                        )}
                      </div>
                      {t.description && (
                        <p className="text-base text-muted-foreground mt-0.5 line-clamp-2">{t.description}</p>
                      )}
                      <div className="flex items-center gap-3 mt-2">
                        <span className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="w-3.5 h-3.5" />
                          {t.durationWeeks} week{t.durationWeeks !== 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isAdmin && (
                        <button
                          onClick={() => publishTemplate.mutate({ id: t.id, publish: !t.isPublished })}
                          className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                          title={t.isPublished ? "Unpublish" : "Publish"}
                        >
                          {t.isPublished
                            ? <EyeOff className="w-4 h-4 text-muted-foreground" />
                            : <Eye className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
                        </button>
                      )}
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : t.id)}
                        className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                        title="Preview tasks"
                      >
                        {isExpanded
                          ? <ChevronUp className="w-4 h-4 text-muted-foreground" />
                          : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </button>
                    </div>
                  </div>

                  {/* Clone button */}
                  {!isCloning && (
                    <Button
                      size="sm"
                      className="mt-4 gap-2"
                      onClick={() => setCloningId(t.id)}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Use this template
                    </Button>
                  )}

                  {/* Clone date picker */}
                  {isCloning && (
                    <div className="mt-4 flex items-center gap-3 flex-wrap">
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1">Plan start date</label>
                        <input
                          type="date"
                          value={startDate}
                          onChange={e => setStartDate(e.target.value)}
                          className="border border-border rounded-lg px-2 py-1 text-base text-foreground bg-background"
                        />
                      </div>
                      <div className="flex gap-2 mt-4">
                        <Button
                          size="sm"
                          className="gap-2"
                          onClick={() => cloneTemplate.mutate({ templateId: t.id, startDate })}
                          disabled={cloneTemplate.isPending}
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          {cloneTemplate.isPending ? "Creating…" : "Create Plan"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setCloningId(null)}>Cancel</Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Expanded task preview */}
                {isExpanded && (
                  <div className="border-t border-border bg-muted/30 px-5 py-4">
                    {!expandedTemplate ? (
                      <div className="h-8 rounded bg-muted animate-pulse" />
                    ) : expandedTemplate.tasks.length === 0 ? (
                      <p className="text-base text-muted-foreground italic">No tasks added yet.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                        {expandedTemplate.tasks.map((task) => (
                          <div key={task.id} className="flex items-center gap-3 text-sm">
                            <span className="text-sm text-muted-foreground w-14 flex-shrink-0">Day {task.dayOffset + 1}</span>
                            <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium capitalize flex-shrink-0", TASK_TYPE_COLORS[task.taskType] ?? "bg-slate-100 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400")}>
                              {task.taskType.replace("_", " ")}
                            </span>
                            <span className="text-foreground truncate">{task.contentLabel}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}

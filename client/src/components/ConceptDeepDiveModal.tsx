import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, X, Loader2, Brain } from "lucide-react";
import { Streamdown } from "streamdown";

interface ConceptDeepDiveModalProps {
  open: boolean;
  onClose: () => void;
  question: string;
  correctAnswer: string;
  explanation?: string;
  topic?: string;
  userAnswer?: string;
}

export default function ConceptDeepDiveModal({
  open,
  onClose,
  question,
  correctAnswer,
  explanation,
  topic,
  userAnswer,
}: ConceptDeepDiveModalProps) {
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [hasRequested, setHasRequested] = useState(false);

  const explainMutation = trpc.ai.explainConcept.useMutation({
    onSuccess: (data) => {
      setAiExplanation(typeof data.explanation === "string" ? data.explanation : String(data.explanation));
    },
  });

  const handleExplain = () => {
    if (hasRequested) return;
    setHasRequested(true);
    explainMutation.mutate({ question, correctAnswer, explanation, topic, userAnswer });
  };

  const handleClose = () => {
    // Reset state when closing so next open is fresh
    setAiExplanation(null);
    setHasRequested(false);
    onClose();
  };

  // Auto-request when modal opens
  if (open && !hasRequested) {
    handleExplain();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-card border-border/50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
              <Brain className="w-4 h-4 text-purple-400" />
            </div>
            Explain This to Me
            <span className="ml-auto text-xs font-normal text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> AI Assistant
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Question recap */}
        <div className="rounded-xl studola-card bg-muted/30 border border-border/30 p-6 text-base text-muted-foreground">
          <p className="font-medium text-foreground mb-1 text-xs uppercase tracking-wide">Question</p>
          <p className="line-clamp-3">{question}</p>
          {topic && (
            <p className="mt-2 text-sm text-violet-400">Topic: {topic}</p>
          )}
        </div>

        {/* AI Explanation */}
        <div className="rounded-xl studola-card bg-purple-950/20 border border-purple-500/20 p-5 min-h-[200px]">
          {explainMutation.isPending ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-purple-300">
              <Loader2 className="w-8 h-8 animate-spin" />
              <p className="text-base">Generating deep explanation...</p>
              <p className="text-sm text-purple-400/60">Analyzing question, finding analogies, building context...</p>
            </div>
          ) : explainMutation.isError ? (
            <div className="text-center py-8">
              <p className="text-red-400 text-base mb-3">Failed to generate explanation.</p>
              <Button
                size="sm"
                variant="outline"
                className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                onClick={() => {
                  setHasRequested(false);
                  handleExplain();
                }}
              >
                Try Again
              </Button>
            </div>
          ) : aiExplanation ? (
            <div className="prose prose-sm prose-invert max-w-none text-foreground">
              <Streamdown>{aiExplanation}</Streamdown>
            </div>
          ) : null}
        </div>

        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            className="border-border/50 text-muted-foreground hover:text-foreground"
            onClick={handleClose}
          >
            <X className="w-3.5 h-3.5 mr-1.5" />
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

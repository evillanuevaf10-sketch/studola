/**
 * MatchingCardStudy
 *
 * A drag-and-drop (and click-to-select) matching game for matching-type cards.
 * Shows a shuffled list of terms on the left and definitions on the right.
 * The user connects each term to its definition. On completion, shows a
 * summary and calls onComplete(correct, total).
 */
import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CheckCircle2, XCircle, RotateCcw, ArrowRight } from "lucide-react";
import { parseMatchingPairs } from "@shared/types";

type MatchingPair = { term: string; definition: string };

interface MatchingCardStudyProps {
  /** The card's front text (used as the prompt heading) */
  prompt: string;
  /** The card's back field — serialized JSON matching pairs */
  back: string;
  /** Called when the user finishes the round */
  onComplete: (correct: number, total: number) => void;
  /** Called when the user clicks "Skip" */
  onSkip?: () => void;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function MatchingCardStudy({ prompt, back, onComplete, onSkip }: MatchingCardStudyProps) {
  const pairs: MatchingPair[] = parseMatchingPairs(back);

  // Shuffled display order for terms and definitions (indices into pairs[])
  const [termOrder] = useState(() => shuffle(pairs.map((_, i) => i)));
  const [defOrder] = useState(() => shuffle(pairs.map((_, i) => i)));

  // selectedTerm / selectedDef: index into termOrder / defOrder (display position)
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);
  const [selectedDef, setSelectedDef] = useState<number | null>(null);

  // matched[pairIndex] = true once correctly matched
  const [matched, setMatched] = useState<boolean[]>(() => new Array(pairs.length).fill(false));
  // wrong: display positions that should flash red
  const [wrongTerm, setWrongTerm] = useState<number | null>(null);
  const [wrongDef, setWrongDef] = useState<number | null>(null);

  const [done, setDone] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const handleTermClick = useCallback((displayPos: number) => {
    const pairIdx = termOrder[displayPos];
    if (matched[pairIdx]) return; // already matched
    if (selectedTerm === displayPos) { setSelectedTerm(null); return; } // deselect
    setSelectedTerm(displayPos);
    // If a definition is already selected, try to match
    if (selectedDef !== null) {
      const defPairIdx = defOrder[selectedDef];
      setAttempts((a) => a + 1);
      if (pairIdx === defPairIdx) {
        // Correct match
        const newMatched = [...matched];
        newMatched[pairIdx] = true;
        setMatched(newMatched);
        setSelectedTerm(null);
        setSelectedDef(null);
        const newCorrect = correctCount + 1;
        setCorrectCount(newCorrect);
        if (newMatched.every(Boolean)) {
          setTimeout(() => { setDone(true); onComplete(newCorrect, pairs.length); }, 400);
        }
      } else {
        // Wrong match — flash red then clear
        setWrongTerm(displayPos);
        setWrongDef(selectedDef);
        setTimeout(() => {
          setWrongTerm(null);
          setWrongDef(null);
          setSelectedTerm(null);
          setSelectedDef(null);
        }, 700);
      }
    }
  }, [termOrder, defOrder, matched, selectedTerm, selectedDef, correctCount, pairs.length, onComplete]);

  const handleDefClick = useCallback((displayPos: number) => {
    const pairIdx = defOrder[displayPos];
    if (matched[pairIdx]) return;
    if (selectedDef === displayPos) { setSelectedDef(null); return; }
    setSelectedDef(displayPos);
    // If a term is already selected, try to match
    if (selectedTerm !== null) {
      const termPairIdx = termOrder[selectedTerm];
      setAttempts((a) => a + 1);
      if (termPairIdx === pairIdx) {
        const newMatched = [...matched];
        newMatched[pairIdx] = true;
        setMatched(newMatched);
        setSelectedTerm(null);
        setSelectedDef(null);
        const newCorrect = correctCount + 1;
        setCorrectCount(newCorrect);
        if (newMatched.every(Boolean)) {
          setTimeout(() => { setDone(true); onComplete(newCorrect, pairs.length); }, 400);
        }
      } else {
        setWrongTerm(selectedTerm);
        setWrongDef(displayPos);
        setTimeout(() => {
          setWrongTerm(null);
          setWrongDef(null);
          setSelectedTerm(null);
          setSelectedDef(null);
        }, 700);
      }
    }
  }, [termOrder, defOrder, matched, selectedTerm, selectedDef, correctCount, pairs.length, onComplete]);

  const handleReset = () => {
    setMatched(new Array(pairs.length).fill(false));
    setSelectedTerm(null);
    setSelectedDef(null);
    setWrongTerm(null);
    setWrongDef(null);
    setDone(false);
    setCorrectCount(0);
    setAttempts(0);
  };

  if (pairs.length < 4) {
    return (
      <div className="studola-card rounded-xl border p-6 bg-card text-center space-y-3">
        <p className="text-muted-foreground text-base">This matching card has fewer than 4 pairs and cannot be played.</p>
        {onSkip && <Button variant="outline" size="sm" onClick={onSkip}>Skip</Button>}
      </div>
    );
  }

  if (done) {
    const accuracy = Math.round((correctCount / pairs.length) * 100);
    return (
      <div className="studola-card rounded-xl border p-6 bg-card space-y-4 text-center">
        <div className={cn("w-16 h-16 rounded-full flex items-center justify-center mx-auto", accuracy === 100 ? "bg-violet-100 dark:bg-violet-900/30" : "bg-orange-100 dark:bg-orange-900/30")}>
          {accuracy === 100
            ? <CheckCircle2 className="w-8 h-8 text-violet-600 dark:text-violet-400" />
            : <XCircle className="w-8 h-8 text-orange-500" />}
        </div>
        <div>
          <p className="text-lg font-bold">{accuracy === 100 ? "Perfect Match!" : "Round Complete"}</p>
          <p className="text-base text-muted-foreground mt-1">
            {correctCount}/{pairs.length} pairs matched · {attempts} attempt{attempts !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2 justify-center">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5 mr-1" />Play Again
          </Button>
          <Button size="sm" onClick={() => onComplete(correctCount, pairs.length)}>
            Continue <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Prompt */}
      <div className="text-center">
        <p className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-1">Matching</p>
        <p className="text-base font-semibold">{prompt}</p>
        <p className="text-sm text-muted-foreground mt-1">Click a term, then click its matching definition</p>
      </div>

      {/* Progress */}
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-purple-500 transition-all duration-300"
          style={{ width: `${(matched.filter(Boolean).length / pairs.length) * 100}%` }}
        />
      </div>

      {/* Columns */}
      <div className="grid grid-cols-2 gap-3">
        {/* Terms column */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide text-center">Terms</p>
          {termOrder.map((pairIdx, displayPos) => {
            const isMatched = matched[pairIdx];
            const isSelected = selectedTerm === displayPos;
            const isWrong = wrongTerm === displayPos;
            return (
              <button
                key={displayPos}
                onClick={() => handleTermClick(displayPos)}
                disabled={isMatched}
                className={cn(
                  "w-full text-left px-3 py-2.5 rounded-xl studola-card border-2 text-sm font-medium transition-all duration-150 select-none",
                  isMatched && "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 opacity-60 cursor-default",
                  isWrong && "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 animate-pulse",
                  isSelected && !isWrong && "border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-800 shadow-md",
                  !isMatched && !isSelected && !isWrong && "border-border bg-card hover:border-purple-300 hover:bg-purple-50 dark:bg-purple-900/30 cursor-pointer"
                )}
              >
                {pairs[pairIdx].term}
              </button>
            );
          })}
        </div>

        {/* Definitions column */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide text-center">Definitions</p>
          {defOrder.map((pairIdx, displayPos) => {
            const isMatched = matched[pairIdx];
            const isSelected = selectedDef === displayPos;
            const isWrong = wrongDef === displayPos;
            return (
              <button
                key={displayPos}
                onClick={() => handleDefClick(displayPos)}
                disabled={isMatched}
                className={cn(
                  "w-full text-left px-3 py-2.5 rounded-xl studola-card border-2 text-sm transition-all duration-150 select-none",
                  isMatched && "border-violet-400 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 opacity-60 cursor-default",
                  isWrong && "border-red-400 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 animate-pulse",
                  isSelected && !isWrong && "border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-800 shadow-md",
                  !isMatched && !isSelected && !isWrong && "border-border bg-card hover:border-purple-300 hover:bg-purple-50 dark:bg-purple-900/30 cursor-pointer"
                )}
              >
                {pairs[pairIdx].definition}
              </button>
            );
          })}
        </div>
      </div>

      {onSkip && (
        <div className="text-center">
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onSkip}>
            Skip this card
          </Button>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, XCircle, Clock, ChevronRight, ChevronLeft, RotateCcw, Trophy, BookOpen, Sliders, Play, Timer, Eye, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { usePageTitle } from "@/hooks/usePageTitle";
import { playDeckComplete } from "@/lib/sounds";
import { useAuth } from "@/_core/hooks/useAuth";

type Question = {
  id: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  explanation: string | null;
  topicName: string | null;
};

type TestState = "builder" | "active" | "results";

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ─── Class-track: Deck Recall Quiz ──────────────────────────────────────────
function DeckRecallQuiz() {
  const { data: decks = [] } = trpc.customDecks.list.useQuery();
  const [selectedDeckIds, setSelectedDeckIds] = useState<number[]>([]);
  const [quizState, setQuizState] = useState<"builder" | "active" | "results">("builder");
  const [cards, setCards] = useState<{ id: number; front: string; back: string }[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);

  const handleStart = async () => {
    if (selectedDeckIds.length === 0) { toast.error("Select at least one deck."); return; }
    // Gather cards from selected decks via trpc — we'll use a simple approach
    // by filtering from the already-loaded deck list
    const allCards: { id: number; front: string; back: string }[] = [];
    // We need to fetch cards for each selected deck
    // Use a workaround: navigate to active with empty and load via effect
    setQuizState("active");
  };

  // Load cards when entering active state
  const { data: deckCards } = trpc.dailyChallenge.deckCards.useQuery(undefined, {
    enabled: quizState === "active" && selectedDeckIds.length > 0,
  });

  useEffect(() => {
    if (deckCards && deckCards.length > 0 && quizState === "active" && cards.length === 0) {
      setCards(deckCards);
      setCurrentIdx(0);
      setFlipped(false);
      setResults([]);
    }
  }, [deckCards, quizState]);

  const advance = (knew: boolean) => {
    const newResults = [...results, knew];
    if (currentIdx + 1 >= cards.length) {
      setResults(newResults);
      setQuizState("results");
    } else {
      setResults(newResults);
      setCurrentIdx((i) => i + 1);
      setFlipped(false);
    }
  };

  const correctCount = results.filter(Boolean).length;
  const score = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;

  if (quizState === "builder") {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
          <div>
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground flex items-center gap-2">
              <Sliders className="w-6 h-6 text-violet-500" />
              Build a Practice Quiz
            </h1>
            <p className="text-base text-muted-foreground mt-1">
              Select decks from your materials and quiz yourself in recall mode.
            </p>
          </div>
          <Card className="border-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Layers className="w-4 h-4 text-violet-500" />
                Select Decks
                {selectedDeckIds.length > 0 && (
                  <Badge className="bg-violet-600 text-white ml-auto">{selectedDeckIds.length} selected</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {decks.length === 0 ? (
                <div className="text-center py-8">
                  <Layers className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-base text-muted-foreground">No decks yet. Create one in the Review Builder.</p>
                  <Button variant="outline" className="mt-3" onClick={() => window.location.href = "/ai-study-hub"}>
                    Open Review Builder
                  </Button>
                </div>
              ) : (
                <div className="space-y-1">
                  {(decks as Array<{ id: number; title: string; cardCount?: number }>).map((deck) => {
                    const isSelected = selectedDeckIds.includes(deck.id);
                    return (
                      <button
                        key={deck.id}
                        onClick={() => setSelectedDeckIds((prev) =>
                          isSelected ? prev.filter((id) => id !== deck.id) : [...prev, deck.id]
                        )}
                        className={cn(
                          "w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2",
                          isSelected ? "bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-300 font-medium border border-violet-300 dark:border-violet-700" : "hover:bg-slate-50 dark:bg-slate-800/30 text-foreground border border-transparent"
                        )}
                      >
                        {isSelected ? <CheckCircle className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />}
                        {deck.title}
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          <Button
            onClick={handleStart}
            disabled={selectedDeckIds.length === 0}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white h-12 text-base font-semibold"
          >
            <Play className="w-4 h-4 mr-2" /> Start Quiz
          </Button>
        </div>
      </AppLayout>
    );
  }

  if (quizState === "active") {
    if (cards.length === 0) {
      return (
        <AppLayout>
          <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          </div>
        </AppLayout>
      );
    }
    const card = cards[currentIdx];
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-base font-semibold text-muted-foreground">Card {currentIdx + 1} / {cards.length}</span>
            <Progress value={((currentIdx) / cards.length) * 100} className="w-32 h-1.5" />
          </div>
          <div
            className={cn(
              "rounded-2xl border-2 p-8 min-h-[200px] flex flex-col items-center justify-center text-center cursor-pointer transition-all select-none",
              flipped ? "border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20" : "border-border bg-card hover:border-violet-200 dark:border-violet-700"
            )}
            onClick={() => !flipped && setFlipped(true)}
          >
            {!flipped ? (
              <>
                <p className="text-base font-semibold text-foreground leading-relaxed mb-3">{card.front}</p>
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Eye className="w-3.5 h-3.5" /> Tap to reveal
                </div>
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-2">Answer</p>
                <p className="text-base text-foreground leading-relaxed">{card.back}</p>
              </>
            )}
          </div>
          {flipped ? (
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => advance(false)} className="border-red-200 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/20">
                <XCircle className="w-4 h-4 mr-1.5" /> Didn't know
              </Button>
              <Button onClick={() => advance(true)} className="bg-violet-600 hover:bg-violet-700 text-white">
                <CheckCircle className="w-4 h-4 mr-1.5" /> Got it!
              </Button>
            </div>
          ) : (
            <Button onClick={() => setFlipped(true)} className="w-full bg-violet-600 hover:bg-violet-700 text-white">
              <Eye className="w-4 h-4 mr-2" /> Reveal Answer
            </Button>
          )}
        </div>
      </AppLayout>
    );
  }

  // Results
  const scoreColor = score >= 80 ? "text-green-600 dark:text-green-400" : score >= 60 ? "text-yellow-600" : "text-red-600 dark:text-red-400";
  const scoreBg = score >= 80 ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700" : score >= 60 ? "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200" : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700";
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        <Card className={cn("border-2", scoreBg)}>
          <CardContent className="p-6 text-center space-y-2">
            <Trophy className={cn("w-12 h-12 mx-auto", scoreColor)} />
            <h2 className="text-3xl font-display font-bold tracking-tight text-foreground">{score}%</h2>
            <p className="text-base text-muted-foreground">{correctCount} of {results.length} cards recalled</p>
            <div className="flex gap-2 justify-center mt-3">
              <Button variant="outline" onClick={() => { setQuizState("builder"); setCards([]); setResults([]); }}>
                <RotateCcw className="w-4 h-4 mr-1" /> New Quiz
              </Button>
              <Button className="bg-violet-600 hover:bg-violet-700 text-white" onClick={() => { setCurrentIdx(0); setFlipped(false); setResults([]); setQuizState("active"); }}>
                <RotateCcw className="w-4 h-4 mr-1" /> Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}

export default function CustomPracticeTestPage() {
  usePageTitle("Custom Practice Test");
  const { user } = useAuth();
  const isClassTrack = ["premed_classes", "med_student_classes"].includes(user?.studyGoal ?? "");

  // For class-track users, show the deck recall quiz instead
  if (isClassTrack) return <DeckRecallQuiz />;

  const [testState, setTestState] = useState<TestState>("builder");

  // ── Builder state ────────────────────────────────────────────────────────────
  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>([]);
  const [questionCount, setQuestionCount] = useState(30);
  const [timed, setTimed] = useState(true);
  const [minsPerQ, setMinsPerQ] = useState(1.5);
  const [topicSearch, setTopicSearch] = useState("");
  const [buildEnabled, setBuildEnabled] = useState(false);

  const { data: allTopics = [] } = trpc.topics.listAll.useQuery();
  const filteredTopics = (allTopics as Array<{ id: number; name: string; subjectName?: string }>)
    .filter(t => t.name.toLowerCase().includes(topicSearch.toLowerCase()));

  const { data: testData, isLoading: building, refetch: buildTest } = trpc.communityQuestions.buildTest.useQuery(
    { topicIds: selectedTopicIds, count: questionCount, timed, minutesPerQuestion: minsPerQ },
    { enabled: buildEnabled, retry: false }
  );

  // ── Active test state ────────────────────────────────────────────────────────
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (buildEnabled && testData) {
      if (testData.questions.length === 0) {
        toast.error(`No approved questions found for the selected topics. Try selecting different topics or ask the admin to approve more questions.`);
        setBuildEnabled(false);
        return;
      }
      setQuestions(testData.questions as Question[]);
      setCurrentIdx(0);
      setAnswers({});
      setFlagged(new Set());
      setShowExplanation(false);
      if (testData.timed && testData.timeLimitSeconds) {
        setTimeLeft(testData.timeLimitSeconds);
      } else {
        setTimeLeft(null);
      }
      setTestState("active");
      setBuildEnabled(false);
    }
  }, [testData, buildEnabled]);

  // Timer countdown
  useEffect(() => {
    if (testState !== "active" || timeLeft === null) return;
    if (timeLeft <= 0) {
      handleSubmit();
      return;
    }
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [testState, timeLeft === null ? null : Math.floor(timeLeft / 10)]);

  function handleBuild() {
    if (selectedTopicIds.length === 0) {
      toast.error("Select at least one topic.");
      return;
    }
    setBuildEnabled(true);
    buildTest();
  }

  function handleAnswer(letter: string) {
    setAnswers(prev => ({ ...prev, [currentIdx]: letter }));
  }

  function handleSubmit() {
    if (timerRef.current) clearInterval(timerRef.current);
    setTestState("results");
    playDeckComplete();
  }

  function toggleFlag() {
    setFlagged(prev => {
      const next = new Set(prev);
      if (next.has(currentIdx)) next.delete(currentIdx);
      else next.add(currentIdx);
      return next;
    });
  }

  // ── Results ──────────────────────────────────────────────────────────────────
  const correctCount = questions.filter((q, i) => answers[i] === q.correctOption).length;
  const score = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  const scoreColor = score >= 80 ? "text-green-600 dark:text-green-400" : score >= 60 ? "text-yellow-600" : "text-red-600 dark:text-red-400";
  const scoreBg = score >= 80 ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700" : score >= 60 ? "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200" : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700";

  // ── BUILDER VIEW ─────────────────────────────────────────────────────────────
  if (testState === "builder") {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
          <div>
            <h1 className="text-3xl font-display font-800 tracking-tight text-foreground flex items-center gap-2">
              <Sliders className="w-6 h-6 text-violet-500" />
              Build a Practice Test
            </h1>
            <p className="text-base text-muted-foreground mt-1">
              Pull questions from the community question bank. Select topics, set a count, and go.
            </p>
          </div>

          {/* Topic selector */}
          <Card className="border-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-violet-500" />
                Select Topics
                {selectedTopicIds.length > 0 && (
                  <Badge className="bg-violet-600 text-white ml-auto">{selectedTopicIds.length} selected</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <input
                className="w-full border rounded-lg px-3 py-2 text-base bg-background focus:outline-none focus:ring-2 focus:ring-violet-400"
                placeholder="Search topics..."
                value={topicSearch}
                onChange={e => setTopicSearch(e.target.value)}
              />
              <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                {filteredTopics.length === 0 ? (
                  <p className="text-base text-muted-foreground text-center py-4">No topics found</p>
                ) : filteredTopics.map(t => {
                  const isSelected = selectedTopicIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTopicIds(prev =>
                        isSelected ? prev.filter(id => id !== t.id) : [...prev, t.id]
                      )}
                      className={cn(
                        "w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2",
                        isSelected ? "bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-300 font-medium border border-violet-300 dark:border-violet-700" : "hover:bg-slate-50 dark:bg-slate-800/30 text-foreground border border-transparent"
                      )}
                    >
                      {isSelected ? <CheckCircle className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />}
                      {t.name}
                    </button>
                  );
                })}
              </div>
              {selectedTopicIds.length > 0 && (
                <button onClick={() => setSelectedTopicIds([])} className="text-xs text-muted-foreground hover:text-red-500 transition-colors">
                  Clear all
                </button>
              )}
            </CardContent>
          </Card>

          {/* Settings */}
          <Card className="border-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Timer className="w-4 h-4 text-violet-500" />
                Test Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground block mb-1">
                  Number of Questions: <span className="text-violet-600 dark:text-violet-400 font-bold">{questionCount}</span>
                </label>
                <input
                  type="range" min={5} max={60} step={5}
                  value={questionCount}
                  onChange={e => setQuestionCount(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
                <div className="flex justify-between text-sm text-muted-foreground mt-1">
                  <span>5</span><span>60</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-base font-medium text-foreground">Timed Mode</p>
                  <p className="text-sm text-muted-foreground">
                    {timed ? `${Math.round(questionCount * minsPerQ)} min total (${minsPerQ} min/question)` : "No time limit"}
                  </p>
                </div>
                <button
                  onClick={() => setTimed(!timed)}
                  className={cn(
                    "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                    timed ? "bg-violet-600" : "bg-slate-200"
                  )}
                >
                  <span className={cn("inline-block h-4 w-4 transform rounded-full bg-card transition-transform shadow", timed ? "translate-x-6" : "translate-x-1")} />
                </button>
              </div>

              {timed && (
                <div>
                  <label className="text-sm font-medium text-foreground block mb-1">
                    Minutes per Question: <span className="text-violet-600 dark:text-violet-400 font-bold">{minsPerQ}</span>
                  </label>
                  <input
                    type="range" min={0.5} max={5} step={0.5}
                    value={minsPerQ}
                    onChange={e => setMinsPerQ(Number(e.target.value))}
                    className="w-full accent-violet-600"
                  />
                  <div className="flex justify-between text-sm text-muted-foreground mt-1">
                    <span>0.5 min</span><span>5 min</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Button
            onClick={handleBuild}
            disabled={building || selectedTopicIds.length === 0}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white h-12 text-base font-semibold"
          >
            {building ? (
              <span className="flex items-center gap-2"><RotateCcw className="w-4 h-4 animate-spin" />Building test...</span>
            ) : (
              <span className="flex items-center gap-2"><Play className="w-4 h-4" />Start Practice Test</span>
            )}
          </Button>
        </div>
      </AppLayout>
    );
  }

  // ── ACTIVE TEST VIEW ─────────────────────────────────────────────────────────
  if (testState === "active" && questions.length > 0) {
    const q = questions[currentIdx];
    const answered = answers[currentIdx];
    const answeredCount = Object.keys(answers).length;
    const progress = (answeredCount / questions.length) * 100;

    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-base font-semibold text-foreground">Q{currentIdx + 1}/{questions.length}</span>
              {q.topicName && <Badge variant="outline" className="text-xs">{q.topicName}</Badge>}
              {flagged.has(currentIdx) && <Badge className="bg-yellow-500 text-white text-xs">Flagged</Badge>}
            </div>
            <div className="flex items-center gap-3">
              {timeLeft !== null && (
                <div className={cn("flex items-center gap-1 text-sm font-mono font-bold", timeLeft < 120 ? "text-red-500" : "text-foreground")}>
                  <Clock className="w-4 h-4" />
                  {formatTime(timeLeft)}
                </div>
              )}
              <Button size="sm" variant="outline" onClick={toggleFlag} className="h-7 px-2 text-xs">
                {flagged.has(currentIdx) ? "Unflag" : "Flag"}
              </Button>
              <Button size="sm" onClick={handleSubmit} className="h-7 px-3 text-xs bg-violet-600 hover:bg-violet-700 text-white">
                Submit
              </Button>
            </div>
          </div>

          <Progress value={progress} className="h-1.5" />

          {/* Question card */}
          <Card className="border-2">
            <CardContent className="p-5 space-y-4">
              <p className="text-base font-medium text-foreground leading-relaxed">{q.question}</p>
              <div className="space-y-2">
                {(["A", "B", "C", "D"] as const).map(letter => {
                  const optKey = `option${letter}` as "optionA" | "optionB" | "optionC" | "optionD";
                  const isSelected = answered === letter;
                  return (
                    <button
                      key={letter}
                      onClick={() => handleAnswer(letter)}
                      className={cn(
                        "w-full text-left flex items-start gap-3 px-4 py-3 rounded-xl studola-card border-2 text-sm transition-all",
                        isSelected
                          ? "border-violet-500 bg-violet-50 dark:bg-violet-900/20 text-violet-900 dark:text-violet-100 font-medium"
                          : "border-border hover:border-violet-300 dark:border-violet-700 hover:bg-violet-50 dark:bg-violet-900/30 text-foreground"
                      )}
                    >
                      <span className={cn("font-bold shrink-0 w-5", isSelected ? "text-violet-600 dark:text-violet-400" : "text-muted-foreground")}>{letter}.</span>
                      <span>{q[optKey]}</span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Navigation */}
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => { setCurrentIdx(i => Math.max(0, i - 1)); setShowExplanation(false); }}
              disabled={currentIdx === 0}
              className="flex items-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />Prev
            </Button>

            {/* Question dots */}
            <div className="flex gap-1 flex-wrap justify-center max-w-xs">
              {questions.map((_, i) => (
                <button
                  key={i}
                  onClick={() => { setCurrentIdx(i); setShowExplanation(false); }}
                  className={cn(
                    "w-6 h-6 rounded text-xs font-bold transition-colors",
                    i === currentIdx ? "bg-violet-600 text-white" :
                    answers[i] ? "bg-green-200 text-green-800 dark:text-green-300" :
                    flagged.has(i) ? "bg-yellow-200 text-yellow-800" :
                    "bg-slate-100 dark:bg-slate-800/50 text-slate-500 hover:bg-slate-200"
                  )}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              onClick={() => { setCurrentIdx(i => Math.min(questions.length - 1, i + 1)); setShowExplanation(false); }}
              disabled={currentIdx === questions.length - 1}
              className="flex items-center gap-2"
            >
              Next<ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // ── RESULTS VIEW ─────────────────────────────────────────────────────────────
  if (testState === "results") {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
          {/* Score summary */}
          <Card className={cn("border-2", scoreBg)}>
            <CardContent className="p-6 text-center space-y-2">
              <Trophy className={cn("w-12 h-12 mx-auto", scoreColor)} />
              <h2 className="text-3xl font-display font-bold tracking-tight text-foreground">{score}%</h2>
              <p className="text-base text-muted-foreground">{correctCount} of {questions.length} correct</p>
              <div className="flex gap-2 justify-center mt-3">
                <Button
                  onClick={() => { setTestState("builder"); setQuestions([]); }}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />New Test
                </Button>
                <Button
                  onClick={() => {
                    setAnswers({});
                    setCurrentIdx(0);
                    setShowExplanation(false);
                    if (timed && testData?.timeLimitSeconds) setTimeLeft(testData.timeLimitSeconds);
                    setTestState("active");
                  }}
                  className="bg-violet-600 hover:bg-violet-700 text-white flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />Retry Same Test
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Per-question review */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-foreground">Question Review</h3>
            {questions.map((q, i) => {
              const userAnswer = answers[i];
              const isCorrect = userAnswer === q.correctOption;
              const optKey = (l: string) => `option${l}` as "optionA" | "optionB" | "optionC" | "optionD";
              return (
                <Card key={i} className={cn("border-2", isCorrect ? "border-green-200 dark:border-green-700" : "border-red-200 dark:border-red-700")}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start gap-2">
                      {isCorrect ? <CheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />}
                      <div className="flex-1">
                        <p className="text-base font-medium text-foreground">{i + 1}. {q.question}</p>
                        {q.topicName && <span className="text-sm text-muted-foreground">{q.topicName}</span>}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 ml-6">
                      {(["A", "B", "C", "D"] as const).map(letter => {
                        const isCorrectOpt = q.correctOption === letter;
                        const isUserOpt = userAnswer === letter;
                        return (
                          <div key={letter} className={cn(
                            "text-xs px-2 py-1.5 rounded-lg border",
                            isCorrectOpt ? "bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700 text-green-800 dark:text-green-300 font-semibold" :
                            isUserOpt && !isCorrectOpt ? "bg-red-100 dark:bg-red-900/30 border-red-300 dark:border-red-700 text-red-800 dark:text-red-300" :
                            "bg-slate-50 dark:bg-slate-800/30 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                          )}>
                            <span className="font-bold">{letter}.</span> {q[optKey(letter)]}
                          </div>
                        );
                      })}
                    </div>
                    {q.explanation && (
                      <div className="ml-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-2">
                        <p className="text-sm text-blue-800 dark:text-blue-300">{q.explanation}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </AppLayout>
    );
  }

  return null;
}

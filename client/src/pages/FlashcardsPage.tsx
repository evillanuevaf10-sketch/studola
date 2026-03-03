import AppLayout from "@/components/AppLayout";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { useState, useRef, useCallback } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ThumbsUp, ThumbsDown, Mic, MicOff, RotateCcw, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function FlashcardsPage() {
  const params = useParams<{ examSlug: string; subjectSlug: string; topicId: string }>();
  const [, navigate] = useLocation();
  const topicId = parseInt(params.topicId);

  const { data: flashcards, isLoading } = trpc.flashcards.byTopic.useQuery({ topicId });
  const { data: topic } = trpc.topics.byId.useQuery({ topicId });
  const reviewCard = trpc.flashcards.reviewCard.useMutation();
  const markComplete = trpc.flashcards.markComplete.useMutation();
  const uploadAudio = trpc.audio.upload.useMutation();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [swipeClass, setSwipeClass] = useState("");
  const [completed, setCompleted] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const currentCard = flashcards?.[currentIndex];
  const totalCards = flashcards?.length || 0;
  const progress = totalCards > 0 ? ((currentIndex) / totalCards) * 100 : 0;

  const handleAnswer = useCallback(async (known: boolean) => {
    if (!currentCard || swipeClass) return;
    const quality = known ? 4 : 1;
    setSwipeClass(known ? "swipe-right" : "swipe-left");
    if (known) setKnownCount((c) => c + 1);

    try {
      await reviewCard.mutateAsync({ flashcardId: currentCard.id, quality });
    } catch {}

    setTimeout(() => {
      setSwipeClass("");
      setIsFlipped(false);
      setTranscription(null);
      if (currentIndex + 1 >= totalCards) {
        setCompleted(true);
        markComplete.mutate({ topicId, count: totalCards });
      } else {
        setCurrentIndex((i) => i + 1);
      }
    }, 400);
  }, [currentCard, currentIndex, totalCards, swipeClass, reviewCard, markComplete, topicId]);

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size > 16 * 1024 * 1024) { toast.error("Recording too large (max 16MB)"); return; }
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = (reader.result as string).split(",")[1];
          try {
            const result = await uploadAudio.mutateAsync({ flashcardId: currentCard!.id, audioBase64: base64, mimeType: "audio/webm" });
            if (result.transcription) setTranscription(result.transcription);
            toast.success("Audio recorded and transcribed!");
          } catch { toast.error("Failed to upload recording"); }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorder.start();
      setIsRecording(true);
    } catch { toast.error("Microphone access denied"); }
  };

  const handleStopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-8 flex items-center justify-center min-h-[60vh]">
          <div className="text-muted-foreground">Loading flashcards...</div>
        </div>
      </AppLayout>
    );
  }

  if (completed || !flashcards || flashcards.length === 0) {
    return (
      <AppLayout>
        <div className="container py-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mb-6">
            <CheckCircle className="w-10 h-10 text-emerald-400" />
          </div>
          <h2 className="text-3xl font-display font-bold text-foreground mb-2">Deck Complete!</h2>
          <p className="text-muted-foreground mb-2">You reviewed all {totalCards} cards.</p>
          <p className="text-lg font-semibold text-emerald-400 mb-8">
            {knownCount}/{totalCards} known ({Math.round((knownCount / totalCards) * 100)}%)
          </p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => { setCurrentIndex(0); setIsFlipped(false); setCompleted(false); setKnownCount(0); }}>
              <RotateCcw className="w-4 h-4 mr-2" /> Restart
            </Button>
            <Button onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}/quiz`)}>
              Take Quiz →
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="container py-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/exam/${params.examSlug}/subject/${params.subjectSlug}/topic/${params.topicId}`)} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted-foreground">{topic?.name}</span>
              <span className="text-sm text-muted-foreground">{currentIndex + 1} / {totalCards}</span>
            </div>
            <Progress value={progress} className="h-1.5" />
          </div>
        </div>

        {/* Flashcard */}
        <div className="flashcard-container mb-6" style={{ height: "340px" }}>
          <div className={cn("flashcard-inner", isFlipped && "flipped", swipeClass)}>
            {/* Front */}
            <div
              className="flashcard-front bg-card border border-border flex flex-col items-center justify-center p-8 cursor-pointer select-none"
              onClick={() => setIsFlipped(true)}
            >
              <Badge variant="secondary" className="mb-4 text-xs">Question</Badge>
              <p className="text-xl font-medium text-foreground text-center leading-relaxed">{currentCard?.front}</p>
              {currentCard?.hint && (
                <p className="mt-4 text-sm text-muted-foreground text-center italic">Hint: {currentCard.hint}</p>
              )}
              <p className="mt-6 text-xs text-muted-foreground">Tap to reveal answer</p>
            </div>
            {/* Back */}
            <div className="flashcard-back bg-primary/10 border border-primary/30 flex flex-col items-center justify-center p-8 select-none">
              <Badge className="mb-4 text-xs bg-primary/20 text-primary border-primary/30">Answer</Badge>
              <p className="text-lg text-foreground text-center leading-relaxed">{currentCard?.back}</p>
              {transcription && (
                <div className="mt-4 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 w-full">
                  <p className="text-xs text-blue-400 font-medium mb-1">Your recorded answer:</p>
                  <p className="text-sm text-foreground">{transcription}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        {!isFlipped ? (
          <div className="flex items-center justify-center gap-4">
            <Button variant="outline" size="sm" onClick={() => currentIndex > 0 && (setCurrentIndex((i) => i - 1), setIsFlipped(false))} disabled={currentIndex === 0}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            {/* Audio recording */}
            <Button
              variant={isRecording ? "destructive" : "outline"}
              size="sm"
              onClick={isRecording ? handleStopRecording : handleStartRecording}
              className="gap-2"
            >
              {isRecording ? <><MicOff className="w-4 h-4" /> Stop</> : <><Mic className="w-4 h-4" /> Record Answer</>}
            </Button>
            <Button onClick={() => setIsFlipped(true)}>Reveal Answer</Button>
            <Button variant="outline" size="sm" onClick={() => { setIsFlipped(false); setTranscription(null); setCurrentIndex((i) => Math.min(i + 1, totalCards - 1)); }} disabled={currentIndex === totalCards - 1}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-4">
            <Button
              size="lg"
              variant="outline"
              className="flex-1 max-w-[180px] border-red-500/40 text-red-400 hover:bg-red-500/10 hover:text-red-400"
              onClick={() => handleAnswer(false)}
            >
              <ThumbsDown className="w-5 h-5 mr-2" /> Still Learning
            </Button>
            <Button
              size="lg"
              className="flex-1 max-w-[180px] bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => handleAnswer(true)}
            >
              <ThumbsUp className="w-5 h-5 mr-2" /> Got It!
            </Button>
          </div>
        )}

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mt-6">
          {flashcards.slice(Math.max(0, currentIndex - 4), Math.min(totalCards, currentIndex + 5)).map((_, i) => {
            const idx = Math.max(0, currentIndex - 4) + i;
            return (
              <div key={idx} className={cn("rounded-full transition-all", idx === currentIndex ? "w-4 h-2 bg-primary" : "w-2 h-2 bg-muted")} />
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThumbsUp, ThumbsDown, PlusCircle, CheckCircle, Clock, XCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageTitle } from "@/hooks/usePageTitle";

type CorrectOption = "A" | "B" | "C" | "D";

const STATUS_BADGE: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: "Pending Review", color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30", icon: <Clock className="w-3 h-3" /> },
  approved: { label: "Approved", color: "bg-green-500/20 text-green-300 border-green-500/30", icon: <CheckCircle className="w-3 h-3" /> },
  rejected: { label: "Rejected", color: "bg-red-500/20 text-red-300 border-red-500/30", icon: <XCircle className="w-3 h-3" /> },
};

function SubmitForm({ onSuccess }: { onSuccess: () => void }) {
  const { data: exams } = trpc.exams.list.useQuery(undefined, { staleTime: 10 * 60 * 1000 });
  const [examSlug, setExamSlug] = useState("");
  const [subjectSlug, setSubjectSlug] = useState("");
  const [topicId, setTopicId] = useState<number | null>(null);
  const [form, setForm] = useState({
    question: "", optionA: "", optionB: "", optionC: "", optionD: "",
    correctOption: "A" as CorrectOption, explanation: "",
  });

  const { data: subjects } = trpc.subjects.byExam.useQuery({ examSlug }, { staleTime: 10 * 60 * 1000, enabled: !!examSlug });
  const { data: allTopics } = trpc.topics.listAll.useQuery(undefined, { staleTime: 10 * 60 * 1000 });

  const submit = trpc.communityQuestions.submit.useMutation({
    onSuccess: () => {
      toast.success("Question submitted for review!");
      setForm({ question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", explanation: "" });
      setTopicId(null);
      onSuccess();
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const handleSubmit = () => {
    if (!topicId) return toast.error("Please select a topic");
    if (!form.question.trim() || !form.optionA || !form.optionB || !form.optionC || !form.optionD) {
      return toast.error("Please fill in all fields");
    }
    submit.mutate({ topicId, ...form });
  };

  usePageTitle("Community Questions");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Select onValueChange={setExamSlug}>
          <SelectTrigger className="bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="Select Exam" />
          </SelectTrigger>
          <SelectContent>
            {exams?.map(e => <SelectItem key={e.slug} value={e.slug}>{e.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select onValueChange={(v) => setSubjectSlug(v)} disabled={!examSlug}>
          <SelectTrigger className="bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="Select Subject" />
          </SelectTrigger>
          <SelectContent>
            {subjects?.map(s => <SelectItem key={s.id} value={s.slug ?? String(s.id)}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select onValueChange={(v) => setTopicId(Number(v))} disabled={!subjectSlug}>
          <SelectTrigger className="bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="Select Topic" />
          </SelectTrigger>
          <SelectContent>
            {allTopics?.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Textarea
        placeholder="Write your question here (min. 10 characters)..."
        value={form.question}
        onChange={e => setForm(f => ({ ...f, question: e.target.value }))}
        className="bg-white/5 border-white/10 text-white placeholder:text-white/30 min-h-[80px]"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(["A", "B", "C", "D"] as CorrectOption[]).map(opt => (
          <div key={opt} className="flex items-center gap-2">
            <button
              onClick={() => setForm(f => ({ ...f, correctOption: opt }))}
              className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold border transition-colors ${
                form.correctOption === opt
                  ? "bg-green-500 border-green-500 text-white"
                  : "bg-white/5 border-white/20 text-white/60 hover:border-green-500/50"
              }`}
              title={`Mark ${opt} as correct`}
            >
              {opt}
            </button>
            <Input
              placeholder={`Option ${opt}`}
              value={form[`option${opt}` as keyof typeof form] as string}
              onChange={e => setForm(f => ({ ...f, [`option${opt}`]: e.target.value }))}
              className="bg-white/5 border-white/10 text-white placeholder:text-white/30 text-sm"
            />
          </div>
        ))}
      </div>
      <p className="text-white/30 text-sm">Click the letter circle to mark the correct answer (green = correct)</p>

      <Textarea
        placeholder="Explanation (optional but encouraged)..."
        value={form.explanation}
        onChange={e => setForm(f => ({ ...f, explanation: e.target.value }))}
        className="bg-white/5 border-white/10 text-white placeholder:text-white/30 min-h-[60px]"
      />

      <Button
        onClick={handleSubmit}
        disabled={submit.isPending || !topicId}
        className="bg-violet-600 hover:bg-violet-700 text-white"
      >
        <Send className="w-4 h-4 mr-2" />
        {submit.isPending ? "Submitting..." : "Submit for Review"}
      </Button>
    </div>
  );
}

function QuestionCard({ q, showVote = true }: { q: any; showVote?: boolean }) {
  const utils = trpc.useUtils();
  const vote = trpc.communityQuestions.vote.useMutation({
    onSuccess: () => utils.communityQuestions.list.invalidate(),
    onError: (e) => toast.error(e.message),
  });
  const statusMeta = STATUS_BADGE[q.status] ?? STATUS_BADGE.pending;

  return (
    <Card className="bg-white/5 border-white/10">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-white font-medium text-base leading-relaxed flex-1">{q.question}</p>
          <Badge className={`${statusMeta.color} flex items-center gap-1 text-xs flex-shrink-0`}>
            {statusMeta.icon}{statusMeta.label}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(["A", "B", "C", "D"] as const).map(opt => (
            <div key={opt} className={`text-xs p-2 rounded-lg border ${
              opt === q.correctOption
                ? "bg-green-500/10 border-green-500/30 text-green-300"
                : "bg-white/5 border-white/10 text-white/60"
            }`}>
              <span className="font-bold mr-1">{opt}.</span>{q[`option${opt}`]}
            </div>
          ))}
        </div>
        {q.explanation && (
          <p className="text-white/40 text-sm italic border-l-2 border-white/10 pl-2">{q.explanation}</p>
        )}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2 text-xs text-white/40">
            <span>by <span className="text-white/60">{q.submitterName ?? q.submitterUsername}</span></span>
            <span>·</span>
            <span>{q.topicName}</span>
          </div>
          {showVote && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => vote.mutate({ questionId: q.id, vote: "up" })}
                className="flex items-center gap-1 text-xs text-white/50 hover:text-green-400 transition-colors"
              >
                <ThumbsUp className="w-3.5 h-3.5" />{q.upvotes}
              </button>
              <button
                onClick={() => vote.mutate({ questionId: q.id, vote: "down" })}
                className="flex items-center gap-1 text-xs text-white/50 hover:text-red-400 transition-colors"
              >
                <ThumbsDown className="w-3.5 h-3.5" />{q.downvotes}
              </button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function CommunityQuestionsPage() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [activeTab, setActiveTab] = useState("browse");

  const { data: pendingQs = [], isLoading } = trpc.communityQuestions.list.useQuery({ status: "pending" });
  const { data: approvedQs = [] } = trpc.communityQuestions.list.useQuery({ status: "approved" });
  const { data: mySubmissions = [] } = trpc.communityQuestions.mySubmissions.useQuery(undefined, { enabled: !!user });

  if (isLoading) {
    return (
      <AppLayout>
        <div className="min-h-screen bg-slate-900">
        <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
          <div className="h-8 w-56 bg-muted animate-pulse rounded" />
          {[1,2,3].map(i => <div key={i} className="h-32 bg-muted animate-pulse rounded-xl" />)}
        </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="min-h-screen bg-slate-900">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-display font-bold tracking-tight text-white">Community Questions</h1>
          <p className="text-white/50 text-base mt-1">Submit questions, vote on others, and help build the question bank</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-white/5 border border-white/10 mb-6">
            <TabsTrigger value="browse" className="data-[state=active]:bg-violet-600">Browse</TabsTrigger>
            <TabsTrigger value="submit" className="data-[state=active]:bg-violet-600">Submit</TabsTrigger>
            {user && <TabsTrigger value="mine" className="data-[state=active]:bg-violet-600">My Submissions</TabsTrigger>}
          </TabsList>

          <TabsContent value="browse" className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <h2 className="text-white/70 text-sm font-medium">Pending Review</h2>
              <Badge variant="outline" className="text-xs border-white/20 text-white/40">{pendingQs.length}</Badge>
            </div>
            {pendingQs.length === 0 && (
              <p className="text-white/30 text-base text-center py-8">No pending questions. Be the first to submit one!</p>
            )}
            {pendingQs.map(q => <QuestionCard key={q.id} q={q} />)}

            {approvedQs.length > 0 && (
              <>
                <div className="flex items-center gap-2 mt-6 mb-2">
                  <h2 className="text-white/70 text-sm font-medium">Approved & Promoted</h2>
                  <Badge variant="outline" className="text-xs border-green-500/30 text-green-400">{approvedQs.length}</Badge>
                </div>
                {approvedQs.map(q => <QuestionCard key={q.id} q={q} showVote={false} />)}
              </>
            )}
          </TabsContent>

          <TabsContent value="submit">
            {user ? (
              <Card className="bg-white/5 border-white/10">
                <CardHeader>
                  <CardTitle className="text-white text-lg flex items-center gap-2">
                    <PlusCircle className="w-5 h-5 text-purple-400" />
                    Submit a Question
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SubmitForm onSuccess={() => { setActiveTab("mine"); utils.communityQuestions.mySubmissions.invalidate(); }} />
                </CardContent>
              </Card>
            ) : (
              <Card className="bg-white/5 border-white/10">
                <CardContent className="py-12 text-center">
                  <p className="text-white/60">Sign in to submit questions</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {user && (
            <TabsContent value="mine" className="space-y-3">
              {mySubmissions.length === 0 && (
                <p className="text-white/30 text-base text-center py-8">You haven't submitted any questions yet.</p>
              )}
              {mySubmissions.map(q => (
                <Card key={q.id} className="bg-white/5 border-white/10">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-white text-base flex-1">{q.question}</p>
                      <Badge className={`${STATUS_BADGE[q.status]?.color} flex items-center gap-1 text-xs flex-shrink-0`}>
                        {STATUS_BADGE[q.status]?.icon}{STATUS_BADGE[q.status]?.label}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-xs text-white/40">
                      <span>{q.topicName}</span>
                      <span>·</span>
                      <span className="flex items-center gap-2"><ThumbsUp className="w-3 h-3" />{q.upvotes}</span>
                      <span className="flex items-center gap-2"><ThumbsDown className="w-3 h-3" />{q.downvotes}</span>
                      {q.promotedToOfficial && <Badge className="bg-green-500/20 text-green-300 border-green-500/30 text-xs">Promoted!</Badge>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>
          )}
        </Tabs>
      </div>
      </div>
    </AppLayout>
  );
}

import { Toaster } from "@/components/ui/sonner";
import React from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import ExamPage from "./pages/ExamPage";
import SubjectPage from "./pages/SubjectPage";
import TopicPage from "./pages/TopicPage";
import StudyModePage from "./pages/StudyModePage";
import FlashcardsPage from "./pages/FlashcardsPage";
import QuizPage from "./pages/QuizPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import ProfilePage from "./pages/ProfilePage";
import ChatPage from "./pages/ChatPage";
import BossBattlePage from "./pages/BossBattlePage";
import BattlesPage from "./pages/BattlesPage";
import AdminPage from "./pages/AdminPage";
import PassagesListPage from "./pages/PassagesListPage";
import PassageReaderPage from "./pages/PassageReaderPage";
import PublicProfilePage from "./pages/PublicProfilePage";
import StudyGroupsPage from "./pages/StudyGroupsPage";

import WrappedPage from "./pages/WrappedPage";
import SRSReviewPage from "./pages/SRSReviewPage";
import SharedDeckPage from "./pages/SharedDeckPage";
import CustomDecksPage from "./pages/CustomDecksPage";
import CustomDeckReviewPage from "./pages/CustomDeckReviewPage";
import LearnModePage from "./pages/LearnModePage";
import FlashcardSearchPage from "./pages/FlashcardSearchPage";
import PracticeExamsPage from "./pages/PracticeExamsPage";
import PracticeExamTakePage from "./pages/PracticeExamTakePage";
import TestDayModePage from "./pages/TestDayModePage";
import TestDayResultsPage from "./pages/TestDayResultsPage";
import PracticeExamResultsPage from "./pages/PracticeExamResultsPage";
import ExamComparisonPage from "./pages/ExamComparisonPage";
import StudyPlanPage from "./pages/StudyPlanPage";

import DailyChallengePage from "./pages/DailyChallengePage";
import StudyRoomsPage from "./pages/StudyRoomsPage";
import FeynmanPage from "./pages/FeynmanPage";
import FeynmanDeckPage from "./pages/FeynmanDeckPage";
import ScorePredictorPage from "./pages/ScorePredictorPage";
import FeynmanHomePage from "./pages/FeynmanHomePage";
import MyWhyPage from "./pages/MyWhyPage";
import CalendarPage from "./pages/CalendarPage";
import AIStudyHubPage from "./pages/AIStudyHubPage";
import InterleavedStudyPage from "./pages/InterleavedStudyPage";
import MasteryHeatmapPage from "./pages/MasteryHeatmapPage";

import CustomPracticeTestPage from "./pages/CustomPracticeTestPage";
import LiveArenaPage from "./pages/LiveArenaPage";
import LoginPage from "./pages/LoginPage";
import DueCardNotifier from "./components/DueCardNotifier";
import PageTransition from "./components/PageTransition";
import OnboardingWizard from "./components/OnboardingWizard";
import FirstWinFlow from "./components/FirstWinFlow";
import TrackSwitchModal from "./components/TrackSwitchModal";
import { useAuth } from "./_core/hooks/useAuth";
import { trpc } from "./lib/trpc";
import { useLocation } from "wouter";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import MarketplacePage from "./pages/MarketplacePage";

function ReferralHandler() {
  const { user, loading } = useAuth();
  const completeReferral = trpc.referrals.complete.useMutation();

  React.useEffect(() => {
    // Capture ?ref= from URL and store it
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get("ref");
    if (refCode) {
      localStorage.setItem("pendingReferralCode", refCode);
    }
  }, []);

  React.useEffect(() => {
    // Once user is logged in, process any pending referral
    if (!loading && user) {
      const pendingCode = localStorage.getItem("pendingReferralCode");
      if (pendingCode) {
        localStorage.removeItem("pendingReferralCode");
        completeReferral.mutate({ code: pendingCode });
      }
    }
  }, [user, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const utils = trpc.useUtils();
  const [showOnboarding, setShowOnboarding] = React.useState(false);
  const [showFirstWin, setShowFirstWin] = React.useState(false);
  const [showReOnboarding, setShowReOnboarding] = React.useState(false);
  const [location] = useLocation();

  // Don't show onboarding on auth/public pages
  const isPublicPage = location === "/login" || location === "/" || location === "/forgot-password" || location.startsWith("/reset-password") || location.startsWith("/u/") || location.startsWith("/deck/");

  React.useEffect(() => {
    if (!loading && user && !isPublicPage) {
      if (!(user as any).onboardingCompleted) {
        setShowOnboarding(true);
      } else if ((user as any).needsReOnboarding) {
        setShowReOnboarding(true);
      }
    }
  }, [user, loading, isPublicPage]);

  function handleOnboardingComplete() {
    setShowOnboarding(false);
    // Show the first win flow before going to the dashboard (Peak-End Rule)
    setShowFirstWin(true);
  }

  function handleFirstWinComplete() {
    setShowFirstWin(false);
    utils.auth.me.invalidate();
    utils.studyPlan.getTodayTasks.invalidate();
    utils.studyPlan.getActivePlan.invalidate();
  }

  function handleReOnboardingComplete() {
    setShowReOnboarding(false);
    utils.auth.me.invalidate();
  }

  const newGoal = (user as any)?.studyGoal as string | undefined;

  return (
    <>
      {showOnboarding && !isPublicPage && <OnboardingWizard onComplete={handleOnboardingComplete} />}
      {showFirstWin && !isPublicPage && <FirstWinFlow onComplete={handleFirstWinComplete} />}
      {showReOnboarding && !isPublicPage && newGoal && (
        <TrackSwitchModal
          newGoal={newGoal as "premed_classes" | "mcat_prep" | "med_student_classes" | "step2_prep"}
          onComplete={handleReOnboardingComplete}
        />
      )}
      {children}
    </>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/exam/:examSlug" component={ExamPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug" component={SubjectPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/topic/:topicId" component={TopicPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/topic/:topicId/study" component={StudyModePage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/topic/:topicId/flashcards" component={FlashcardsPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/topic/:topicId/quiz" component={QuizPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/topic/:topicId/passages" component={PassagesListPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/topic/:topicId/passages/:passageIndex" component={PassageReaderPage} />
      <Route path="/leaderboard" component={LeaderboardPage} />
      <Route path="/profile" component={ProfilePage} />
      <Route path="/chat" component={ChatPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/boss-battle" component={BossBattlePage} />
      <Route path="/battles" component={BattlesPage} />
      <Route path="/admin" component={AdminPage} />
      <Route path="/groups" component={StudyGroupsPage} />
      <Route path="/u/:userId" component={PublicProfilePage} />

      <Route path="/practice-test" component={CustomPracticeTestPage} />
      <Route path="/arena" component={LiveArenaPage} />
      <Route path="/wrapped" component={WrappedPage} />
      <Route path="/review" component={SRSReviewPage} />
      <Route path="/deck/:token" component={SharedDeckPage} />
      <Route path="/my-decks" component={CustomDecksPage} />
      <Route path="/community-decks" component={MarketplacePage} />
      <Route path="/decks" component={CustomDecksPage} />
      <Route path="/decks/:deckId/review" component={CustomDeckReviewPage} />
      <Route path="/decks/:deckId/learn" component={LearnModePage} />
      <Route path="/flashcard-search" component={FlashcardSearchPage} />
      <Route path="/practice-exams" component={PracticeExamsPage} />
      <Route path="/practice-exams/:examId/take" component={PracticeExamTakePage} />
      <Route path="/practice-exams/:examId/results" component={PracticeExamResultsPage} />
      <Route path="/practice-exams/:examId/compare" component={ExamComparisonPage} />
      <Route path="/test-day/results/:attemptId" component={TestDayResultsPage} />
      <Route path="/test-day/:examId" component={TestDayModePage} />
      <Route path="/study-plan" component={StudyPlanPage} />
      <Route path="/daily-challenge" component={DailyChallengePage} />
      <Route path="/study-rooms" component={StudyRoomsPage} />
      <Route path="/feynman/deck/:deckId" component={FeynmanDeckPage} />
      <Route path="/feynman/:topicId" component={FeynmanPage} />
      <Route path="/score-predictor" component={ScorePredictorPage} />
      <Route path="/feynman-home" component={FeynmanHomePage} />
      <Route path="/my-why" component={MyWhyPage} />
      <Route path="/calendar" component={CalendarPage} />
      <Route path="/ai-study-hub" component={AIStudyHubPage} />
      <Route path="/exam/:examSlug/subject/:subjectSlug/interleaved" component={InterleavedStudyPage} />
      <Route path="/exam/:examSlug/heatmap" component={MasteryHeatmapPage} />
      <Route path="/forgot-password" component={ForgotPasswordPage} />
      <Route path="/reset-password" component={ResetPasswordPage} />
      <Route path="/login" component={LoginPage} />
      {/* Redirect broken/legacy routes */}
      <Route path="/live-arena">{() => <Redirect to="/arena" />}</Route>
      <Route path="/feynman">{() => <Redirect to="/feynman-home" />}</Route>
      <Route path="/custom-practice">{() => <Redirect to="/practice-test" />}</Route>
      <Route path="/passages">{() => <Redirect to="/exam/mcat" />}</Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <DueCardNotifier />
          <ReferralHandler />
          <OnboardingGate>
            <PageTransition>
              <Router />
            </PageTransition>
          </OnboardingGate>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

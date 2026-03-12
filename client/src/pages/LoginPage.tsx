import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Brain, UserCircle } from "lucide-react";

import { usePageTitle } from "@/hooks/usePageTitle";

export default function LoginPage() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  // Login form state
  const [activeTab, setActiveTab] = useState("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // Register form state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [regError, setRegError] = useState("");

  usePageTitle("Sign In — Studola");

  const loginMutation = trpc.auth.emailLogin.useMutation({
    onSuccess: async () => {
      await utils.auth.me.invalidate();
      navigate("/dashboard");
    },
    onError: (err) => {
      setLoginError(err.message || "Invalid email or password.");
    },
  });

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: async () => {
      await utils.auth.me.invalidate();
      navigate("/dashboard");
    },
    onError: (err) => {
      setRegError(err.message || "Registration failed. Please try again.");
    },
  });

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    if (!loginEmail || !loginPassword) {
      setLoginError("Please enter your email and password.");
      return;
    }
    loginMutation.mutate({ email: loginEmail, password: loginPassword });
  }

  function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegError("");
    if (!regName || !regEmail || !regPassword || !regConfirm) {
      setRegError("Please fill in all fields.");
      return;
    }
    if (regPassword !== regConfirm) {
      setRegError("Passwords do not match.");
      return;
    }
    if (regPassword.length < 8) {
      setRegError("Password must be at least 8 characters.");
      return;
    }
    registerMutation.mutate({ name: regName, email: regEmail, password: regPassword });
  }

  function handleGuestLogin() {
    // Inject a mock guest user into both localStorage and the tRPC query
    // cache. The useAuth hook checks for the localStorage flag and disables
    // the server query, so the app treats the session as authenticated.
    const guestUser = {
      id: 0,
      openId: "guest:demo",
      name: "Guest User",
      email: "guest@studola.app",
      loginMethod: "guest",
      role: "user" as const,
      avatarUrl: null,
      xp: 2450,
      level: 5,
      streakDays: 7,
      lastStudiedAt: new Date(),
      weeklyXp: 820,
      weeklyXpResetAt: null,
      comboCount: 3,
      username: "guest",
      instagramHandle: null,
      twitterHandle: null,
      linkedinHandle: null,
      bio: "Exploring Studola as a guest.",
      profileViews: 0,
      lastActiveAt: new Date(),
      battleWinStreak: 0,
      emailOptIn: false,
      streakBrokenAt: null,
      streakBeforeBreak: 0,
      recoveryCardsReviewed: 0,
      pushSubscription: null,
      examDate: null,
      goalScore: null,
      myWhy: null,
      onboardingCompleted: true,
      tourSeen: true,
      needsReOnboarding: false,
      studyGoal: "mcat_prep" as const,
      srsNotifSentAt: null,
      examAlertSentAt: null,
      notifSrsEnabled: false,
      notifExamEnabled: false,
      notifSrsThreshold: 10,
      notifExamDaysThreshold: 30,
      streakFreezes: 1,
      dailyCardGoal: 20,
      cohortCode: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      passwordHash: null,
    };
    // Persist to localStorage so useAuth can hydrate on subsequent navigations.
    localStorage.setItem("studola_guest_user", JSON.stringify(guestUser));
    // Hydrate the tRPC cache so useAuth sees the guest user immediately
    // without needing a full page reload.
    utils.auth.me.setData(undefined, guestUser as any);
    navigate("/dashboard");
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-white to-violet-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-violet-400 flex items-center justify-center shadow-lg">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <span className="font-display font-800 text-2xl tracking-tight text-foreground">Studola</span>
        </div>

        <Card className="shadow-xl border-0 bg-white/80 dark:bg-card/80 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-center text-xl font-display font-700">{activeTab === "login" ? "Welcome back" : "Create your account"}</CardTitle>
            <p className="text-center text-base text-muted-foreground">{activeTab === "login" ? "Sign in to continue studying" : "Join thousands of med students"}</p>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full" onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="login">Sign In</TabsTrigger>
                <TabsTrigger value="register">Create Account</TabsTrigger>
              </TabsList>

              {/* Login Tab */}
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  {loginError && (
                    <Alert variant="destructive">
                      <AlertDescription>{loginError}</AlertDescription>
                    </Alert>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@example.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password">Password</Label>
                      <a href="/forgot-password" className="text-sm text-muted-foreground hover:text-foreground underline transition-colors">
                        Forgot password?
                      </a>
                    </div>
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full bg-violet-500 hover:bg-violet-600 text-white"
                    disabled={loginMutation.isPending}
                  >
                    {loginMutation.isPending ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Signing in...</>
                    ) : (
                      "Sign In"
                    )}
                  </Button>
                </form>
              </TabsContent>

              {/* Register Tab */}
              <TabsContent value="register">
                <form onSubmit={handleRegister} className="space-y-4">
                  {regError && (
                    <Alert variant="destructive">
                      <AlertDescription>{regError}</AlertDescription>
                    </Alert>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-name">Full Name</Label>
                    <Input
                      id="reg-name"
                      type="text"
                      placeholder="Alex Chen"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-email">Email</Label>
                    <Input
                      id="reg-email"
                      type="email"
                      placeholder="you@example.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-password">Password</Label>
                    <Input
                      id="reg-password"
                      type="password"
                      placeholder="Min. 8 characters"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-confirm">Confirm Password</Label>
                    <Input
                      id="reg-confirm"
                      type="password"
                      placeholder="Re-enter password"
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full bg-violet-500 hover:bg-violet-600 text-white"
                    disabled={registerMutation.isPending}
                  >
                    {registerMutation.isPending ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating account...</>
                    ) : (
                      "Create Account"
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            {/* Divider */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white dark:bg-card px-2 text-muted-foreground">or</span>
              </div>
            </div>

            {/* Continue as Guest */}
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2 text-muted-foreground hover:text-foreground"
              onClick={handleGuestLogin}
            >
              <UserCircle className="w-4 h-4" />
              Continue as Guest
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground mt-4">
          By signing in you agree to our{" "}
          <a href="#" className="underline hover:text-foreground">Terms of Service</a>
          {" "}and{" "}
          <a href="#" className="underline hover:text-foreground">Privacy Policy</a>.
        </p>
      </div>
    </div>
  );
}

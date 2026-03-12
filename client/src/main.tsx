import * as Sentry from "@sentry/react";
import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, httpLink, splitLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import "./index.css";

// ── Sentry: initialize as early as possible ──────────────────────────────────
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    // Capture 100% of sessions in development, 10% in production to keep quota low
    tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1,
    // Record replays only when an error occurs (1% of normal sessions)
    replaysOnErrorSampleRate: 1.0,
    replaysSessionSampleRate: 0.01,
    sendDefaultPii: false, // don't send IP addresses or emails by default
    environment: import.meta.env.DEV ? "development" : "production",
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Cache data for 2 minutes by default — avoids re-fetching on every page mount.
      // Real-time queries (feed, messages, leaderboard) can override with staleTime: 0.
      staleTime: 2 * 60 * 1000,
      // Keep unused data in memory for 5 minutes after last subscriber unmounts.
      gcTime: 5 * 60 * 1000,
      // Don't refetch just because the user switched tabs.
      refetchOnWindowFocus: false,
      // Retry once on failure instead of 3 times.
      retry: 1,
    },
  },
});

// Only redirect to login when a *protected* procedure explicitly rejects with
// UNAUTHED_ERR_MSG. We intentionally skip auth.me because that query is the
// source of truth for session state — its null result is handled by useAuth.
// We also skip the redirect if we're already on /login or if the error is a
// transient network failure (not a TRPCClientError with the exact message).
let redirectScheduled = false;
const redirectToLoginIfUnauthorized = (error: unknown, queryKey?: readonly unknown[]) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;
  if (!isUnauthorized) return;

  // Don't redirect for auth.me — useAuth handles that gracefully.
  const key = queryKey?.[0];
  if (typeof key === "string" && key.includes("auth.me")) return;
  if (Array.isArray(key) && key[0] === "auth" && key[1] === "me") return;

  if (window.location.pathname === "/login") return;

  // Don't redirect in guest mode — guest users have no server session.
  if (localStorage.getItem("studola_guest_user")) return;

  // Debounce: only redirect once per 3 seconds to avoid redirect storms.
  if (redirectScheduled) return;
  redirectScheduled = true;
  setTimeout(() => { redirectScheduled = false; }, 3000);

  window.location.href = "/login";
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectToLoginIfUnauthorized(error, event.query.queryKey);
    // Only log non-auth errors to reduce noise
    if (!(error instanceof TRPCClientError && error.message === UNAUTHED_ERR_MSG)) {
      console.error("[API Query Error]", error);
      // Report non-auth API errors to Sentry
      Sentry.captureException(error, { tags: { type: "trpc_query_error" } });
    }
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    if (!(error instanceof TRPCClientError && error.message === UNAUTHED_ERR_MSG)) {
      console.error("[API Mutation Error]", error);
      // Report non-auth API errors to Sentry
      Sentry.captureException(error, { tags: { type: "trpc_mutation_error" } });
    }
  }
});

const fetchWithCredentials: typeof globalThis.fetch = (input, init) =>
  globalThis.fetch(input, { ...(init ?? {}), credentials: "include" });

// Use a non-batched link for:
// 1. Large file uploads (extractFile, extractVideoLink) — body size limits
// 2. AI generation mutations (generateNotesPart, generateFlashcardsPart,
//    generateQuizPart, generateAll) — must fire as independent requests so
//    they run truly in parallel on the server instead of being processed
//    sequentially inside a single batch.
const AI_GENERATION_PATHS = new Set([
  "ai.extractFile",
  "ai.extractVideoLink",
  "ai.generateNotesPart",
  "ai.generateFlashcardsPart",
  "ai.generateQuizPart",
  "ai.generateAll",
]);

const trpcClient = trpc.createClient({
  links: [
    splitLink({
      condition: (op) =>
        op.type === "mutation" && AI_GENERATION_PATHS.has(op.path),
      true: httpLink({
        url: "/api/trpc",
        transformer: superjson,
        fetch: fetchWithCredentials,
      }),
      false: httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
        fetch: fetchWithCredentials,
      }),
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <Sentry.ErrorBoundary fallback={
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-8 text-center">
      <div>
        <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
        <p className="text-muted-foreground mb-4">This error has been reported automatically. Please refresh the page.</p>
        <button
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
          onClick={() => window.location.reload()}
        >
          Refresh page
        </button>
      </div>
    </div>
  }>
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </trpc.Provider>
  </Sentry.ErrorBoundary>
);

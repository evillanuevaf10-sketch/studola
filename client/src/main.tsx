import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, httpLink, splitLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import "./index.css";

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

const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;

  if (!isUnauthorized) return;

  if (window.location.pathname === "/login") return;
  window.location.href = "/login";
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Query Error]", error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Mutation Error]", error);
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
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);

import { trpc } from "@/lib/trpc";
import { TRPCClientError } from "@trpc/client";
import { useCallback, useEffect, useMemo, useRef } from "react";

// Guest mode: when set in localStorage, the auth query is disabled
// and we use the cached guest user data instead of hitting the server.
const GUEST_KEY = "studola_guest_user";

type UseAuthOptions = {
  redirectOnUnauthenticated?: boolean;
  redirectPath?: string;
};

export function useAuth(options?: UseAuthOptions) {
  const { redirectOnUnauthenticated = false, redirectPath = "/login" } =
    options ?? {};
  const utils = trpc.useUtils();

  const isGuest = Boolean(localStorage.getItem(GUEST_KEY));

  // Hydrate the tRPC cache from localStorage on mount when in guest mode.
  // This ensures the guest user data survives page reloads.
  useEffect(() => {
    if (isGuest) {
      try {
        const guestData = JSON.parse(localStorage.getItem(GUEST_KEY)!);
        if (guestData) {
          utils.auth.me.setData(undefined, guestData);
        }
      } catch {
        // Corrupted data — clear guest mode
        localStorage.removeItem(GUEST_KEY);
      }
    }
  }, [isGuest, utils]);

  const meQuery = trpc.auth.me.useQuery(undefined, {
    // Retry once on failure — transient network errors must not log the user out.
    retry: 1,
    retryDelay: 1500,
    // Cache the session for 5 minutes — avoids re-fetching on every navigation.
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    // Don't refetch just because the user switched tabs or reconnected.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Disable the query entirely when in guest mode — no server call needed.
    enabled: !isGuest,
  });

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.auth.me.setData(undefined, null);
    },
  });

  const logout = useCallback(async () => {
    // If in guest mode, just clear the flag and redirect
    if (localStorage.getItem(GUEST_KEY)) {
      localStorage.removeItem(GUEST_KEY);
      utils.auth.me.setData(undefined, null);
      await utils.auth.me.invalidate();
      return;
    }
    try {
      await logoutMutation.mutateAsync();
    } catch (error: unknown) {
      if (
        error instanceof TRPCClientError &&
        error.data?.code === "UNAUTHORIZED"
      ) {
        return;
      }
      throw error;
    } finally {
      utils.auth.me.setData(undefined, null);
      await utils.auth.me.invalidate();
    }
  }, [logoutMutation, utils]);

  // For guest mode, build state from localStorage directly
  const guestUser = useMemo(() => {
    if (!isGuest) return null;
    try {
      return JSON.parse(localStorage.getItem(GUEST_KEY)!);
    } catch {
      return null;
    }
  }, [isGuest]);

  const state = useMemo(() => {
    const userData = isGuest ? guestUser : (meQuery.data ?? null);
    localStorage.setItem(
      "manus-runtime-user-info",
      JSON.stringify(userData)
    );
    return {
      user: userData,
      // In guest mode, we're never loading.
      loading: isGuest ? false : (meQuery.isLoading || logoutMutation.isPending),
      error: isGuest ? null : (meQuery.error ?? logoutMutation.error ?? null),
      isAuthenticated: Boolean(userData),
    };
  }, [
    isGuest,
    guestUser,
    meQuery.data,
    meQuery.error,
    meQuery.isLoading,
    logoutMutation.error,
    logoutMutation.isPending,
  ]);

  // Track whether we've confirmed the user is NOT logged in after a real fetch
  // (not just a loading state). This prevents redirecting on transient errors.
  const confirmedUnauthenticated = useRef(false);
  useEffect(() => {
    // In guest mode, never confirm unauthenticated
    if (isGuest) {
      confirmedUnauthenticated.current = false;
      return;
    }
    if (meQuery.isSuccess && !meQuery.data) {
      confirmedUnauthenticated.current = true;
    }
    if (meQuery.data) {
      confirmedUnauthenticated.current = false;
    }
  }, [isGuest, meQuery.isSuccess, meQuery.data]);

  useEffect(() => {
    if (!redirectOnUnauthenticated) return;
    if (isGuest) return; // Never redirect in guest mode
    if (meQuery.isLoading || logoutMutation.isPending) return;
    // Only redirect if we have a confirmed successful response that returned null
    // (i.e., the server explicitly said "no session"). Don't redirect on errors.
    if (!confirmedUnauthenticated.current) return;
    if (state.user) return;
    if (typeof window === "undefined") return;
    if (window.location.pathname === redirectPath) return;
    if (window.location.pathname === "/login") return;

    window.location.href = redirectPath;
  }, [
    isGuest,
    redirectOnUnauthenticated,
    redirectPath,
    logoutMutation.isPending,
    meQuery.isLoading,
    meQuery.isSuccess,
    state.user,
  ]);

  return {
    ...state,
    refresh: () => meQuery.refetch(),
    logout,
  };
}

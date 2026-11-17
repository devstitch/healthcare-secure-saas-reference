"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import {
  ApiError,
  clearQueryClient,
  getMe,
  logout,
  resetOnUnauthenticated,
  setOnUnauthenticated,
} from "@/client/api";
import { postSessionLogout, subscribeSessionBroadcast } from "@/client/session-broadcast";
import { subscribeSessionEstablished } from "@/client/session-sync";
import type { SessionStatus, SessionUser } from "@/client/session";
import { IdleSessionWatcher } from "@/components/providers/IdleSessionWatcher";

type SessionContextValue = {
  status: SessionStatus;
  user: SessionUser | null;
  refresh: () => Promise<void>;
  signOut: (opts?: { expired?: boolean; broadcast?: boolean }) => Promise<void>;
  markUnauthenticated: (opts?: { expired?: boolean; broadcast?: boolean }) => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within SessionProvider");
  }
  return ctx;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);
  const loadingRef = useRef(false);

  const markUnauthenticated = useCallback(
    (opts?: { expired?: boolean; broadcast?: boolean }) => {
      setUser(null);
      setStatus("unauthenticated");
      clearQueryClient();
      if (opts?.broadcast !== false) {
        postSessionLogout();
      }
      router.replace(opts?.expired ? "/login?expired=1" : "/login");
    },
    [router],
  );

  const refresh = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      // Bootstrap must not treat missing cookie as session expiry redirect.
      const me = await getMe({ handleUnauthorized: false });
      setUser({ id: me.id, role: me.role, email: me.email });
      setStatus("authenticated");
    } catch (err) {
      setUser(null);
      setStatus("unauthenticated");
      if (!(err instanceof ApiError && err.status === 401)) {
        // Non-401 still leaves UI unauthenticated; guards send user to login.
      }
    } finally {
      loadingRef.current = false;
    }
  }, []);

  /** Idle "Stay signed in" — 401 runs full expiry logout (AC-15/21). */
  const stayAlive = useCallback(async () => {
    const me = await getMe();
    setUser({ id: me.id, role: me.role, email: me.email });
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(
    async (opts?: { expired?: boolean; broadcast?: boolean }) => {
      try {
        await logout();
      } catch {
        // Fail closed — still clear client state.
      }
      markUnauthenticated({
        expired: opts?.expired,
        broadcast: opts?.broadcast !== false,
      });
    },
    [markUnauthenticated],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    return subscribeSessionEstablished((next) => {
      flushSync(() => {
        setUser(next);
        setStatus("authenticated");
      });
    });
  }, []);

  useEffect(() => {
    setOnUnauthenticated(() => {
      markUnauthenticated({ expired: true, broadcast: true });
    });
    return () => {
      resetOnUnauthenticated();
    };
  }, [markUnauthenticated]);

  useEffect(() => {
    return subscribeSessionBroadcast(() => {
      setUser(null);
      setStatus("unauthenticated");
      clearQueryClient();
      router.replace("/login");
    });
  }, [router]);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      user,
      refresh,
      signOut,
      markUnauthenticated,
    }),
    [status, user, refresh, signOut, markUnauthenticated],
  );

  return (
    <SessionContext.Provider value={value}>
      {children}
      {status === "authenticated" ? (
        <IdleSessionWatcher
          onStaySignedIn={stayAlive}
          onExpire={() => markUnauthenticated({ expired: true })}
          onSignOut={() => signOut({ broadcast: true })}
        />
      ) : null}
    </SessionContext.Provider>
  );
}

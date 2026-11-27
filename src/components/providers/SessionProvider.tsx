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
  sessionFromMe,
  setOnUnauthenticated,
} from "@/client/api";
import { postSessionLogout, subscribeSessionBroadcast } from "@/client/session-broadcast";
import { subscribeSessionEstablished } from "@/client/session-sync";
import {
  idleTimersForRole,
  isWorkforceSessionRole,
  type SessionStatus,
  type SessionUser,
} from "@/client/session";
import { IdleSessionWatcher } from "@/components/providers/IdleSessionWatcher";
import { PrivacyBlurWatcher } from "@/components/providers/PrivacyBlurWatcher";
import { loginRedirectUrl } from "@/shared/security/safe-next-path";

function clientLoginRedirect(expired?: boolean): string {
  const next =
    typeof window !== "undefined"
      ? window.location.pathname
      : null;
  return loginRedirectUrl({ expired, next });
}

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

export function SessionProvider({
  children,
  initialUser,
}: {
  children: ReactNode;
  /**
   * Session resolved on the server by the root layout. `null` = signed out, `undefined` = unknown
   * (then the provider asks /api/me once, e.g. in component tests).
   */
  initialUser?: SessionUser | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>(() =>
    initialUser === undefined ? "loading" : initialUser ? "authenticated" : "unauthenticated",
  );
  const [user, setUser] = useState<SessionUser | null>(initialUser ?? null);
  const knownAtMount = useRef(initialUser !== undefined);
  const loadingRef = useRef(false);

  const markUnauthenticated = useCallback(
    (opts?: { expired?: boolean; broadcast?: boolean }) => {
      // Flush so landing/header avatar drops before navigation.
      flushSync(() => {
        setUser(null);
        setStatus("unauthenticated");
      });
      clearQueryClient();
      if (opts?.broadcast !== false) {
        postSessionLogout();
      }
      router.replace(clientLoginRedirect(opts?.expired));
      // Drop any RSC payload that still thought the user was signed in.
      router.refresh();
    },
    [router],
  );

  const refresh = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      // Bootstrap must not treat missing cookie as session expiry redirect.
      const me = await getMe({ handleUnauthorized: false });
      setUser(sessionFromMe(me));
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
    setUser(sessionFromMe(me));
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(
    async (opts?: { expired?: boolean; broadcast?: boolean }) => {
      // Clear UI first so the avatar cannot linger while /logout is in flight.
      flushSync(() => {
        setUser(null);
        setStatus("unauthenticated");
      });
      clearQueryClient();
      try {
        await logout();
      } catch {
        // Fail closed — cookie may already be gone; still finish redirect.
      }
      if (opts?.broadcast !== false) {
        postSessionLogout();
      }
      // Voluntary sign-out → plain /login; expiry keeps deep-link `next` (F-17).
      router.replace(
        opts?.expired ? clientLoginRedirect(true) : "/login",
      );
      router.refresh();
    },
    [router],
  );

  useEffect(() => {
    // The server already told us who is signed in; only probe /api/me when it did not.
    if (knownAtMount.current) return;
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

  const idleTimers =
    status === "authenticated" && user
      ? idleTimersForRole(user.role, user.idleTimeoutSeconds)
      : null;
  const staffPrivacyBlur =
    status === "authenticated" && user ? isWorkforceSessionRole(user.role) : false;

  return (
    <SessionContext.Provider value={value}>
      {children}
      {status === "authenticated" && idleTimers ? (
        <IdleSessionWatcher
          warnMs={idleTimers.warnMs}
          expireMs={idleTimers.expireMs}
          onStaySignedIn={stayAlive}
          onExpire={() => markUnauthenticated({ expired: true })}
          onSignOut={() => signOut({ broadcast: true })}
        />
      ) : null}
      {status === "authenticated" ? (
        <PrivacyBlurWatcher enabled={staffPrivacyBlur} />
      ) : null}
    </SessionContext.Provider>
  );
}

import type { SessionUser } from "@/client/session";

/**
 * Same-tab signal that a session cookie was just established.
 * BroadcastChannel does not deliver to the tab that posted, so login
 * cannot use the cross-tab channel to update SessionProvider.
 */
type Listener = (user: SessionUser) => void;

const listeners = new Set<Listener>();

export function publishSessionEstablished(user: SessionUser): void {
  for (const listener of listeners) listener(user);
}

export function subscribeSessionEstablished(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

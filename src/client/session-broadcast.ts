/**
 * Cross-tab session signals only — never put tokens, PII, or cookies in messages.
 */
export const SESSION_CHANNEL_NAME = "secureflow-session";

export type SessionBroadcastMessage = { type: "logout" };

type Listener = (message: SessionBroadcastMessage) => void;

let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!channel) channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
  return channel;
}

export function postSessionLogout(): void {
  getChannel()?.postMessage({ type: "logout" } satisfies SessionBroadcastMessage);
}

export function subscribeSessionBroadcast(listener: Listener): () => void {
  const ch = getChannel();
  if (!ch) return () => undefined;

  const onMessage = (event: MessageEvent<SessionBroadcastMessage>) => {
    const data = event.data;
    if (data && data.type === "logout") listener(data);
  };
  ch.addEventListener("message", onMessage);
  return () => ch.removeEventListener("message", onMessage);
}

/** Test helper — close the shared channel between cases. */
export function __resetSessionBroadcastForTests(): void {
  channel?.close();
  channel = null;
}

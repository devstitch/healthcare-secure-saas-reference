// Browser API client — owned by the UI workstream.
export { loadPublicConfig, publicConfig, type PublicConfig } from "./config";
export * from "./api";
export {
  homeForRole,
  idleTimersForRole,
  idleTimersFromSeconds,
  isWorkforceSessionRole,
  roleBadgeLabel,
  IDLE_EXPIRE_MS,
  IDLE_WARN_MS,
  PRIVACY_BLUR_MS,
  STAFF_IDLE_EXPIRE_MS,
  STAFF_IDLE_WARN_MS,
  type SessionRole,
  type SessionStatus,
  type SessionUser,
} from "./session";
export {
  __resetSessionBroadcastForTests,
  postSessionLogout,
  SESSION_CHANNEL_NAME,
  subscribeSessionBroadcast,
} from "./session-broadcast";

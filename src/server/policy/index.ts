import "server-only";

// loadAuthorizedCase / scoped lists — implemented in J11.
export * from "./types";
export { can } from "./can";
export {
  TRANSITIONS,
  allowedTransitionsFor,
  canTransition,
  type TransitionDecision,
  type TransitionRule,
  type TransitionScope,
} from "./transitions";
export { allowedActionsFor, type AllowedAction } from "./allowed-actions";

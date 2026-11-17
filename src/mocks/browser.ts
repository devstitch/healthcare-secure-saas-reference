import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

/**
 * Browser MSW worker — available for local UI prototyping only.
 * H15: the running app talks to the real API (docker compose / CI).
 * Unit/web Vitest tests use fetch stubs or the node MSW server, not this worker.
 */
export const worker = setupWorker(...handlers);

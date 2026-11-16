import { QueryClient } from "@tanstack/react-query";

let singleton: QueryClient | null = null;

/** App QueryClient — never persist to localStorage/sessionStorage/IndexedDB. */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
        // Reveal and other sensitive mutations must not linger (H3 / DF-5).
        gcTime: 0,
      },
    },
  });
}

export function getQueryClient(): QueryClient {
  if (!singleton) singleton = createAppQueryClient();
  return singleton;
}

export function setAppQueryClient(client: QueryClient): void {
  singleton = client;
}

export function clearQueryClient(): void {
  getQueryClient().clear();
}

/** Test helper — reset the singleton between cases. */
export function __setQueryClientForTests(client: QueryClient | null): void {
  singleton = client;
}

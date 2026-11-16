"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export type AppErrorFallbackProps = {
  requestId: string;
  /** Never render stack or raw error message with PII. */
  onReset?: () => void;
};

export function AppErrorFallback({ requestId, onReset }: AppErrorFallbackProps) {
  const [copied, setCopied] = useState(false);

  async function copyRequestId() {
    try {
      await navigator.clipboard.writeText(requestId);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        Please try again. If it keeps happening, share the request ID with support.
      </p>
      <p className="font-mono text-sm" data-testid="error-request-id">
        Request ID: {requestId}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="outline" onClick={() => void copyRequestId()}>
          {copied ? "Copied" : "Copy request ID"}
        </Button>
        {onReset ? (
          <Button type="button" onClick={onReset}>
            Try again
          </Button>
        ) : null}
      </div>
    </main>
  );
}

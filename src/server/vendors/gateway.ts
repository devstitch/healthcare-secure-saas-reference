import "server-only";

/**
 * ONLY module allowed to make outbound HTTP calls to vendors (R23 / J28).
 * Storage S3 SDK is separate under src/server/storage.
 */
import { getEnv } from "@/server/config/env";
import { VendorDisabledError } from "@/server/http/errors";
import { mockSummarise, type MinimisedIntake } from "@/server/vendors/ai-mock";

export async function callAiSummary(payload: MinimisedIntake): Promise<string> {
  const env = getEnv();
  if (!env.VENDOR_AI_ENABLED) {
    throw new VendorDisabledError();
  }
  if (!env.VENDOR_AI_BAA_REFERENCE || env.VENDOR_AI_BAA_REFERENCE.trim() === "") {
    throw new VendorDisabledError("BAA reference required");
  }

  if (env.VENDOR_AI_ADAPTER === "mock") {
    return mockSummarise(payload);
  }

  const base = env.VENDOR_AI_BASE_URL;
  if (!base || !base.startsWith("https://")) {
    throw new VendorDisabledError("invalid vendor URL");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/v1/summarise`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.VENDOR_AI_API_KEY ?? ""}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error("vendor_http_error");
    const data = (await res.json()) as { summary?: string };
    const text = String(data.summary ?? "")
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .slice(0, 2000);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

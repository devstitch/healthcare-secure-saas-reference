import "server-only";

import { createHash } from "node:crypto";
import { UnsupportedMediaError, PayloadTooLargeError, ValidationFailedError } from "@/server/http/errors";

const MAX_BYTES = 10 * 1024 * 1024;

type MagicRule = { mime: string; check: (b: Buffer) => boolean };

const MAGIC = new Map<string, MagicRule>([
  [
    "pdf",
    {
      mime: "application/pdf",
      check: (b) => b.subarray(0, 5).toString("utf8") === "%PDF-",
    },
  ],
  [
    "jpg",
    {
      mime: "image/jpeg",
      check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    },
  ],
  [
    "jpeg",
    {
      mime: "image/jpeg",
      check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    },
  ],
  [
    "png",
    {
      mime: "image/png",
      check: (b) =>
        b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
    },
  ],
]);

export function sanitiseFilename(name: string): string {
  const base = name.replace(/\\/g, "/").split("/").pop() ?? "file";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  return cleaned.length ? cleaned : "file";
}

export function inspectFile(file: {
  name: string;
  buffer: Buffer;
}): { mimeType: string; sha256: string; originalNameSanitised: string; ext: string } {
  if (file.buffer.byteLength > MAX_BYTES) {
    throw new PayloadTooLargeError();
  }
  const sanitised = sanitiseFilename(file.name);
  const ext = (sanitised.split(".").pop() ?? "").toLowerCase();
  const rule = MAGIC.get(ext);
  if (!rule) {
    throw new UnsupportedMediaError();
  }
  if (!rule.check(file.buffer)) {
    throw new UnsupportedMediaError();
  }
  // Reject HTML/SVG disguised content
  const head = file.buffer.subarray(0, 256).toString("utf8").toLowerCase();
  if (head.includes("<svg") || head.includes("<html") || head.includes("<script")) {
    throw new UnsupportedMediaError();
  }
  if (!sanitised.includes(".")) {
    throw new ValidationFailedError([{ path: "file", issue: "missing_extension" }]);
  }
  return {
    mimeType: rule.mime,
    sha256: createHash("sha256").update(file.buffer).digest("hex"),
    originalNameSanitised: sanitised,
    ext,
  };
}

import "server-only";

import { createHash } from "node:crypto";
import { UnsupportedMediaError, PayloadTooLargeError, ValidationFailedError } from "@/server/http/errors";

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
export const CLINICAL_MAX_BYTES = 20 * 1024 * 1024;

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

/** Strip JPEG APP1 (EXIF) segments; leave other formats unchanged. */
export function stripExif(buffer: Buffer, mimeType: string): Buffer {
  if (mimeType !== "image/jpeg") return buffer;
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return buffer;
  const out: number[] = [0xff, 0xd8];
  let i = 2;
  while (i + 3 < buffer.length) {
    if (buffer.readUInt8(i) !== 0xff) {
      out.push(...buffer.subarray(i));
      break;
    }
    const marker = buffer.readUInt8(i + 1);
    if (marker === 0xda) {
      out.push(...buffer.subarray(i));
      break;
    }
    const len = (buffer.readUInt8(i + 2) << 8) | buffer.readUInt8(i + 3);
    const next = i + 2 + len;
    if (marker === 0xe1) {
      i = next;
      continue;
    }
    out.push(...buffer.subarray(i, next));
    i = next;
  }
  return Buffer.from(out);
}

export function inspectFile(
  file: { name: string; buffer: Buffer },
  opts?: { maxBytes?: number },
): { mimeType: string; sha256: string; originalNameSanitised: string; ext: string } {
  const maxBytes = opts?.maxBytes ?? DEFAULT_MAX_BYTES;
  if (file.buffer.byteLength > maxBytes) {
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

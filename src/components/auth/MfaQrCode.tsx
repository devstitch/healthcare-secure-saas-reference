"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * Local QR for otpauth URI — no external QR service (H17-T2).
 */
export function MfaQrCode({ otpauthUri }: { otpauthUri: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    void QRCode.toDataURL(otpauthUri, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 200,
      color: { dark: "#171b26", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [otpauthUri]);

  if (failed) {
    return (
      <p className="text-sm text-[var(--sf-muted,#5b6475)]" role="status">
        QR unavailable — use the manual key below.
      </p>
    );
  }

  if (!dataUrl) {
    return (
      <p className="text-sm text-[var(--sf-muted,#5b6475)]" role="status">
        Generating QR…
      </p>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- local data: URL, not remote
    <img
      src={dataUrl}
      alt="Authenticator QR code"
      width={200}
      height={200}
      className="rounded-lg border border-[var(--sf-border,#e5e7eb)] bg-white p-2"
      data-testid="mfa-qr"
    />
  );
}

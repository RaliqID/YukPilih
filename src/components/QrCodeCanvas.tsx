"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrCodeCanvas({
  value,
  size = 240,
  label = "Kode QR untuk bergabung ke jajak pendapat",
}: {
  value: string;
  size?: number;
  label?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!value) return;

    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("[QrCodeCanvas] Gagal membuat QR:", err);
          setError("Gagal menghasilkan QR Code.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (error) {
    return (
      <div className="flex h-48 w-48 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 p-4 text-center text-xs text-slate-300">
        {error}
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        className="animate-pulse rounded-xl bg-slate-200"
        style={{ width: size, height: size }}
        aria-label="Menyiapkan kode QR"
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={label}
      className="rounded-xl border-4 border-white bg-white shadow-sm"
    />
  );
}

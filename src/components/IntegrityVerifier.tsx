"use client";

import { useState } from "react";
import { CheckCircle2, FileSearch, Link2, ShieldAlert, ShieldCheck } from "lucide-react";
import { OfficialSealSvg } from "@/components/EditorialIllustrations";
import { playBallotSuccessChord } from "@/lib/sound";
import { formatDateTime } from "@/lib/format";
import type { AuditChainVerification, ReceiptVerificationDTO } from "@/lib/types";

export function IntegrityVerifier({
  slug,
  initialHeadHash,
  totalVotes = 0,
}: {
  slug: string;
  initialHeadHash: string | null;
  totalVotes?: number;
}) {
  const [audit, setAudit] = useState<AuditChainVerification | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [receiptCode, setReceiptCode] = useState("");
  const [receiptResult, setReceiptResult] = useState<ReceiptVerificationDTO | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  async function runAudit() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/polls/${encodeURIComponent(slug)}/verify-integrity`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        data?: AuditChainVerification;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Gagal memverifikasi rantai audit.");
        return;
      }
      setAudit(json.data);
      if (json.data.valid) playBallotSuccessChord();
    } catch {
      setError("Koneksi terputus saat memeriksa rantai hash.");
    } finally {
      setIsLoading(false);
    }
  }

  async function checkReceipt(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = receiptCode.trim();
    if (cleaned.length === 0) return;
    setReceiptLoading(true);
    setReceiptError(null);
    setReceiptResult(null);
    try {
      const res = await fetch(
        `/api/v1/polls/${encodeURIComponent(slug)}/receipts/${encodeURIComponent(cleaned)}`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as {
        data?: ReceiptVerificationDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setReceiptError(json.error?.message ?? "Gagal memeriksa struk suara.");
        return;
      }
      setReceiptResult(json.data);
    } catch {
      setReceiptError("Koneksi terputus saat mencari kode struk.");
    } finally {
      setReceiptLoading(false);
    }
  }

  const chainLabels =
    totalVotes > 0
      ? ["GENESIS", "Blok #1", "Blok #2", "...", `Head #${totalVotes}`]
      : ["GENESIS"];

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#141413]">
              <ShieldCheck className="h-4 w-4 text-[#1b4d3e]" aria-hidden="true" />
              Audit Integritas Rantai SHA-256
            </h3>
            <p className="mt-1 text-xs text-[#57534e]">
              Hitung ulang seluruh tautan hash dari GENESIS hingga suara terakhir untuk memastikan database utuh.
            </p>
          </div>
          <button
            type="button"
            onClick={runAudit}
            disabled={isLoading}
            className="no-print btn-tactile focus-ring inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#1b4d3e] px-3.5 py-2 text-xs font-semibold text-[#fffdf9] hover:bg-[#133a2e] disabled:opacity-60"
          >
            {isLoading ? "Memeriksa..." : "Jalankan Audit"}
          </button>
        </div>

        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          {chainLabels.map((label, idx) => (
            <div key={label} className="flex items-center gap-1.5">
              <span
                className={`font-mono-code rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  audit
                    ? audit.valid
                      ? "border-[#1b4d3e]/35 bg-[#e6f0ec] text-[#133a2e]"
                      : "border-[#9f1239]/35 bg-[#fdf2f4] text-[#9f1239]"
                    : "border-[#e5e0d5] bg-[#f6f4ef] text-[#57534e]"
                }`}
              >
                {label}
              </span>
              {idx < chainLabels.length - 1 && (
                <Link2 className="h-3.5 w-3.5 shrink-0 text-[#a8a29e]" aria-hidden="true" />
              )}
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-xl border border-[#e5e0d5] bg-[#f6f4ef] px-3.5 py-2.5 text-xs">
          <span className="text-[#78716c]">Head Digest: </span>
          <code className="font-mono-code break-all font-semibold text-[#141413]">
            {initialHeadHash ?? "Belum ada suara masuk (empty)"}
          </code>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-[#9f1239]">
            {error}
          </p>
        )}

        {isLoading ? (
          <div className="mt-4 h-16 animate-pulse rounded-xl bg-[#eeebe3]" />
        ) : audit ? (
          <output
            className={`mt-4 block rounded-xl border p-3.5 text-xs ${
              audit.valid
                ? "border-[#1b4d3e]/30 bg-[#e6f0ec] text-[#133a2e]"
                : "border-[#9f1239]/30 bg-[#fdf2f4] text-[#881337]"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {audit.valid ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1b4d3e]" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9f1239]" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  <p className="font-bold">
                    {audit.valid
                      ? `TERVERIFIKASI UTUH — ${audit.totalChecked} suara cocok 100% dengan rantai SHA-256.`
                      : `PERINGATAN INTEGRITAS — Ketidaksesuaian terdeteksi pada suara #${audit.brokenAtSequence}`}
                  </p>
                  {audit.reason && <p>{audit.reason}</p>}
                  <p className="text-[11px] opacity-80">
                    Diaudit pada {formatDateTime(audit.verifiedAt)}
                  </p>
                </div>
              </div>
              <div className="hidden sm:block">
                <OfficialSealSvg valid={audit.valid} />
              </div>
            </div>
          </output>
        ) : (
          <p className="mt-3 text-xs text-[#78716c]">
            Klik &ldquo;Jalankan Audit&rdquo; untuk menguji integritas seluruh suara secara langsung.
          </p>
        )}
      </div>

      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#141413]">
          <FileSearch className="h-4 w-4 text-[#b86b29]" aria-hidden="true" />
          Cek Struk Verifikasi Pemilih (Anonim)
        </h3>
        <p className="mt-1 text-xs text-[#57534e]">
          Masukkan kode struk <code className="font-mono-code font-semibold">YP-XXXX-XXXX</code> untuk memastikan suara Anda masuk ke rantai resmi tanpa membuka pilihan Anda.
        </p>

        <form onSubmit={checkReceipt} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="receipt-lookup-input" className="sr-only">
            Kode Struk Verifikasi
          </label>
          <input
            id="receipt-lookup-input"
            type="text"
            value={receiptCode}
            onChange={(e) => setReceiptCode(e.target.value.toUpperCase())}
            placeholder="YP-XXXX-XXXX"
            className="focus-ring font-mono-code min-h-11 flex-1 rounded-lg border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-sm uppercase tracking-wider text-[#141413]"
          />
          <button
            type="submit"
            disabled={receiptLoading || receiptCode.trim().length === 0}
            className="btn-tactile focus-ring inline-flex min-h-11 items-center justify-center rounded-lg bg-[#141413] px-4 text-xs font-semibold text-[#fffdf9] hover:bg-[#292825] disabled:opacity-45"
          >
            {receiptLoading ? "Mencari..." : "Cek Struk"}
          </button>
        </form>

        {receiptError && (
          <p role="alert" className="mt-3 text-xs font-medium text-[#9f1239]">
            {receiptError}
          </p>
        )}

        {receiptResult && (
          <output
            className={`mt-4 block rounded-xl border p-3.5 text-xs ${
              receiptResult.found
                ? "border-[#1b4d3e]/30 bg-[#e6f0ec] text-[#133a2e]"
                : "border-[#b86b29]/30 bg-[#f7efe5] text-[#8a4c16]"
            }`}
          >
            {receiptResult.found ? (
              <div className="space-y-1">
                <p className="font-bold">
                  Struk {receiptResult.receiptCode} TERCATAT (Urutan suara #{receiptResult.sequenceNumber})
                </p>
                <p>Waktu masuk: {formatDateTime(receiptResult.recordedAt)}</p>
                <p>
                  Prefix Hash: <code className="font-mono-code">{receiptResult.currHashPrefix}…</code> ·{" "}
                  Rantai: {receiptResult.chainIntact ? "Utuh" : "Terdeteksi perubahan"}
                </p>
              </div>
            ) : (
              <p className="font-semibold">
                Struk {receiptResult.receiptCode} tidak ditemukan pada jajak pendapat ini.
              </p>
            )}
          </output>
        )}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Copy,
  Download,
  KeyRound,
  MonitorPlay,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  AccessModeBadge,
  PollStatusBadge,
  VotingTypeBadge,
} from "@/components/StatusBadge";
import {
  EmptyStatePanel,
  ErrorStatePanel,
  PollCardSkeleton,
} from "@/components/PollStateViews";
import { formatNumber, formatPin, STATUS_LABELS } from "@/lib/format";
import { getAllowedNextStatuses } from "@/lib/state-machine";
import type { PollStatus, PollSummaryDTO, PublicUser } from "@/lib/types";

interface TokenRow {
  id: string;
  codePrefix: string;
  segmentLabel: string | null;
  usedAt: string | null;
  createdAt: string;
}

export default function DashboardPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [polls, setPolls] = useState<PollSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [tokenPoll, setTokenPoll] = useState<PollSummaryDTO | null>(null);
  const [tokenList, setTokenList] = useState<TokenRow[]>([]);
  const [freshCodes, setFreshCodes] = useState<Array<{ code: string; segmentLabel: string | null }>>([]);
  const [tokenCount, setTokenCount] = useState(10);
  const [tokenSegment, setTokenSegment] = useState("");
  const [tokenBusy, setTokenBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PollSummaryDTO | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  const loadDashboard = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const meRes = await fetch("/api/v1/auth/me", { cache: "no-store" });
      const meJson = (await meRes.json()) as { data?: { user: PublicUser | null } };
      const currentUser = meJson.data?.user ?? null;
      setUser(currentUser);
      setAuthChecked(true);

      if (!currentUser) {
        setLoading(false);
        return;
      }

      const query = currentUser.role === "ADMIN" ? "mine=true&all=true" : "mine=true";
      const res = await fetch(`/api/v1/polls?${query}`, { cache: "no-store" });
      const json = (await res.json()) as {
        data?: { items: PollSummaryDTO[] };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Gagal memuat daftar polling Anda.");
        return;
      }
      setPolls(json.data.items);
    } catch {
      setError("Koneksi server terputus.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await loadDashboard(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  async function handleStatusTransition(poll: PollSummaryDTO, nextStatus: PollStatus) {
    setActionMsg(null);
    try {
      const res = await fetch(`/api/v1/polls/${encodeURIComponent(poll.slug)}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setError(json.error?.message ?? "Gagal mengubah status polling.");
        return;
      }
      setActionMsg(`Status "${poll.title}" diperbarui menjadi ${STATUS_LABELS[nextStatus]}.`);
      loadDashboard(false);
    } catch {
      setError("Gagal terhubung ke server saat memperbarui status.");
    }
  }

  async function openTokenDrawer(poll: PollSummaryDTO) {
    setTokenPoll(poll);
    setFreshCodes([]);
    setTokenBusy(true);
    try {
      const res = await fetch(`/api/v1/polls/${encodeURIComponent(poll.slug)}/tokens`, {
        cache: "no-store",
      });
      const json = (await res.json()) as { data?: { tokens: TokenRow[] } };
      setTokenList(json.data?.tokens ?? []);
    } catch (err) {
      console.error("[Dashboard] Gagal memuat token:", err);
    } finally {
      setTokenBusy(false);
    }
  }

  async function handleGenerateTokens(e: React.FormEvent) {
    e.preventDefault();
    if (!tokenPoll) return;
    setTokenBusy(true);
    try {
      const res = await fetch(`/api/v1/polls/${encodeURIComponent(tokenPoll.slug)}/tokens`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          count: Number(tokenCount),
          segmentLabel: tokenSegment.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        data?: { tokens: Array<{ code: string; segmentLabel: string | null }> };
      };
      if (res.ok && json.data) {
        setFreshCodes(json.data.tokens);
        const listRes = await fetch(`/api/v1/polls/${encodeURIComponent(tokenPoll.slug)}/tokens`, {
          cache: "no-store",
        });
        const listJson = (await listRes.json()) as { data?: { tokens: TokenRow[] } };
        setTokenList(listJson.data?.tokens ?? []);
      }
    } finally {
      setTokenBusy(false);
    }
  }

  function downloadFreshTokensCsv() {
    if (!tokenPoll || freshCodes.length === 0) return;
    const rows = [
      "Kode Token,Kelompok,Polling,PIN",
      ...freshCodes.map(
        (t) => `"${t.code}","${t.segmentLabel ?? ""}","${tokenPoll.title.replace(/"/g, '""')}","${tokenPoll.joinPin}"`,
      ),
    ];
    const blob = new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `token-${tokenPoll.slug}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function confirmDeletePoll() {
    if (!deleteTarget || deleteConfirmText !== deleteTarget.joinPin) return;
    try {
      const res = await fetch(`/api/v1/polls/${encodeURIComponent(deleteTarget.slug)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setActionMsg(`Polling "${deleteTarget.title}" berhasil dihapus permanen.`);
        setDeleteTarget(null);
        setDeleteConfirmText("");
        loadDashboard(false);
      }
    } catch {
      setError("Gagal menghapus polling.");
    }
  }

  if (!authChecked || loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <div className="h-8 w-56 animate-pulse rounded bg-[#e5e0d5]" />
        <PollCardSkeleton count={3} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 text-center">
        <div className="surface-card rounded-3xl p-8">
          <h1 className="font-editorial text-2xl font-bold text-[#141413]">Studio Kreator Memerlukan Login</h1>
          <p className="mt-2 text-sm text-[#57534e]">
            Masuk dengan akun panitia atau kreator untuk mengelola jajak pendapat, token undangan, dan ekspor data.
          </p>
          <Link
            href="/login?next=/dashboard"
            className="btn-tactile focus-ring mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#141413] px-6 text-sm font-semibold text-[#fffdf9] hover:bg-[#292825]"
          >
            Masuk ke Studio
          </Link>
        </div>
      </div>
    );
  }

  const totalVotesAll = polls.reduce((sum, p) => sum + p.totalVotes, 0);
  const activeCount = polls.filter((p) => p.status === "ACTIVE").length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-code text-[11px] font-semibold tracking-wider text-[#b86b29] uppercase">
            {user.role === "ADMIN" ? "Panel Panitia Admin (Semua Polling)" : "Studio Kreator"}
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-bold text-[#141413] sm:text-3xl">
            Kelola Jajak Pendapat — {user.name}
          </h1>
        </div>
        <Link
          href="/create"
          className="btn-tactile focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#141413] px-4 text-sm font-semibold text-[#fffdf9] hover:bg-[#292825]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Polling Baru
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[#78716c]">Total Polling Dikelola</p>
          <p className="font-mono-code mt-1 text-2xl font-extrabold text-[#141413] tabular">
            {formatNumber(polls.length)}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[#78716c]">Polling Sedang Aktif</p>
          <p className="font-mono-code mt-1 text-2xl font-extrabold text-[#1b4d3e] tabular">
            {formatNumber(activeCount)}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[#78716c]">Akumulasi Suara Masuk</p>
          <p className="font-mono-code mt-1 text-2xl font-extrabold text-[#b86b29] tabular">
            {formatNumber(totalVotesAll)}
          </p>
        </div>
      </section>

      {actionMsg && (
        <output className="block rounded-xl border border-[#1b4d3e]/30 bg-[#e6f0ec] px-4 py-3 text-xs font-semibold text-[#133a2e]">
          {actionMsg}
        </output>
      )}
      {error && <ErrorStatePanel message={error} onRetry={() => loadDashboard(true)} />}

      {polls.length === 0 ? (
        <EmptyStatePanel
          title="Belum ada polling di studio Anda"
          description="Buat jajak pendapat pertama Anda dengan dukungan Ranked-Choice (IRV), Token Sekali Pakai, dan Live Projector."
          actionLabel="Buat Polling Sekarang"
          onAction={() => {
            window.location.href = "/create";
          }}
        />
      ) : (
        <div className="space-y-4">
          {polls.map((poll) => {
            const nextStatuses = getAllowedNextStatuses(poll.status);
            return (
              <article key={poll.id} className="surface-card rounded-2xl p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PollStatusBadge status={poll.status} />
                      <VotingTypeBadge type={poll.votingType} />
                      <AccessModeBadge mode={poll.accessMode} />
                      <span className="font-mono-code rounded-md border border-[#e5e0d5] bg-[#f6f4ef] px-2 py-0.5 text-xs font-bold text-[#141413] tabular">
                        PIN {formatPin(poll.joinPin)}
                      </span>
                    </div>
                    <h2 className="font-editorial text-lg font-bold text-[#141413]">
                      <Link href={`/p/${poll.slug}`} className="hover:text-[#1b4d3e]">
                        {poll.title}
                      </Link>
                    </h2>
                    <p className="text-xs text-[#57534e] tabular">
                      {formatNumber(poll.totalVotes)} / {formatNumber(poll.quorumTarget)} kuorum ·{" "}
                      {poll.optionCount} opsi · Oleh {poll.creatorName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/p/${poll.slug}/results`}
                      className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-semibold text-[#141413] hover:bg-[#f6f4ef]"
                    >
                      <BarChart3 className="h-3.5 w-3.5 text-[#1b4d3e]" aria-hidden="true" />
                      Analitik
                    </Link>
                    <Link
                      href={`/p/${poll.slug}/present`}
                      className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-semibold text-[#141413] hover:bg-[#f6f4ef]"
                    >
                      <MonitorPlay className="h-3.5 w-3.5 text-[#b86b29]" aria-hidden="true" />
                      Proyektor
                    </Link>
                    <button
                      type="button"
                      onClick={() => openTokenDrawer(poll)}
                      className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#b86b29]/35 bg-[#f7efe5] px-3 text-xs font-semibold text-[#8a4c16] hover:bg-[#efe2d0]"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      Kelola Token
                    </button>
                    <a
                      href={`/api/v1/polls/${encodeURIComponent(poll.slug)}/export?format=csv`}
                      className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-semibold text-[#141413] hover:bg-[#f6f4ef]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      CSV
                    </a>
                    <a
                      href={`/api/v1/polls/${encodeURIComponent(poll.slug)}/export?format=json`}
                      className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-semibold text-[#141413] hover:bg-[#f6f4ef]"
                    >
                      JSON
                    </a>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eeebe3] pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold tracking-wide text-[#78716c] uppercase">
                      Ubah Status:
                    </span>
                    {nextStatuses.length === 0 ? (
                      <span className="text-xs text-[#78716c]">Status final (terarsip)</span>
                    ) : (
                      nextStatuses.map((ns) => (
                        <button
                          key={ns}
                          type="button"
                          onClick={() => handleStatusTransition(poll, ns)}
                          className="btn-tactile focus-ring min-h-8 rounded-lg border border-[#d3ccbe] bg-[#f6f4ef] px-2.5 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3]"
                        >
                          &rarr; {STATUS_LABELS[ns]}
                        </button>
                      ))
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget(poll);
                      setDeleteConfirmText("");
                    }}
                    className="btn-tactile focus-ring inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#9f1239] hover:bg-[#fdf2f4]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus Permanen
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tokenPoll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/60 p-4">
          <dialog
            open
            aria-labelledby="token-modal-title"
            className="static m-0 max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#e5e0d5] bg-[#fffdf9] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="token-modal-title" className="font-editorial text-xl font-bold text-[#141413]">
                  Batch Token Undangan Sekali Pakai
                </h2>
                <p className="text-xs text-[#57534e]">{tokenPoll.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setTokenPoll(null)}
                aria-label="Tutup dialog token"
                className="focus-ring flex h-9 w-9 items-center justify-center rounded-xl border border-[#d3ccbe] text-[#57534e] hover:bg-[#f6f4ef]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateTokens} className="mt-5 grid gap-3 rounded-2xl border border-[#e5e0d5] bg-[#f6f4ef] p-4 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <label htmlFor="tok-count" className="block text-xs font-semibold text-[#57534e]">
                  Jumlah Token
                </label>
                <input
                  id="tok-count"
                  type="number"
                  min={1}
                  max={200}
                  value={tokenCount}
                  onChange={(e) => setTokenCount(Number(e.target.value))}
                  className="focus-ring font-mono-code mt-1 min-h-10 w-full rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-sm tabular"
                />
              </div>
              <div className="sm:col-span-5">
                <label htmlFor="tok-seg" className="block text-xs font-semibold text-[#57534e]">
                  Label Kelompok (Opsional)
                </label>
                <input
                  id="tok-seg"
                  type="text"
                  value={tokenSegment}
                  onChange={(e) => setTokenSegment(e.target.value)}
                  placeholder="Contoh: Kelas XII PPLG"
                  className="focus-ring mt-1 min-h-10 w-full rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-sm"
                />
              </div>
              <div className="flex items-end sm:col-span-4">
                <button
                  type="submit"
                  disabled={tokenBusy}
                  className="btn-tactile focus-ring min-h-10 w-full rounded-xl bg-[#141413] px-4 text-xs font-semibold text-[#fffdf9] hover:bg-[#292825] disabled:opacity-60"
                >
                  {tokenBusy ? "Membuat..." : "Generate Token"}
                </button>
              </div>
            </form>

            {freshCodes.length > 0 && (
              <div className="mt-4 rounded-2xl border border-[#1b4d3e]/30 bg-[#e6f0ec] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#133a2e]">
                    {freshCodes.length} Token Baru Dibuat (Simpan sekarang — hanya tampil 1 kali)
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(freshCodes.map((f) => f.code).join("\n"))}
                      className="btn-tactile focus-ring inline-flex items-center gap-1 rounded-lg border border-[#1b4d3e]/30 bg-[#fffdf9] px-2.5 py-1 text-xs font-semibold text-[#133a2e]"
                    >
                      <Copy className="h-3.5 w-3.5" /> Salin Semua
                    </button>
                    <button
                      type="button"
                      onClick={downloadFreshTokensCsv}
                      className="btn-tactile focus-ring inline-flex items-center gap-1 rounded-lg bg-[#1b4d3e] px-2.5 py-1 text-xs font-semibold text-[#fffdf9]"
                    >
                      <Download className="h-3.5 w-3.5" /> Unduh CSV
                    </button>
                  </div>
                </div>
                <div className="font-mono-code mt-3 grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto text-xs sm:grid-cols-3">
                  {freshCodes.map((fc) => (
                    <div key={fc.code} className="rounded-lg bg-[#fffdf9] px-2.5 py-1.5 font-semibold text-[#141413]">
                      {fc.code}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5">
              <p className="text-xs font-semibold text-[#57534e] tabular">
                Ringkasan Token Tercatat: {tokenList.filter((t) => t.usedAt).length} terpakai / {tokenList.length} total
              </p>
              <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-[#e5e0d5]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f6f4ef] text-[#57534e]">
                    <tr>
                      <th className="px-3 py-2">Prefix</th>
                      <th className="px-3 py-2">Kelompok</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e0d5]">
                    {tokenList.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-4 text-center text-[#78716c]">
                          Belum ada token dibuat untuk polling ini.
                        </td>
                      </tr>
                    ) : (
                      tokenList.map((tok) => (
                        <tr key={tok.id}>
                          <td className="font-mono-code px-3 py-2 font-semibold text-[#141413]">
                            {tok.codePrefix}…
                          </td>
                          <td className="px-3 py-2 text-[#57534e]">{tok.segmentLabel ?? "-"}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                tok.usedAt
                                  ? "bg-[#eeebe3] text-[#57534e]"
                                  : "bg-[#e6f0ec] text-[#133a2e]"
                              }`}
                            >
                              {tok.usedAt ? "Terpakai" : "Tersedia"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </dialog>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/60 p-4">
          <dialog
            open
            aria-labelledby="delete-modal-title"
            className="static m-0 w-full max-w-md rounded-3xl border border-[#e5e0d5] bg-[#fffdf9] p-6 shadow-2xl"
          >
            <h2 id="delete-modal-title" className="font-editorial text-lg font-bold text-[#9f1239]">
              Hapus Permanen Jajak Pendapat?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#57534e]">
              Aksi ini tidak dapat dibatalkan. Seluruh opsi, suara, token, dan rantai audit untuk <strong>{deleteTarget.title}</strong> akan dihapus permanen. Ketik PIN <code className="font-mono-code font-bold text-[#141413]">{deleteTarget.joinPin}</code> untuk konfirmasi.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={`Ketik ${deleteTarget.joinPin}`}
              className="focus-ring font-mono-code mt-3 min-h-10 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-sm"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-tactile focus-ring min-h-10 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-4 text-xs font-semibold text-[#141413]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteConfirmText !== deleteTarget.joinPin}
                onClick={confirmDeletePoll}
                className="btn-tactile focus-ring min-h-10 rounded-xl bg-[#9f1239] px-4 text-xs font-semibold text-white hover:bg-[#881337] disabled:opacity-40"
              >
                Hapus Permanen
              </button>
            </div>
          </dialog>
        </div>
      )}
    </div>
  );
}

"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  MonitorPlay,
  ShieldCheck,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CanvasCelebration } from "@/components/CanvasCelebration";
import { OfficialSealSvg, PollCoverArtwork } from "@/components/EditorialIllustrations";
import {
  isSoundEnabled,
  playBallotSuccessChord,
  playTapClick,
  toggleSoundEnabled,
} from "@/lib/sound";
import {
  AccessModeBadge,
  PollStatusBadge,
  VotingTypeBadge,
} from "@/components/StatusBadge";
import { ErrorStatePanel } from "@/components/PollStateViews";
import { formatDateTime, formatNumber, formatPin, VISIBILITY_LABELS } from "@/lib/format";
import type { PollDetailDTO, VoteChoiceInput } from "@/lib/types";

const RATING_LABELS: Record<number, string> = {
  1: "Sangat Kurang",
  2: "Kurang",
  3: "Cukup",
  4: "Baik",
  5: "Sangat Baik",
};

export default function VotePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [poll, setPoll] = useState<PollDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rankedOrder, setRankedOrder] = useState<string[]>([]);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [inviteCode, setInviteCode] = useState("");
  const [segmentLabel, setSegmentLabel] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    receiptCode: string;
    currHash: string;
    recordedAt: string;
  } | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());

  const fetchPollData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/polls/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        data?: PollDetailDTO;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Polling tidak ditemukan.");
        return;
      }
      setPoll(json.data);
      setRankedOrder(json.data.options.map((o) => o.id));
      setIdempotencyKey(crypto.randomUUID());
      if (json.data.viewerHasVoted && json.data.viewerReceiptCode) {
        setReceipt({
          receiptCode: json.data.viewerReceiptCode,
          currHash: "",
          recordedAt: "",
        });
      }
    } catch {
      setError("Gagal terhubung ke server lokal YukPilih.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await fetchPollData(false);
    }
    init();
    return () => {
      active = false;
    };
  }, [fetchPollData]);

  function toggleOption(optionId: string) {
    if (!poll) return;
    playTapClick(540);
    setSubmitError(null);
    if (poll.votingType === "SINGLE") {
      setSelectedIds([optionId]);
      return;
    }
    if (poll.votingType === "MULTIPLE") {
      setSelectedIds((prev) => {
        if (prev.includes(optionId)) {
          return prev.filter((id) => id !== optionId);
        }
        if (prev.length >= poll.maxChoices) {
          return prev;
        }
        return [...prev, optionId];
      });
    }
  }

  function moveRanked(index: number, direction: -1 | 1) {
    playTapClick(direction === -1 ? 620 : 460);
    setRankedOrder((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  }

  function buildChoicesPayload(): VoteChoiceInput[] | null {
    if (!poll) return null;
    if (poll.votingType === "SINGLE" || poll.votingType === "MULTIPLE") {
      if (selectedIds.length === 0) {
        setSubmitError("Pilih minimal satu opsi sebelum mengirim suara.");
        return null;
      }
      return selectedIds.map((optionId) => ({ optionId }));
    }
    if (poll.votingType === "RANKED") {
      return rankedOrder.map((optionId, idx) => ({
        optionId,
        rankPosition: idx + 1,
      }));
    }
    const entries = poll.options.map((o) => ({
      optionId: o.id,
      ratingValue: ratings[o.id] ?? 0,
    }));
    if (entries.some((e) => e.ratingValue < 1 || e.ratingValue > 5)) {
      setSubmitError("Berikan penilaian (1–5) pada semua aspek sebelum mengirim.");
      return null;
    }
    return entries;
  }

  async function handleSubmitVote(e: React.FormEvent) {
    e.preventDefault();
    if (!poll) return;
    const choices = buildChoicesPayload();
    if (!choices) return;

    if (poll.accessMode === "TOKEN_ONLY" && !inviteCode.trim()) {
      setSubmitError("Masukkan Kode Token Undangan sekali pakai terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/v1/polls/${encodeURIComponent(poll.slug)}/votes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        },
        body: JSON.stringify({
          choices,
          inviteCode: inviteCode.trim() || null,
          segmentLabel: segmentLabel || null,
        }),
      });
      const json = (await res.json()) as {
        data?: { receiptCode: string; currHash: string; recordedAt: string; totalVotes: number };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setSubmitError(json.error?.message ?? "Suara tidak dapat dikirim.");
        return;
      }

      setReceipt({
        receiptCode: json.data.receiptCode,
        currHash: json.data.currHash,
        recordedAt: json.data.recordedAt,
      });
      setCelebrateTick((prev) => prev + 1);
      playBallotSuccessChord();
      setPoll((prev) =>
        prev
          ? {
              ...prev,
              viewerHasVoted: true,
              viewerReceiptCode: json.data!.receiptCode,
              totalVotes: json.data!.totalVotes,
              canViewResults:
                prev.resultVisibility !== "SEALED_UNTIL_CLOSE" || prev.isOwner,
            }
          : prev,
      );
    } catch {
      setSubmitError("Koneksi terputus saat mengirim suara. Coba kirim ulang.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyReceipt(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      setCopiedReceipt(false);
    }
  }

  if (loading) {
    return (
      <output className="mx-auto block max-w-3xl space-y-4 px-4 py-8 sm:px-6" aria-label="Memuat bilik suara">
        <div className="h-6 w-32 animate-pulse rounded bg-[#e5e0d5]" />
        <div className="surface-card space-y-4 rounded-2xl p-6">
          <div className="h-8 w-3/4 animate-pulse rounded bg-[#e5e0d5]" />
          <div className="h-4 w-full animate-pulse rounded bg-[#eeebe3]" />
          <div className="h-16 w-full animate-pulse rounded-xl bg-[#eeebe3]" />
          <div className="h-16 w-full animate-pulse rounded-xl bg-[#eeebe3]" />
        </div>
      </output>
    );
  }

  if (error || !poll) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] hover:text-[#141413]">
          <ArrowLeft className="h-4 w-4" /> Kembali ke Beranda
        </Link>
        <ErrorStatePanel message={error ?? "Polling tidak ditemukan."} onRetry={() => fetchPollData(true)} />
      </div>
    );
  }

  const optionById = new Map(poll.options.map((o) => [o.id, o]));

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <CanvasCelebration trigger={celebrateTick} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#57534e] hover:text-[#141413]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Daftar Polling
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = toggleSoundEnabled();
              setSoundOn(next);
              if (next) playTapClick(600);
            }}
            aria-label={soundOn ? "Matikan efek suara" : "Aktifkan efek suara"}
            className="btn-tactile focus-ring inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#d3ccbe] bg-[#fffdf9] text-[#57534e] hover:bg-[#eeebe3]"
          >
            {soundOn ? <Volume2 className="h-4 w-4 text-[#1b4d3e]" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <Link
            href={`/p/${poll.slug}/results`}
            className="btn-tactile focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3]"
          >
            <BarChart3 className="h-4 w-4 text-[#1b4d3e]" aria-hidden="true" />
            Analitik
          </Link>
          <Link
            href={`/p/${poll.slug}/present`}
            className="btn-tactile focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3]"
          >
            <MonitorPlay className="h-4 w-4 text-[#b86b29]" aria-hidden="true" />
            Proyektor
          </Link>
        </div>
      </div>

      <article className="group surface-card overflow-hidden rounded-3xl">
        <PollCoverArtwork
          votingType={poll.votingType}
          accessMode={poll.accessMode}
          resultVisibility={poll.resultVisibility}
        />
        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <PollStatusBadge status={poll.status} />
              <VotingTypeBadge type={poll.votingType} />
              <AccessModeBadge mode={poll.accessMode} />
            </div>
            <span className="font-mono-code rounded-md border border-[#e5e0d5] bg-[#f6f4ef] px-2.5 py-1 text-xs font-bold text-[#141413] tabular">
              PIN {formatPin(poll.joinPin)}
            </span>
          </div>

          <h1 className="font-editorial mt-4 text-2xl leading-tight font-bold text-[#141413] sm:text-3xl">
            {poll.title}
          </h1>
          {poll.description && (
            <p className="mt-2 text-sm leading-relaxed text-[#57534e]">{poll.description}</p>
          )}

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 border-y border-[#eeebe3] py-3 text-xs text-[#57534e] tabular">
            <span>
              Partisipasi: <strong className="font-mono-code text-[#141413]">{formatNumber(poll.totalVotes)}</strong> / {formatNumber(poll.quorumTarget)}
            </span>
            <span>
              Visibilitas: <strong className="text-[#141413]">{VISIBILITY_LABELS[poll.resultVisibility]}</strong>
            </span>
            <span>
              Tutup: <strong className="text-[#141413]">{formatDateTime(poll.endsAt)}</strong>
            </span>
          </div>

          {receipt ? (
            <div className="animate-enter mt-6 overflow-hidden rounded-2xl border border-[#1b4d3e]/30 bg-[#e6f0ec]/70">
              <div className="flex items-center justify-between gap-4 p-5 sm:p-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#1b4d3e]" aria-hidden="true" />
                  <div>
                    <h2 className="font-editorial text-lg font-bold text-[#133a2e]">
                      Suara Resmi Tercatat &amp; Terikat Rantai SHA-256
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#1b4d3e]">
                      Simpan kode struk anonim berikut untuk memverifikasi suara Anda pada papan audit tanpa membuka pilihan Anda ke publik.
                    </p>
                  </div>
                </div>
                <div className="hidden sm:block">
                  <OfficialSealSvg valid />
                </div>
              </div>

              <div className="ticket-divider bg-[#fffdf9] p-5 sm:p-6">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-[#78716c] uppercase">
                      Struk Verifikasi Anonim
                    </p>
                    <p className="font-mono-code mt-1 text-2xl font-extrabold tracking-widest text-[#141413]">
                      {receipt.receiptCode}
                    </p>
                    {receipt.currHash && (
                      <p className="font-mono-code mt-1 text-[11px] text-[#78716c]">
                        SHA-256: {receipt.currHash.slice(0, 28)}…
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyReceipt(receipt.receiptCode)}
                    className="btn-tactile focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-4 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3]"
                  >
                    {copiedReceipt ? (
                      <>
                        <Check className="h-4 w-4 text-[#1b4d3e]" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Salin Struk
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    href={`/p/${poll.slug}/results`}
                    className="btn-tactile focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1b4d3e] px-5 text-sm font-semibold text-[#fffdf9] hover:bg-[#133a2e]"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Lihat Hasil &amp; Audit Integritas
                  </Link>
                  <Link
                    href="/"
                    className="btn-tactile focus-ring inline-flex min-h-11 items-center rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-4 text-sm font-semibold text-[#141413] hover:bg-[#f6f4ef]"
                  >
                    Jelajah Polling Lain
                  </Link>
                </div>
              </div>
            </div>
          ) : poll.status !== "ACTIVE" ? (
            <div className="mt-6 rounded-2xl border border-[#e5e0d5] bg-[#f6f4ef] p-6 text-center">
              <Lock className="mx-auto h-6 w-6 text-[#78716c]" aria-hidden="true" />
              <h2 className="mt-2 text-base font-bold text-[#141413]">
                Pemungutan Suara Tidak Aktif ({poll.status})
              </h2>
              <p className="mt-1 text-sm text-[#57534e]">
                Jajak pendapat ini tidak menerima suara baru. Anda tetap dapat meninjau analitik dan rantai audit.
              </p>
              <Link
                href={`/p/${poll.slug}/results`}
                className="btn-tactile focus-ring mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#141413] px-5 text-sm font-semibold text-[#fffdf9]"
              >
                <BarChart3 className="h-4 w-4" />
                Buka Halaman Hasil
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmitVote} className="mt-6 space-y-6">
              {poll.accessMode === "TOKEN_ONLY" && (
                <div className="rounded-2xl border border-[#b86b29]/30 bg-[#f7efe5] p-4">
                  <label
                    htmlFor="invite-token-input"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8a4c16]"
                  >
                    <KeyRound className="h-4 w-4 text-[#b86b29]" aria-hidden="true" />
                    Kode Token Undangan Sekali Pakai (Wajib)
                  </label>
                  <input
                    id="invite-token-input"
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="TKN-DEMO-0001"
                    className="focus-ring font-mono-code mt-2 min-h-11 w-full rounded-xl border border-[#b86b29]/40 bg-[#fffdf9] px-3.5 text-sm font-bold uppercase tracking-wider text-[#141413]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#8a4c16]">
                    Demo uji: gunakan salah satu kode <code className="font-mono-code font-bold">TKN-DEMO-0001</code> s.d. <code className="font-mono-code font-bold">TKN-DEMO-0005</code>.
                  </p>
                </div>
              )}

              {poll.votingType === "SINGLE" && (
                <fieldset className="space-y-3">
                  <legend className="text-sm font-bold text-[#141413]">
                    Pilih satu opsi di bawah ini:
                  </legend>
                  {poll.options.map((opt) => {
                    const selected = selectedIds.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`btn-tactile flex min-h-15 cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition-colors ${
                          selected
                            ? "border-[#1b4d3e] bg-[#e6f0ec]/70 ring-1 ring-[#1b4d3e]"
                            : "border-[#e5e0d5] bg-[#fffdf9] hover:border-[#b86b29]/60"
                        }`}
                      >
                        <input
                          type="radio"
                          name="single-choice"
                          value={opt.id}
                          checked={selected}
                          onChange={() => toggleOption(opt.id)}
                          className="mt-1 h-4 w-4 accent-[#1b4d3e]"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-[#141413]">
                            {opt.label}
                          </span>
                          {opt.description && (
                            <span className="mt-0.5 block text-xs text-[#57534e]">
                              {opt.description}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </fieldset>
              )}

              {poll.votingType === "MULTIPLE" && (
                <fieldset className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <legend className="text-sm font-bold text-[#141413]">
                      Pilih hingga {poll.maxChoices} opsi:
                    </legend>
                    <span className="font-mono-code rounded-full border border-[#e5e0d5] bg-[#f6f4ef] px-2.5 py-0.5 text-xs font-bold text-[#141413] tabular">
                      {selectedIds.length} / {poll.maxChoices}
                    </span>
                  </div>
                  {poll.options.map((opt) => {
                    const selected = selectedIds.includes(opt.id);
                    const disabled = !selected && selectedIds.length >= poll.maxChoices;
                    return (
                      <label
                        key={opt.id}
                        className={`btn-tactile flex min-h-15 items-start gap-3.5 rounded-2xl border p-4 transition-colors ${
                          selected
                            ? "border-[#1b4d3e] bg-[#e6f0ec]/70 ring-1 ring-[#1b4d3e]"
                            : disabled
                              ? "cursor-not-allowed border-[#e5e0d5] bg-[#f6f4ef] opacity-55"
                              : "cursor-pointer border-[#e5e0d5] bg-[#fffdf9] hover:border-[#b86b29]/60"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={disabled}
                          onChange={() => toggleOption(opt.id)}
                          className="mt-1 h-4 w-4 rounded accent-[#1b4d3e]"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-[#141413]">
                            {opt.label}
                          </span>
                          {opt.description && (
                            <span className="mt-0.5 block text-xs text-[#57534e]">
                              {opt.description}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </fieldset>
              )}

              {poll.votingType === "RANKED" && (
                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#141413]">
                      Urutkan Prioritas Pilihan (01 = Pilihan Utama)
                    </h2>
                    <p className="mt-0.5 text-xs text-[#57534e]">
                      Gunakan tombol naik / turun untuk mengatur peringkat Instant-Runoff Voting.
                    </p>
                  </div>
                  <ol className="space-y-2.5">
                    {rankedOrder.map((optId, idx) => {
                      const opt = optionById.get(optId);
                      if (!opt) return null;
                      return (
                        <li
                          key={optId}
                          className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                            idx === 0
                              ? "border-[#1b4d3e]/40 bg-[#e6f0ec]/50"
                              : "border-[#e5e0d5] bg-[#fffdf9]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span
                              className={`font-mono-code flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular ${
                                idx === 0
                                  ? "bg-[#1b4d3e] text-[#fffdf9]"
                                  : "bg-[#eeebe3] text-[#141413]"
                              }`}
                            >
                              0{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-[#141413]">{opt.label}</p>
                                {idx === 0 && (
                                  <span className="rounded-full bg-[#1b4d3e] px-2 py-0.5 text-[10px] font-semibold text-[#fffdf9]">
                                    Utama
                                  </span>
                                )}
                              </div>
                              {opt.description && (
                                <p className="text-xs text-[#57534e]">{opt.description}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => moveRanked(idx, -1)}
                              disabled={idx === 0}
                              aria-label={`Naikkan peringkat ${opt.label}`}
                              className="btn-tactile focus-ring inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#d3ccbe] bg-[#fffdf9] text-[#141413] hover:bg-[#eeebe3] disabled:opacity-30"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveRanked(idx, 1)}
                              disabled={idx === rankedOrder.length - 1}
                              aria-label={`Turunkan peringkat ${opt.label}`}
                              className="btn-tactile focus-ring inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#d3ccbe] bg-[#fffdf9] text-[#141413] hover:bg-[#eeebe3] disabled:opacity-30"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {poll.votingType === "RATING" && (
                <div className="space-y-4">
                  <p className="text-sm font-bold text-[#141413]">
                    Berikan penilaian skala 1 hingga 5 pada setiap aspek:
                  </p>
                  {poll.options.map((opt) => {
                    const current = ratings[opt.id] ?? 0;
                    return (
                      <div key={opt.id} className="rounded-2xl border border-[#e5e0d5] bg-[#fffdf9] p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#141413]">{opt.label}</p>
                            {opt.description && (
                              <p className="mt-0.5 text-xs text-[#57534e]">{opt.description}</p>
                            )}
                          </div>
                          {current > 0 && (
                            <span className="rounded-full bg-[#f7efe5] px-2.5 py-0.5 text-[11px] font-semibold text-[#8a4c16]">
                              {RATING_LABELS[current]}
                            </span>
                          )}
                        </div>
                        <fieldset className="mt-3 flex flex-wrap items-center gap-2">
                          <legend className="sr-only">Rating untuk {opt.label}</legend>
                          {[1, 2, 3, 4, 5].map((score) => {
                            const active = current >= score;
                            return (
                              <label
                                key={score}
                                className={`btn-tactile focus-within:ring-2 focus-within:ring-[#1b4d3e] inline-flex h-11 min-w-12 cursor-pointer items-center justify-center gap-1 rounded-xl border px-3 text-sm font-semibold tabular transition-colors ${
                                  current === score
                                    ? "border-[#141413] bg-[#141413] text-[#fffdf9]"
                                    : active
                                      ? "border-[#b86b29]/40 bg-[#f7efe5] text-[#8a4c16]"
                                      : "border-[#e5e0d5] bg-[#f6f4ef] text-[#57534e] hover:border-[#d3ccbe]"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`rating-${opt.id}`}
                                  value={score}
                                  checked={current === score}
                                  onChange={() =>
                                    setRatings((prev) => ({ ...prev, [opt.id]: score }))
                                  }
                                  className="sr-only"
                                />
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    current === score
                                      ? "fill-[#d4a359] text-[#d4a359]"
                                      : active
                                        ? "fill-[#b86b29] text-[#b86b29]"
                                        : "text-[#a8a29e]"
                                  }`}
                                  aria-hidden="true"
                                />
                                {score}
                              </label>
                            );
                          })}
                        </fieldset>
                      </div>
                    );
                  })}
                </div>
              )}

              {poll.allowSegmentTag && poll.segmentOptions.length > 0 && (
                <div>
                  <label htmlFor="segment-select" className="block text-xs font-semibold text-[#57534e]">
                    Kelompok / Kelas Responden (Opsional — untuk analitik agregat anonim)
                  </label>
                  <select
                    id="segment-select"
                    value={segmentLabel}
                    onChange={(e) => setSegmentLabel(e.target.value)}
                    className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3.5 text-sm text-[#141413]"
                  >
                    <option value="">Tidak mencantumkan kelompok</option>
                    {poll.segmentOptions.map((seg) => (
                      <option key={seg} value={seg}>
                        {seg}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {submitError && (
                <div role="alert" className="rounded-xl border border-[#9f1239]/25 bg-[#fdf2f4] px-4 py-3 text-sm font-medium text-[#9f1239]">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-tactile focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-6 text-sm font-bold text-[#fffdf9] hover:bg-[#292825] disabled:opacity-55"
              >
                <ShieldCheck className="h-4 w-4 text-[#d4a359]" aria-hidden="true" />
                {submitting ? "Mengunci Hash & Menyimpan Suara..." : "Kirim Suara Resmi"}
              </button>
            </form>
          )}
        </div>
      </article>
    </div>
  );
}

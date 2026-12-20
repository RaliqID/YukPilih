"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Hash,
  MonitorPlay,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { InteractiveShowcase } from "@/components/InteractiveShowcase";
import { VoteSandboxArena } from "@/components/VoteSandboxArena";
import { PollCoverArtwork } from "@/components/EditorialIllustrations";
import { playTapClick } from "@/lib/sound";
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
import { formatNumber, formatPin } from "@/lib/format";
import type { PollSummaryDTO } from "@/lib/types";

const TYPE_FILTERS = [
  { id: "ALL", label: "Semua Metode" },
  { id: "RANKED", label: "Peringkat IRV" },
  { id: "SINGLE", label: "Pilihan Tunggal" },
  { id: "MULTIPLE", label: "Pilihan Ganda" },
  { id: "RATING", label: "Rating 1–5" },
] as const;

export default function HomePage() {
  const router = useRouter();
  const [pinDigits, setPinDigits] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const [polls, setPolls] = useState<PollSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const loadPolls = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (typeFilter !== "ALL") params.set("votingType", typeFilter);

      const res = await fetch(`/api/v1/polls?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        data?: { items: PollSummaryDTO[] };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Gagal memuat daftar jajak pendapat.");
        return;
      }
      setPolls(json.data.items);
    } catch {
      setError("Tidak dapat terhubung ke server lokal YukPilih.");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter, typeFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPolls();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadPolls]);

  const matchedLocalPoll = useMemo(() => {
    if (pinDigits.length !== 6) return null;
    return polls.find((p) => p.joinPin === pinDigits) ?? null;
  }, [pinDigits, polls]);

  const totalVotesLive = useMemo(
    () => polls.reduce((sum, p) => sum + p.totalVotes, 0),
    [polls],
  );
  const activePollCount = useMemo(
    () => polls.filter((p) => p.status === "ACTIVE").length,
    [polls],
  );

  async function handleJoinByPin(e: React.FormEvent) {
    e.preventDefault();
    if (pinDigits.length !== 6) {
      setPinError("Masukkan tepat 6 digit PIN jajak pendapat.");
      return;
    }
    setPinLoading(true);
    setPinError(null);
    try {
      const res = await fetch(`/api/v1/polls/join/${pinDigits}`, { cache: "no-store" });
      const json = (await res.json()) as {
        data?: { slug: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setPinError(json.error?.message ?? "PIN tidak ditemukan.");
        return;
      }
      router.push(`/p/${json.data.slug}`);
    } catch {
      setPinError("Gagal memeriksa PIN. Pastikan server aktif.");
    } finally {
      setPinLoading(false);
    }
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== "ALL" || typeFilter !== "ALL";

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-10">
      <section className="editorial-grid-bg surface-card overflow-hidden rounded-3xl p-6 sm:p-8 lg:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#d3ccbe] bg-[#fffdf9] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#57534e]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1b4d3e]" aria-hidden="true" />
              Sistem Jajak Pendapat · Terverifikasi Kriptografis
            </div>

            <div className="space-y-3">
              <h1 className="font-editorial text-3xl leading-[1.12] font-bold text-[#141413] sm:text-5xl">
                Keputusan kolektif yang jujur, cepat, dan bisa dibuktikan.
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-[#57534e] sm:text-base">
                Masukkan 6-digit PIN untuk memilih langsung, atau uji simulasi Ranked-Choice IRV dan audit rantai SHA-256 di panel samping.
              </p>
            </div>

            <form onSubmit={handleJoinByPin} className="space-y-3 rounded-2xl border border-[#e5e0d5] bg-[#fffdf9] p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="pin-join-input" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141413]">
                  <Hash className="h-3.5 w-3.5 text-[#b86b29]" aria-hidden="true" />
                  Gabung Cepat via PIN
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  {["202601", "202602", "202603", "202604"].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        playTapClick(580);
                        setPinDigits(sample);
                        setPinError(null);
                      }}
                      className={`btn-tactile focus-ring font-mono-code rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        pinDigits === sample
                          ? "bg-[#141413] text-[#fffdf9]"
                          : "border border-[#e5e0d5] bg-[#f6f4ef] text-[#57534e] hover:border-[#b86b29] hover:text-[#141413]"
                      }`}
                    >
                      {formatPin(sample)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="pin-join-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={7}
                  value={pinDigits.length > 3 ? `${pinDigits.slice(0, 3)}-${pinDigits.slice(3)}` : pinDigits}
                  onChange={(e) => {
                    setPinDigits(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setPinError(null);
                  }}
                  placeholder="202-601"
                  className="focus-ring font-mono-code min-h-12 flex-1 rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-4 text-center text-xl font-bold tracking-[0.22em] text-[#141413] placeholder:text-[#a8a29e]"
                />
                <button
                  type="submit"
                  disabled={pinLoading}
                  className="btn-tactile focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 text-sm font-semibold text-[#fffdf9] hover:bg-[#292825] disabled:opacity-50"
                >
                  {pinLoading ? "Membuka..." : "Masuk"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {matchedLocalPoll && !pinError && (
                <p className="flex items-center justify-between gap-2 rounded-lg bg-[#e6f0ec] px-3 py-1.5 text-xs font-medium text-[#133a2e]">
                  <span className="truncate">Cocok: {matchedLocalPoll.title}</span>
                  <span className="font-mono-code shrink-0 text-[11px] font-bold">SIAP</span>
                </p>
              )}

              {pinError && (
                <p role="alert" className="text-xs font-medium text-[#9f1239]">
                  {pinError}
                </p>
              )}
            </form>

            <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-[#57534e]">
              <div>
                <p className="font-mono-code text-xl font-bold text-[#141413] tabular">
                  {formatNumber(activePollCount)}
                </p>
                <p>Polling Aktif</p>
              </div>
              <div className="h-7 w-px bg-[#e5e0d5]" aria-hidden="true" />
              <div>
                <p className="font-mono-code text-xl font-bold text-[#1b4d3e] tabular">
                  {formatNumber(totalVotesLive)}
                </p>
                <p>Suara Terverifikasi</p>
              </div>
              <div className="h-7 w-px bg-[#e5e0d5]" aria-hidden="true" />
              <div>
                <p className="font-mono-code text-xl font-bold text-[#b86b29] tabular">100%</p>
                <p>Rantai SHA-256 Utuh</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <InteractiveShowcase />
          </div>
        </div>
      </section>

      <VoteSandboxArena />

      <section className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono-code text-[11px] font-semibold tracking-wider text-[#b86b29] uppercase">
              Ruang Partisipasi
            </p>
            <h2 className="font-editorial mt-1 text-2xl font-bold text-[#141413] sm:text-3xl">
              Jajak Pendapat Berlangsung
            </h2>
          </div>
          <Link
            href="/create"
            className="btn-tactile focus-ring inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-4 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Buat Polling Baru
          </Link>
        </div>

        <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
          <fieldset className="flex flex-wrap gap-1.5 border-0 p-0">
            <legend className="sr-only">Filter metode pemilihan</legend>
            {TYPE_FILTERS.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => {
                  playTapClick(520);
                  setTypeFilter(tf.id);
                }}
                className={`btn-tactile focus-ring min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  typeFilter === tf.id
                    ? "bg-[#141413] text-[#fffdf9]"
                    : "border border-[#e5e0d5] bg-[#f6f4ef] text-[#57534e] hover:border-[#d3ccbe] hover:text-[#141413]"
                }`}
              >
                {tf.label}
              </button>
            ))}
          </fieldset>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716c]"
                aria-hidden="true"
              />
              <label htmlFor="poll-search" className="sr-only">
                Cari judul polling atau PIN
              </label>
              <input
                id="poll-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari topik atau PIN..."
                className="focus-ring min-h-10 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] pl-9 pr-3 text-xs text-[#141413] placeholder:text-[#78716c] sm:w-56"
              />
            </div>

            <label htmlFor="filter-status" className="sr-only">
              Filter status polling
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="focus-ring min-h-10 rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-xs font-medium text-[#141413]"
            >
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">Aktif</option>
              <option value="SCHEDULED">Terjadwal</option>
              <option value="CLOSED">Ditutup</option>
            </select>
          </div>
        </div>

        {loading ? (
          <PollCardSkeleton count={4} />
        ) : error ? (
          <ErrorStatePanel message={error} onRetry={loadPolls} />
        ) : polls.length === 0 ? (
          hasActiveFilters ? (
            <EmptyStatePanel
              title="Tidak ada polling yang cocok"
              description="Ubah kata kunci pencarian atau pilih metode lain untuk melihat daftar polling."
              actionLabel="Reset Filter"
              onAction={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
                setTypeFilter("ALL");
              }}
            />
          ) : (
            <EmptyStatePanel
              title="Belum ada jajak pendapat publik"
              description="Mulai dengan membuat jajak pendapat pertama Anda untuk kelas atau organisasi."
              actionLabel="Buat Polling Pertama"
              onAction={() => router.push("/create")}
            />
          )
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {polls.map((poll) => {
              const quorumPct = Math.min(
                100,
                Math.round((poll.totalVotes / Math.max(1, poll.quorumTarget)) * 100),
              );
              const quorumDone = poll.totalVotes >= poll.quorumTarget;
              return (
                <article
                  key={poll.id}
                  className="group surface-interactive flex flex-col justify-between overflow-hidden rounded-2xl"
                >
                  <div>
                    <PollCoverArtwork
                      votingType={poll.votingType}
                      accessMode={poll.accessMode}
                      resultVisibility={poll.resultVisibility}
                    />
                    <div className="p-5 pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PollStatusBadge status={poll.status} />
                        <VotingTypeBadge type={poll.votingType} />
                        <AccessModeBadge mode={poll.accessMode} />
                      </div>
                      <span className="font-mono-code rounded-md border border-[#e5e0d5] bg-[#f6f4ef] px-2.5 py-0.5 text-[11px] font-bold text-[#141413] tabular">
                        {formatPin(poll.joinPin)}
                      </span>
                    </div>

                    <h3 className="font-editorial mt-4 text-lg leading-snug font-bold text-[#141413]">
                      <Link href={`/p/${poll.slug}`} className="hover:text-[#1b4d3e]">
                        {poll.title}
                      </Link>
                    </h3>
                    {poll.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#57534e]">
                        {poll.description}
                      </p>
                    )}

                    <div className="mt-5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#57534e]">
                          <Users className="h-3.5 w-3.5 text-[#78716c]" aria-hidden="true" />
                          {formatNumber(poll.totalVotes)} / {formatNumber(poll.quorumTarget)} kuorum
                        </span>
                        <span
                          className={`font-mono-code font-bold ${
                            quorumDone ? "text-[#1b4d3e]" : "text-[#b86b29]"
                          }`}
                        >
                          {quorumPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eeebe3]">
                        <div
                          className="bar-fill h-full rounded-full"
                          style={{
                            width: `${quorumPct}%`,
                            backgroundColor: quorumDone ? "#1b4d3e" : "#b86b29",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#eeebe3] p-5 pt-4">
                    <Link
                      href={`/p/${poll.slug}`}
                      className="btn-tactile focus-ring inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141413] px-4 text-xs font-semibold text-[#fffdf9] hover:bg-[#292825]"
                    >
                      {poll.status === "ACTIVE" ? "Mulai Memilih" : "Buka Polling"}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/p/${poll.slug}/results`}
                      className="btn-tactile focus-ring inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-xs font-semibold text-[#141413] hover:bg-[#f6f4ef]"
                    >
                      <BarChart3 className="h-3.5 w-3.5 text-[#1b4d3e]" aria-hidden="true" />
                      Analitik
                    </Link>
                    <Link
                      href={`/p/${poll.slug}/present`}
                      aria-label={`Buka mode proyektor untuk ${poll.title}`}
                      className="btn-tactile focus-ring inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-xs font-semibold text-[#141413] hover:bg-[#f6f4ef]"
                    >
                      <MonitorPlay className="h-3.5 w-3.5 text-[#b86b29]" aria-hidden="true" />
                      Proyektor
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

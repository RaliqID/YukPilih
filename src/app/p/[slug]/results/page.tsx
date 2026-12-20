"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Lock,
  MonitorPlay,
  Printer,
  Radio,
  ShieldCheck,
  Users,
  Vote,
} from "lucide-react";
import { HorizontalBarChart } from "@/components/HorizontalBarChart";
import { IrvRoundBreakdown } from "@/components/IrvRoundBreakdown";
import { VelocitySparkChart } from "@/components/VelocitySparkChart";
import { IntegrityVerifier } from "@/components/IntegrityVerifier";
import { PollStatusBadge, VotingTypeBadge } from "@/components/StatusBadge";
import { ErrorStatePanel } from "@/components/PollStateViews";
import { formatDateTime, formatNumber, formatPercent, VISIBILITY_LABELS } from "@/lib/format";
import type { PollDetailDTO, PollResultsDTO } from "@/lib/types";

type ViewSection = "all" | "charts" | "insights" | "audit";

export default function ResultsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [detail, setDetail] = useState<PollDetailDTO | null>(null);
  const [results, setResults] = useState<PollResultsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [viewSection, setViewSection] = useState<ViewSection>("all");

  const loadData = useCallback(async () => {
    try {
      const [detailRes, resRes] = await Promise.all([
        fetch(`/api/v1/polls/${encodeURIComponent(slug)}`, { cache: "no-store" }),
        fetch(`/api/v1/polls/${encodeURIComponent(slug)}/results`, { cache: "no-store" }),
      ]);
      const detailJson = (await detailRes.json()) as {
        data?: PollDetailDTO;
        error?: { message: string };
      };
      const resJson = (await resRes.json()) as {
        data?: PollResultsDTO;
        error?: { message: string };
      };

      if (!detailRes.ok || !detailJson.data || !resRes.ok || !resJson.data) {
        setError(detailJson.error?.message ?? resJson.error?.message ?? "Gagal memuat hasil polling.");
        return;
      }

      setDetail(detailJson.data);
      setResults(resJson.data);
      setError(null);
    } catch {
      setError("Koneksi terputus saat memuat analitik polling.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) await loadData();
    }
    init();
    return () => {
      active = false;
    };
  }, [loadData]);

  useEffect(() => {
    const es = new EventSource(`/api/v1/polls/${encodeURIComponent(slug)}/stream`);
    es.addEventListener("connected", () => setLiveConnected(true));
    es.addEventListener("vote_recorded", () => {
      loadData();
    });
    es.addEventListener("status_changed", () => {
      loadData();
    });
    es.onerror = () => setLiveConnected(false);

    return () => {
      es.close();
    };
  }, [slug, loadData]);

  const optionLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (detail) {
      for (const opt of detail.options) {
        map[opt.id] = opt.label;
      }
    }
    return map;
  }, [detail]);

  if (loading) {
    return (
      <output className="mx-auto block max-w-6xl space-y-5 px-4 py-8 sm:px-6" aria-label="Memuat analitik hasil">
        <div className="h-8 w-1/2 animate-pulse rounded bg-[#e5e0d5]" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface-card h-24 animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="surface-card h-72 animate-pulse rounded-2xl" />
      </output>
    );
  }

  if (error || !detail || !results) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e]">
          <ArrowLeft className="h-4 w-4" /> Kembali
        </Link>
        <ErrorStatePanel message={error ?? "Hasil tidak tersedia."} onRetry={loadData} />
      </div>
    );
  }

  const quorumPct = Math.min(
    100,
    Math.round((results.totalVotes / Math.max(1, results.quorumTarget)) * 100),
  );
  const showCharts = viewSection === "all" || viewSection === "charts";
  const showInsights = viewSection === "all" || viewSection === "insights";
  const showAudit = viewSection === "all" || viewSection === "audit";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/p/${detail.slug}`}
          className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#57534e] hover:text-[#141413]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Bilik Suara
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              liveConnected
                ? "border-[#1b4d3e]/25 bg-[#e6f0ec] text-[#133a2e]"
                : "border-[#e5e0d5] bg-[#fffdf9] text-[#78716c]"
            }`}
          >
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            {liveConnected ? "SSE Live Aktif" : "Menyambungkan..."}
          </span>

          <Link
            href={`/p/${detail.slug}/present`}
            className="btn-tactile focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 text-xs font-semibold text-[#fffdf9] hover:bg-[#292825]"
          >
            <MonitorPlay className="h-4 w-4 text-[#d4a359]" aria-hidden="true" />
            Mode Proyektor
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-tactile focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Cetak PDF
          </button>

          {detail.isOwner && (
            <a
              href={`/api/v1/polls/${encodeURIComponent(detail.slug)}/export?format=csv`}
              className="btn-tactile focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Unduh CSV
            </a>
          )}
        </div>
      </div>

      <header className="print-card surface-card rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <PollStatusBadge status={detail.status} />
          <VotingTypeBadge type={detail.votingType} />
          <span className="rounded-full border border-[#e5e0d5] bg-[#f6f4ef] px-2.5 py-0.5 text-[11px] font-medium text-[#57534e]">
            {VISIBILITY_LABELS[detail.resultVisibility]}
          </span>
        </div>
        <h1 className="font-editorial mt-3 text-2xl font-bold text-[#141413] sm:text-3xl">
          {detail.title}
        </h1>
        {detail.description && (
          <p className="mt-1.5 max-w-3xl text-sm text-[#57534e]">{detail.description}</p>
        )}
        <p className="mt-3 text-xs text-[#78716c]">
          Diperbarui {formatDateTime(results.updatedAt)} · Penyelenggara: {detail.creatorName}
        </p>
      </header>

      <section aria-label="Ringkasan indikator utama" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="print-card surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-[#78716c]">Total Suara Sah</p>
          <p className="font-mono-code mt-1.5 text-3xl font-bold text-[#141413] tabular">
            {formatNumber(results.totalVotes)}
          </p>
          <p className="mt-1 text-xs text-[#78716c]">Tercatat pada rantai audit</p>
        </div>

        <div className="print-card surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-[#78716c]">Status Kuorum</p>
          <p className="font-mono-code mt-1.5 flex items-baseline gap-2 text-3xl font-bold text-[#141413] tabular">
            {quorumPct}%
            <span className="font-sans text-xs font-medium text-[#78716c]">
              ({formatNumber(results.totalVotes)} / {formatNumber(results.quorumTarget)})
            </span>
          </p>
          <p className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${results.quorumReached ? "text-[#1b4d3e]" : "text-[#b86b29]"}`}>
            {results.quorumReached ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Kuorum Tercapai
              </>
            ) : (
              "Menuju Target Kuorum"
            )}
          </p>
        </div>

        <div className="print-card surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-[#78716c]">Pemimpin Saat Ini</p>
          <p className="mt-1.5 truncate text-base font-bold text-[#141413]">
            {!results.visible
              ? "Terkunci"
              : results.irv?.winnerOptionId
                ? optionLabelMap[results.irv.winnerOptionId]
                : results.tallies[0]?.votes
                  ? results.tallies[0].label
                  : "Belum ada suara"}
          </p>
          <p className="mt-1 text-xs text-[#78716c]">
            {results.votingType === "RANKED" ? "Berdasarkan hasil akhir IRV" : "Peringkat teratas"}
          </p>
        </div>

        <div className="print-card surface-card rounded-2xl p-4">
          <p className="text-xs font-medium text-[#78716c]">Integritas Kriptografis</p>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-base font-bold text-[#1b4d3e]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            SHA-256 Chain
          </p>
          <p className="font-mono-code mt-1 truncate text-[11px] text-[#78716c]">
            {results.headHash ? `Head: ${results.headHash.slice(0, 18)}…` : "Menunggu suara pertama"}
          </p>
        </div>
      </section>

      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#e5e0d5] bg-[#fffdf9] p-1.5" role="tablist" aria-label="Pilih tampilan analitik">
        {(
          [
            { id: "all", label: "Semua Panel" },
            { id: "charts", label: results.irv ? "Grafik & Eliminasi IRV" : "Grafik Hasil" },
            { id: "insights", label: "Tren & Segmen" },
            { id: "audit", label: "Audit SHA-256 & Struk" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={viewSection === tab.id}
            onClick={() => setViewSection(tab.id)}
            className={`btn-tactile focus-ring min-h-9 rounded-xl px-4 text-xs font-semibold transition-colors ${
              viewSection === tab.id
                ? "bg-[#141413] text-[#fffdf9]"
                : "text-[#57534e] hover:bg-[#f6f4ef] hover:text-[#141413]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!results.visible ? (
        <section className="rounded-2xl border border-[#b86b29]/30 bg-[#f7efe5] p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-[#b86b29]" aria-hidden="true" />
          <h2 className="font-editorial mt-3 text-xl font-bold text-[#141413]">
            Hasil Sementara Disembunyikan (Anti Bandwagon Bias)
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[#57534e]">
            {results.hiddenReason}
          </p>
          {detail.status === "ACTIVE" && !detail.viewerHasVoted && (
            <Link
              href={`/p/${detail.slug}`}
              className="btn-tactile focus-ring mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#141413] px-5 text-sm font-semibold text-[#fffdf9]"
            >
              <Vote className="h-4 w-4" />
              Berikan Suara Anda Sekarang
            </Link>
          )}
        </section>
      ) : (
        <>
          <div className={`space-y-6 ${showCharts ? "block" : "hidden print-show"}`}>
            <section className="print-card surface-card rounded-2xl p-6">
              <h2 className="mb-4 text-base font-bold text-[#141413]">
                Distribusi Hasil Perolehan Suara
              </h2>
              <HorizontalBarChart
                tallies={results.tallies}
                votingType={results.votingType}
                totalVotes={results.totalVotes}
                winnerOptionId={results.irv?.winnerOptionId ?? null}
              />
            </section>

            {results.irv && (
              <section className="print-card surface-card rounded-2xl p-6">
                <IrvRoundBreakdown irv={results.irv} optionLabelMap={optionLabelMap} />
              </section>
            )}
          </div>

          <div className={`grid gap-5 lg:grid-cols-2 ${showInsights ? "grid" : "hidden print-show"}`}>
            <section className="print-card surface-card rounded-2xl p-6">
              <h2 className="mb-3 text-sm font-bold text-[#141413]">
                Kecepatan &amp; Tren Partisipasi
              </h2>
              <VelocitySparkChart buckets={results.velocity} />
            </section>

            <section className="print-card surface-card rounded-2xl p-6">
              <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#141413]">
                <Users className="h-4 w-4 text-[#1b4d3e]" aria-hidden="true" />
                Sebaran per Kelompok (K-Anonymity &ge; {results.kAnonymityThreshold})
              </h2>
              {results.segments.length === 0 ? (
                <p className="mt-3 text-xs text-[#78716c]">
                  Belum ada data segmen kelompok yang tercatat pada polling ini.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {results.segments.map((seg) => (
                    <div
                      key={seg.segment}
                      className="rounded-xl border border-[#e5e0d5] bg-[#f6f4ef] p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[#141413]">
                        <span>{seg.segment}</span>
                        <span className="font-mono-code tabular">{formatNumber(seg.totalVotes)} suara</span>
                      </div>
                      {seg.suppressed ? (
                        <p className="mt-1.5 text-xs text-[#8a4c16]">
                          Rincian disembunyikan otomatis (responden &lt; {results.kAnonymityThreshold}) demi menjaga anonimitas pemilih.
                        </p>
                      ) : (
                        <div className="mt-2 space-y-1">
                          {seg.options.slice(0, 3).map((opt) => (
                            <div
                              key={opt.optionId}
                              className="flex items-center justify-between text-xs text-[#57534e]"
                            >
                              <span className="truncate pr-2">{opt.label}</span>
                              <span className="font-mono-code shrink-0 font-semibold text-[#141413] tabular">
                                {formatPercent(opt.percentage)} ({opt.votes})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <section
        aria-label="Audit kriptografis dan verifikasi struk"
        className={showAudit ? "block" : "hidden print-show"}
      >
        <IntegrityVerifier
          slug={detail.slug}
          initialHeadHash={results.headHash}
          totalVotes={results.totalVotes}
        />
      </section>
    </div>
  );
}

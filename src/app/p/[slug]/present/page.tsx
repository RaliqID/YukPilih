"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  Minimize2,
  Radio,
  Users,
} from "lucide-react";
import { HorizontalBarChart } from "@/components/HorizontalBarChart";
import { QrCodeCanvas } from "@/components/QrCodeCanvas";
import { formatNumber, formatPin, VOTING_TYPE_LABELS } from "@/lib/format";
import type { PollDetailDTO, PollResultsDTO } from "@/lib/types";

export default function PresentPage({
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
  const [revealResults, setRevealResults] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [joinUrl, setJoinUrl] = useState("");

  const loadData = useCallback(async () => {
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      if (origin) setJoinUrl(`${origin}/p/${slug}`);
      const [detailRes, resRes] = await Promise.all([
        fetch(`/api/v1/polls/${encodeURIComponent(slug)}`, { cache: "no-store" }),
        fetch(`/api/v1/polls/${encodeURIComponent(slug)}/results?projector=1`, {
          cache: "no-store",
        }),
      ]);
      const dJson = (await detailRes.json()) as {
        data?: PollDetailDTO;
        error?: { message: string };
      };
      const rJson = (await resRes.json()) as {
        data?: PollResultsDTO;
        error?: { message: string };
      };

      if (!detailRes.ok || !dJson.data || !resRes.ok || !rJson.data) {
        setError(dJson.error?.message ?? rJson.error?.message ?? "Gagal memuat mode proyektor.");
        return;
      }
      setDetail(dJson.data);
      setResults(rJson.data);
      setError(null);
    } catch {
      setError("Koneksi server terputus.");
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

    return () => es.close();
  }, [slug, loadData]);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      console.error("[Projector] Gagal mengubah mode fullscreen:", err);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#131311] text-[#b6b0a4]">
        Menyiapkan Layar Proyektor Live...
      </div>
    );
  }

  if (error || !detail || !results) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#131311] px-6 text-center text-[#ece9e2]">
        <p className="text-lg font-bold">{error ?? "Polling tidak ditemukan."}</p>
        <Link
          href="/"
          className="rounded-xl bg-[#f6f4ef] px-4 py-2 text-sm font-semibold text-[#141413]"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const quorumPct = Math.min(
    100,
    Math.round((results.totalVotes / Math.max(1, results.quorumTarget)) * 100),
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[#131311] text-[#ece9e2]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a2925] px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-3">
          <Link
            href={`/p/${detail.slug}/results`}
            className="btn-tactile focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#3a3832] bg-[#1c1b18] px-3 text-xs font-semibold text-[#ece9e2] hover:bg-[#292825]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Keluar Proyektor
          </Link>
          <span className="font-mono-code text-xs font-semibold text-[#a8a29e]">
            YukPilih Live · {VOTING_TYPE_LABELS[detail.votingType]}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              liveConnected
                ? "border-[#3d9978]/40 bg-[#1b4d3e]/35 text-[#a7f3d0]"
                : "border-[#d4a359]/40 bg-[#b86b29]/20 text-[#f7efe5]"
            }`}
          >
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            {liveConnected ? "LIVE SSE TERHUBUNG" : "MENYAMBUNGKAN..."}
          </span>

          <button
            type="button"
            onClick={() => setRevealResults((prev) => !prev)}
            className="btn-tactile focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#3a3832] bg-[#1c1b18] px-3.5 text-xs font-semibold text-[#ece9e2] hover:bg-[#292825]"
          >
            {revealResults ? (
              <>
                <EyeOff className="h-4 w-4 text-[#d4a359]" aria-hidden="true" />
                Sembunyikan Grafik
              </>
            ) : (
              <>
                <Eye className="h-4 w-4 text-[#3d9978]" aria-hidden="true" />
                Tampilkan Hasil
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Keluar layar penuh" : "Masuk layar penuh"}
            className="btn-tactile focus-ring inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#3a3832] bg-[#1c1b18] text-[#ece9e2] hover:bg-[#292825]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-8 px-5 py-8 sm:px-8 lg:grid-cols-12 lg:items-center">
        <aside className="flex flex-col items-center rounded-3xl border border-[#2a2925] bg-[#1c1b18] p-6 text-center lg:col-span-4">
          <p className="font-mono-code text-[11px] font-semibold tracking-[0.2em] text-[#d4a359] uppercase">
            Scan QR atau Masukkan PIN
          </p>
          <p className="font-mono-code mt-2 text-4xl font-extrabold tracking-[0.18em] text-[#fffdf9] sm:text-5xl tabular">
            {formatPin(detail.joinPin)}
          </p>

          <div className="mt-6">
            <QrCodeCanvas
              value={joinUrl || `http://localhost:4310/p/${detail.slug}`}
              size={220}
              label={`QR Code bergabung ke ${detail.title}`}
            />
          </div>

          <p className="font-mono-code mt-4 break-all text-xs text-[#a8a29e]">
            {joinUrl}
          </p>

          <div className="mt-6 w-full rounded-2xl border border-[#2a2925] bg-[#131311] p-4">
            <div className="flex items-center justify-between text-xs text-[#a8a29e]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Users className="h-4 w-4 text-[#d4a359]" aria-hidden="true" />
                Suara Masuk
              </span>
              <span className="font-mono-code font-bold text-[#ece9e2] tabular">{quorumPct}% Kuorum</span>
            </div>
            <p className="font-mono-code mt-1 text-left text-4xl font-extrabold text-[#fffdf9] tabular">
              {formatNumber(results.totalVotes)}
              <span className="ml-2 font-sans text-sm font-normal text-[#78716c]">
                / {formatNumber(results.quorumTarget)}
              </span>
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#2a2925]">
              <div
                className="bar-fill h-full rounded-full bg-[#3d9978]"
                style={{ width: `${quorumPct}%` }}
              />
            </div>
          </div>
        </aside>

        <section className="space-y-6 lg:col-span-8">
          <div>
            <h1 className="font-editorial text-2xl leading-tight font-bold text-[#fffdf9] sm:text-4xl">
              {detail.title}
            </h1>
            {detail.description && (
              <p className="mt-2 text-sm text-[#b6b0a4] sm:text-base">{detail.description}</p>
            )}
          </div>

          <div className="rounded-3xl border border-[#2a2925] bg-[#1c1b18] p-6 sm:p-8">
            {!results.visible ? (
              <div className="py-12 text-center">
                <Lock className="mx-auto h-10 w-10 text-[#d4a359]" aria-hidden="true" />
                <h2 className="font-editorial mt-3 text-xl font-bold text-[#fffdf9]">
                  Mode Hasil Terkunci (Anti Bandwagon)
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#b6b0a4]">
                  {results.hiddenReason}
                </p>
              </div>
            ) : !revealResults ? (
              <div className="py-12 text-center">
                <EyeOff className="mx-auto h-10 w-10 text-[#d4a359]" aria-hidden="true" />
                <h2 className="font-editorial mt-3 text-xl font-bold text-[#fffdf9]">
                  Grafik Disembunyikan Sementara
                </h2>
                <p className="mt-2 text-sm text-[#a8a29e]">
                  Suara tetap masuk secara real-time ({formatNumber(results.totalVotes)} suara). Klik &ldquo;Tampilkan Hasil&rdquo; untuk membuka grafik.
                </p>
              </div>
            ) : results.tallies.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#a8a29e]">
                Belum ada opsi yang tersedia untuk ditampilkan.
              </div>
            ) : (
              <HorizontalBarChart
                tallies={results.tallies}
                votingType={results.votingType}
                totalVotes={results.totalVotes}
                winnerOptionId={results.irv?.winnerOptionId ?? null}
                dark
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Layers,
  Link2,
  MonitorPlay,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { formatNumber, formatPercent } from "@/lib/format";
import type { AuditChainVerification, PollResultsDTO } from "@/lib/types";

type TabId = "live" | "irv" | "audit";

export function InteractiveShowcase() {
  const [activeTab, setActiveTab] = useState<TabId>("live");
  const [results, setResults] = useState<PollResultsDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [irvRoundIdx, setIrvRoundIdx] = useState(0);
  const [audit, setAudit] = useState<AuditChainVerification | null>(null);
  const [auditBusy, setAuditBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadFeatured() {
      try {
        const res = await fetch(
          "/api/v1/polls/pemilihan-ketua-osis-2026/results",
          { cache: "no-store" },
        );
        if (!res.ok) {
          if (active) setError("Pratinjau langsung tidak tersedia.");
          return;
        }
        const json = (await res.json()) as { data?: PollResultsDTO };
        if (active && json.data) {
          setResults(json.data);
          setError(null);
        }
      } catch {
        if (active) setError("Gagal memuat pratinjau langsung.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadFeatured();
    return () => {
      active = false;
    };
  }, []);

  async function triggerLiveAudit() {
    setAuditBusy(true);
    try {
      const res = await fetch(
        "/api/v1/polls/pemilihan-ketua-osis-2026/verify-integrity",
        { cache: "no-store" },
      );
      const json = (await res.json()) as { data?: AuditChainVerification };
      if (res.ok && json.data) {
        setAudit(json.data);
      }
    } catch {
      setError("Audit gagal dijalankan.");
    } finally {
      setAuditBusy(false);
    }
  }

  const rounds = results?.irv?.rounds ?? [];
  const currentRound = rounds[Math.min(irvRoundIdx, Math.max(0, rounds.length - 1))];

  return (
    <div className="rounded-2xl border border-[#2a2925] bg-[#141413] p-5 text-[#ece9e2] shadow-lg sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2a2925] pb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-[#3d9978]" aria-hidden="true" />
          <span className="font-mono-code text-[11px] font-semibold tracking-wider text-[#b6b0a4] uppercase">
            Pratinjau Interaktif · Data Nyata
          </span>
        </div>
        <div
          className="inline-flex rounded-lg border border-[#2a2925] bg-[#1c1b18] p-0.5"
          role="tablist"
          aria-label="Mode pratinjau interaktif"
        >
          {(
            [
              { id: "live", label: "Live", icon: Radio },
              { id: "irv", label: "IRV", icon: Layers },
              { id: "audit", label: "SHA-256", icon: ShieldCheck },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`btn-tactile focus-ring inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                activeTab === id
                  ? "bg-[#f6f4ef] text-[#141413]"
                  : "text-[#a8a29e] hover:text-[#ece9e2]"
              }`}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3 py-6" aria-busy="true">
          <div className="h-5 w-2/3 animate-pulse rounded bg-[#292825]" />
          <div className="h-3 w-full animate-pulse rounded-full bg-[#292825]" />
          <div className="h-3 w-4/5 animate-pulse rounded-full bg-[#292825]" />
          <div className="h-3 w-3/5 animate-pulse rounded-full bg-[#292825]" />
        </div>
      ) : error || !results || results.tallies.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#a8a29e]">
          {error ?? "Belum ada polling aktif untuk ditampilkan."}
        </div>
      ) : activeTab === "live" ? (
        <div className="animate-enter mt-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-[#d4a359]">
                PIN 202-601 · {formatNumber(results.totalVotes)} suara masuk
              </p>
              <h3 className="font-editorial mt-0.5 text-base font-bold text-[#fffdf9]">
                {results.title}
              </h3>
            </div>
          </div>

          <ul className="space-y-3" aria-label="Perolehan suara sementara">
            {results.tallies.map((t, idx) => (
              <li key={t.optionId} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#ece9e2]">{t.label}</span>
                  <span className="font-mono-code shrink-0 font-semibold text-[#d4a359] tabular">
                    {formatPercent(t.percentage)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#262522]">
                  <div
                    className="bar-fill h-full rounded-full"
                    style={{
                      width: `${Math.max(4, t.percentage)}%`,
                      backgroundColor: idx === 0 ? "#3d9978" : idx === 1 ? "#d4a359" : "#78716c",
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href={`/p/${results.slug}`}
              className="btn-tactile focus-ring inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#f6f4ef] px-3.5 text-xs font-bold text-[#141413] hover:bg-white"
            >
              Ikut Memilih
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href={`/p/${results.slug}/present`}
              className="btn-tactile focus-ring inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#3a3832] bg-[#1c1b18] px-3.5 text-xs font-semibold text-[#ece9e2] hover:bg-[#292825]"
            >
              <MonitorPlay className="h-3.5 w-3.5 text-[#d4a359]" aria-hidden="true" />
              Proyektor
            </Link>
          </div>
        </div>
      ) : activeTab === "irv" ? (
        <div className="animate-enter mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#b6b0a4]">
              Klik ronde untuk melihat transfer suara otomatis:
            </p>
            <div className="flex gap-1">
              {rounds.map((r, idx) => (
                <button
                  key={r.roundNumber}
                  type="button"
                  onClick={() => setIrvRoundIdx(idx)}
                  className={`btn-tactile focus-ring min-h-8 rounded-md px-2.5 text-[11px] font-semibold tabular ${
                    idx === irvRoundIdx
                      ? "bg-[#d4a359] text-[#141413]"
                      : "border border-[#3a3832] bg-[#1c1b18] text-[#b6b0a4] hover:text-white"
                  }`}
                >
                  R{r.roundNumber}
                </button>
              ))}
            </div>
          </div>

          {currentRound && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-[#a8a29e] tabular">
                <span>Ronde {currentRound.roundNumber} dari {rounds.length}</span>
                <span>Target Mayoritas: &ge; {currentRound.majorityThreshold} suara</span>
              </div>
              {currentRound.standings.map((s) => {
                const isWinner = currentRound.winnerOptionId === s.optionId;
                const isOut = currentRound.eliminatedOptionId === s.optionId;
                return (
                  <div
                    key={s.optionId}
                    className={`rounded-lg border px-3 py-2 ${
                      isWinner
                        ? "border-[#3d9978]/50 bg-[#1b4d3e]/25"
                        : isOut
                          ? "border-[#9f1239]/40 bg-[#9f1239]/15"
                          : "border-[#2a2925] bg-[#1c1b18]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-[#ece9e2]">
                        {s.label}
                        {isWinner ? " · Pemenang" : isOut ? " · Eliminasi" : ""}
                      </span>
                      <span className="font-mono-code shrink-0 font-bold tabular text-[#f6f4ef]">
                        {formatPercent(s.percentage)} ({s.votes})
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#2a2925]">
                      <div
                        className="bar-fill h-full rounded-full"
                        style={{
                          width: `${s.percentage}%`,
                          backgroundColor: isWinner ? "#3d9978" : isOut ? "#e11d48" : "#d4a359",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Link
            href={`/p/${results.slug}/results`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#d4a359] hover:underline"
          >
            Lihat detail transfer suara lengkap
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="animate-enter mt-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#b6b0a4]">
              Rantai kriptografis suara ({formatNumber(results.totalVotes)} blok):
            </p>
            <button
              type="button"
              onClick={triggerLiveAudit}
              disabled={auditBusy}
              className="btn-tactile focus-ring inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[#1b4d3e] px-3 text-xs font-semibold text-[#fffdf9] hover:bg-[#236350] disabled:opacity-60"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {auditBusy ? "Memeriksa..." : "Verifikasi Sekarang"}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {["GENESIS", "#1", "#2", "...", `#${results.totalVotes}`].map((node, idx) => (
              <div key={node} className="flex items-center gap-1.5">
                <span
                  className={`font-mono-code rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    audit?.valid
                      ? "border-[#3d9978]/50 bg-[#1b4d3e]/35 text-[#a7f3d0]"
                      : "border-[#3a3832] bg-[#1c1b18] text-[#d6d3cd]"
                  }`}
                >
                  {node}
                </span>
                {idx < 4 && (
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-[#78716c]" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-[#2a2925] bg-[#1c1b18] p-3">
            <p className="text-[10px] font-semibold tracking-wider text-[#78716c] uppercase">
              Head SHA-256 Digest
            </p>
            <p className="font-mono-code mt-1 break-all text-[11px] text-[#d4a359]">
              {results.headHash ?? "Belum ada blok"}
            </p>
          </div>

          {audit && (
            <output className="flex items-center gap-2 rounded-lg border border-[#3d9978]/40 bg-[#1b4d3e]/25 px-3 py-2 text-xs font-medium text-[#d1fae5]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3d9978]" aria-hidden="true" />
              {audit.valid
                ? `Valid — ${audit.totalChecked} blok cocok 100% tanpa manipulasi.`
                : audit.reason}
            </output>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { ArrowRight, Award, Layers, XCircle } from "lucide-react";
import { formatNumber, formatPercent } from "@/lib/format";
import type { IrvResult } from "@/lib/types";

interface IrvRoundBreakdownProps {
  irv: IrvResult;
  optionLabelMap: Record<string, string>;
  isLoading?: boolean;
  error?: string | null;
}

export function IrvRoundBreakdown({
  irv,
  optionLabelMap,
  isLoading = false,
  error = null,
}: IrvRoundBreakdownProps) {
  const [selectedRoundIdx, setSelectedRoundIdx] = useState(
    Math.max(0, irv.rounds.length - 1),
  );

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-5 w-2/3 animate-pulse rounded bg-[#e5e0d5]" />
        <div className="h-20 w-full animate-pulse rounded-lg bg-[#eeebe3]" />
      </div>
    );
  }

  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-[#9f1239]/25 bg-[#fdf2f4] px-3.5 py-2.5 text-xs font-medium text-[#9f1239]">
        {error}
      </p>
    );
  }

  if (irv.rounds.length === 0) {
    return (
      <p className="text-sm text-[#78716c]">
        Belum ada surat suara peringkat yang masuk untuk dihitung dengan metode Instant-Runoff Voting.
      </p>
    );
  }

  const activeRound = irv.rounds[Math.min(selectedRoundIdx, irv.rounds.length - 1)];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="inline-flex items-center gap-2 text-base font-bold text-[#141413]">
            <Layers className="h-4 w-4 text-[#1b4d3e]" aria-hidden="true" />
            Simulasi Eliminasi Instant-Runoff Voting (IRV)
          </h3>
          <p className="mt-0.5 text-xs text-[#57534e]">
            Pilih ronde di samping untuk menelusuri eliminasi opsi terendah dan perpindahan suara menuju mayoritas &gt;50%.
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-1.5" role="tablist" aria-label="Pilih ronde perhitungan IRV">
          {irv.rounds.map((round, idx) => (
            <button
              key={round.roundNumber}
              type="button"
              role="tab"
              aria-selected={idx === selectedRoundIdx}
              onClick={() => setSelectedRoundIdx(idx)}
              className={`btn-tactile focus-ring min-h-9 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                idx === selectedRoundIdx
                  ? "border-[#141413] bg-[#141413] text-[#fffdf9]"
                  : "border-[#d3ccbe] bg-[#fffdf9] text-[#57534e] hover:bg-[#f6f4ef]"
              }`}
            >
              Ronde {round.roundNumber}
              {round.winnerOptionId ? " · Final" : ""}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5e0d5] bg-[#f6f4ef] px-4 py-3">
          <p className="text-[11px] font-semibold tracking-wide text-[#78716c] uppercase">
            Ambang Mayoritas (&gt;50%)
          </p>
          <p className="font-mono-code mt-1 text-lg font-bold text-[#141413] tabular">
            {formatNumber(activeRound.majorityThreshold)} suara
          </p>
        </div>
        <div className="rounded-xl border border-[#e5e0d5] bg-[#f6f4ef] px-4 py-3">
          <p className="text-[11px] font-semibold tracking-wide text-[#78716c] uppercase">
            Surat Suara Aktif
          </p>
          <p className="font-mono-code mt-1 text-lg font-bold text-[#141413] tabular">
            {formatNumber(activeRound.activeBallots)}
          </p>
        </div>
        <div className="rounded-xl border border-[#e5e0d5] bg-[#f6f4ef] px-4 py-3">
          <p className="text-[11px] font-semibold tracking-wide text-[#78716c] uppercase">
            Exhausted Ballots
          </p>
          <p className="font-mono-code mt-1 text-lg font-bold text-[#141413] tabular">
            {formatNumber(activeRound.exhaustedBallots)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {activeRound.standings.map((row) => {
          const isWinner = activeRound.winnerOptionId === row.optionId;
          const isEliminated = activeRound.eliminatedOptionId === row.optionId;
          return (
            <div
              key={row.optionId}
              className={`rounded-xl border p-4 transition-colors ${
                isWinner
                  ? "border-[#1b4d3e]/35 bg-[#e6f0ec]/70"
                  : isEliminated
                    ? "border-[#9f1239]/25 bg-[#fdf2f4]/70"
                    : "border-[#e5e0d5] bg-[#fffdf9]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#141413]">{row.label}</span>
                  {isWinner && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1b4d3e] px-2.5 py-0.5 text-[11px] font-semibold text-[#fffdf9]">
                      <Award className="h-3 w-3" aria-hidden="true" />
                      Pemenang Mayoritas
                    </span>
                  )}
                  {isEliminated && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#9f1239]/25 bg-[#fdf2f4] px-2.5 py-0.5 text-[11px] font-semibold text-[#9f1239]">
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                      Tereliminasi
                    </span>
                  )}
                </div>
                <span className="font-mono-code text-sm font-bold text-[#141413] tabular">
                  {formatPercent(row.percentage)}{" "}
                  <span className="font-sans font-normal text-[#78716c]">
                    ({formatNumber(row.votes)} suara)
                  </span>
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#e5e0d5]">
                <div
                  className="bar-fill h-full rounded-full"
                  style={{
                    width: `${Math.min(100, row.percentage)}%`,
                    backgroundColor: isWinner ? "#1b4d3e" : isEliminated ? "#9f1239" : "#b86b29",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {activeRound.eliminatedOptionId && activeRound.transfers.length > 0 && (
        <div className="rounded-xl border border-[#b86b29]/30 bg-[#f7efe5] p-4">
          <p className="text-xs font-bold tracking-wide text-[#8a4c16] uppercase">
            Transfer Suara dari {optionLabelMap[activeRound.eliminatedOptionId] ?? activeRound.eliminatedOptionId}
          </p>
          <ul className="mt-2 space-y-1.5 text-sm text-[#432818]">
            {activeRound.transfers.map((tr, i) => (
              <li key={i} className="flex items-center gap-2 tabular">
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#b86b29]" aria-hidden="true" />
                <span>
                  <strong className="font-mono-code">+{formatNumber(tr.count)} suara</strong> dialihkan ke{" "}
                  <strong>
                    {tr.toOptionId ? (optionLabelMap[tr.toOptionId] ?? tr.toOptionId) : "Exhausted (tidak memilih lanjutan)"}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

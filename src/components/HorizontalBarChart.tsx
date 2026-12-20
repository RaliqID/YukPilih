"use client";

import { useState } from "react";
import { BarChart3, Star, Table2 } from "lucide-react";
import { formatNumber, formatPercent } from "@/lib/format";
import type { OptionTally, VotingType } from "@/lib/types";

interface HorizontalBarChartProps {
  tallies: OptionTally[];
  votingType: VotingType;
  totalVotes: number;
  winnerOptionId?: string | null;
  dark?: boolean;
  caption?: string;
  isLoading?: boolean;
  error?: string | null;
}

export function HorizontalBarChart({
  tallies,
  votingType,
  totalVotes,
  winnerOptionId,
  dark = false,
  caption,
  isLoading = false,
  error = null,
}: HorizontalBarChartProps) {
  const [showTable, setShowTable] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-5 w-1/2 animate-pulse rounded bg-[#e5e0d5]" />
        <div className="h-3 w-full animate-pulse rounded-full bg-[#eeebe3]" />
        <div className="h-3 w-4/5 animate-pulse rounded-full bg-[#eeebe3]" />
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

  if (tallies.length === 0) {
    return (
      <p className={`text-sm ${dark ? "text-[#a8a29e]" : "text-[#78716c]"}`}>
        Belum ada opsi pilihan untuk ditampilkan.
      </p>
    );
  }

  const maxPct = Math.max(100, ...tallies.map((t) => t.percentage));

  return (
    <figure className="space-y-4">
      {!dark && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <figcaption className="text-xs font-medium text-[#57534e]">
            {caption ??
              (votingType === "RANKED"
                ? "Distribusi Pilihan Pertama (urutan tertinggi ke terendah, skala 0–100%)."
                : votingType === "RATING"
                  ? "Rata-rata skor penilaian per aspek (skala 0–5,00)."
                  : "Perbandingan suara antar opsi (diurutkan dari tertinggi, baseline nol).")}
          </figcaption>
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            className="no-print btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#d3ccbe] bg-[#fffdf9] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#f6f4ef]"
          >
            {showTable ? (
              <>
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                Tampilan Grafik
              </>
            ) : (
              <>
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                Lihat sebagai Tabel
              </>
            )}
          </button>
        </div>
      )}

      {!showTable ? (
        <ul className={dark ? "space-y-5" : "space-y-4"} aria-label="Grafik hasil perolehan suara">
          {tallies.map((item, idx) => {
            const widthPct =
              votingType === "RATING"
                ? Math.min(100, ((item.averageRating ?? 0) / 5) * 100)
                : Math.min(100, (item.percentage / maxPct) * 100);
            const isLeader =
              (winnerOptionId && item.optionId === winnerOptionId) ||
              (!winnerOptionId && idx === 0 && totalVotes > 0);

            return (
              <li key={item.optionId} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-semibold ${
                          dark ? "text-lg text-[#ece9e2] sm:text-xl" : "text-sm text-[#141413]"
                        }`}
                      >
                        {item.label}
                      </span>
                      {isLeader && (
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            dark
                              ? "border border-[#3d9978]/40 bg-[#1b4d3e]/40 text-[#a7f3d0]"
                              : "border border-[#1b4d3e]/25 bg-[#e6f0ec] text-[#133a2e]"
                          }`}
                        >
                          {winnerOptionId ? "Pemenang Mayoritas" : "Unggul"}
                        </span>
                      )}
                    </div>
                    {!dark && item.description && (
                      <p className="mt-0.5 text-xs text-[#78716c]">{item.description}</p>
                    )}
                  </div>

                  <div className="shrink-0 text-right tabular">
                    {votingType === "RATING" ? (
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          dark ? "text-xl text-[#ece9e2]" : "text-sm text-[#141413]"
                        }`}
                      >
                        <Star className="h-3.5 w-3.5 fill-[#b86b29] text-[#b86b29]" aria-hidden="true" />
                        {(item.averageRating ?? 0).toFixed(2)} / 5
                      </span>
                    ) : (
                      <span
                        className={`font-mono-code font-bold ${
                          dark ? "text-2xl text-[#ece9e2]" : "text-sm text-[#141413]"
                        }`}
                      >
                        {formatPercent(item.percentage)}
                      </span>
                    )}
                    <span className={`ml-2 text-xs ${dark ? "text-[#a8a29e]" : "text-[#78716c]"}`}>
                      ({formatNumber(item.votes)} suara)
                    </span>
                  </div>
                </div>

                <div
                  className={`w-full overflow-hidden rounded-full ${
                    dark ? "h-4 bg-[#262522]" : "h-2.5 bg-[#eeebe3]"
                  }`}
                >
                  <div
                    className="bar-fill h-full rounded-full"
                    style={{
                      width: `${Math.max(item.votes > 0 ? 2 : 0, widthPct)}%`,
                      backgroundColor: dark && idx === 0 ? "#3d9978" : dark && idx === 1 ? "#d4a359" : item.colorToken,
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#e5e0d5]">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Tabel hasil perolehan suara</caption>
            <thead className="bg-[#f6f4ef] text-xs font-semibold tracking-wide text-[#57534e] uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Peringkat</th>
                <th scope="col" className="px-4 py-3">Opsi Pilihan</th>
                <th scope="col" className="px-4 py-3 text-right">Suara</th>
                <th scope="col" className="px-4 py-3 text-right">
                  {votingType === "RATING" ? "Rata-rata (1-5)" : "Persentase"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e0d5] bg-[#fffdf9]">
              {tallies.map((item, idx) => (
                <tr key={item.optionId}>
                  <td className="font-mono-code px-4 py-3 font-medium text-[#78716c] tabular">
                    #{idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.colorToken }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#141413]">{item.label}</span>
                    </div>
                  </td>
                  <td className="font-mono-code px-4 py-3 text-right font-semibold text-[#141413] tabular">
                    {formatNumber(item.votes)}
                  </td>
                  <td className="font-mono-code px-4 py-3 text-right font-semibold text-[#141413] tabular">
                    {votingType === "RATING"
                      ? `${(item.averageRating ?? 0).toFixed(2)} / 5`
                      : formatPercent(item.percentage)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

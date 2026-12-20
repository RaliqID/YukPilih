"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/format";
import type { VelocityBucket } from "@/lib/types";

export function VelocitySparkChart({
  buckets,
  isLoading = false,
  error = null,
}: {
  buckets: VelocityBucket[];
  isLoading?: boolean;
  error?: string | null;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (isLoading) {
    return <div className="h-44 w-full animate-pulse rounded-xl bg-[#eeebe3]" aria-busy="true" />;
  }

  if (error) {
    return (
      <p role="alert" className="text-xs font-medium text-[#9f1239]">
        {error}
      </p>
    );
  }

  if (buckets.length === 0 || buckets.length < 2) {
    return (
      <p className="text-xs text-[#78716c]">
        Tren partisipasi per waktu akan tampil otomatis setelah minimal 2 periode suara tercatat.
      </p>
    );
  }

  const width = 560;
  const height = 168;
  const padX = 28;
  const padY = 20;
  const maxCum = Math.max(1, ...buckets.map((b) => b.cumulative));

  const points = buckets.map((b, idx) => {
    const x = padX + (idx / (buckets.length - 1)) * (width - padX * 2);
    const y = height - padY - (b.cumulative / maxCum) * (height - padY * 2);
    return { x, y, bucket: b, idx };
  });

  const activePoint =
    selectedIdx !== null && points[selectedIdx]
      ? points[selectedIdx]
      : points[points.length - 1];

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <figure className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e5e0d5] bg-[#f6f4ef] px-3 py-2 text-xs">
        <span className="font-medium text-[#57534e]">
          Periode: <strong className="text-[#141413]">{activePoint.bucket.bucketLabel}</strong>
        </span>
        <span className="font-mono-code font-semibold text-[#1b4d3e] tabular">
          +{formatNumber(activePoint.bucket.count)} baru · Total {formatNumber(activePoint.bucket.cumulative)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-40 w-full"
        aria-label={`Tren akumulasi suara dari ${buckets[0].cumulative} hingga ${buckets[buckets.length - 1].cumulative} suara`}
      >
        <title>Tren akumulasi suara masuk sepanjang waktu</title>
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#d3ccbe" strokeWidth="1" />
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="#e5e0d5" strokeDasharray="3 3" strokeWidth="1" />
        <path d={areaPath} fill="#1b4d3e" fillOpacity="0.11" />
        <path d={linePath} fill="none" stroke="#1b4d3e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p) => {
          const isActive = p.idx === activePoint.idx;
          return (
            <circle
              key={p.idx}
              cx={p.x}
              cy={p.y}
              r={isActive ? 5.5 : 3.5}
              fill={isActive ? "#b86b29" : "#1b4d3e"}
              stroke="#fffdf9"
              strokeWidth="1.5"
              className="cursor-pointer"
              onMouseEnter={() => setSelectedIdx(p.idx)}
              onClick={() => setSelectedIdx(p.idx)}
            >
              <title>
                {p.bucket.bucketLabel}: +{p.bucket.count} suara (total {p.bucket.cumulative})
              </title>
            </circle>
          );
        })}
        <text x={padX} y={padY - 6} fontSize="10" fill="#57534e">
          Maks: {formatNumber(maxCum)} suara
        </text>
        <text x={padX} y={height - 4} fontSize="10" fill="#78716c">
          {buckets[0].bucketLabel}
        </text>
        <text x={width - padX} y={height - 4} textAnchor="end" fontSize="10" fill="#78716c">
          {buckets[buckets.length - 1].bucketLabel}
        </text>
      </svg>
      <figcaption className="text-xs text-[#78716c]">
        Arahkan atau klik titik pada kurva untuk memeriksa lonjakan suara tiap periode.
      </figcaption>
    </figure>
  );
}

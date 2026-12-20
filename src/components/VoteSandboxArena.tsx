"use client";

import { useMemo, useState } from "react";
import { Award, Plus, RotateCcw, Sparkles, Volume2, VolumeX } from "lucide-react";
import { computeInstantRunoff } from "@/lib/irv-engine";
import { CanvasCelebration } from "@/components/CanvasCelebration";
import {
  isSoundEnabled,
  playBallotSuccessChord,
  playTapClick,
  toggleSoundEnabled,
} from "@/lib/sound";
import { formatPercent } from "@/lib/format";

const SANDBOX_OPTIONS = [
  { id: "A", label: "Kandidat Alpha", backup: "B", color: "#B86B29" },
  { id: "B", label: "Kandidat Beta", backup: "C", color: "#1B4D3E" },
  { id: "C", label: "Kandidat Gamma", backup: "B", color: "#6D3B5E" },
] as const;

const INITIAL_COUNTS: Record<"A" | "B" | "C", number> = { A: 4, B: 3, C: 2 };

export function VoteSandboxArena() {
  const [counts, setCounts] = useState<Record<"A" | "B" | "C", number>>(INITIAL_COUNTS);
  const [showRunoff, setShowRunoff] = useState(false);
  const [celebrateTick, setCelebrateTick] = useState(0);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const [isLoading] = useState(false);
  const [error] = useState<string | null>(null);

  const ballots = useMemo(() => {
    const list: string[][] = [];
    for (let i = 0; i < counts.A; i += 1) list.push(["A", "B", "C"]);
    for (let i = 0; i < counts.B; i += 1) list.push(["B", "C", "A"]);
    for (let i = 0; i < counts.C; i += 1) list.push(["C", "B", "A"]);
    return list;
  }, [counts]);

  const total = counts.A + counts.B + counts.C;
  const irv = useMemo(
    () =>
      computeInstantRunoff(
        SANDBOX_OPTIONS.map((o) => ({ id: o.id, label: o.label })),
        ballots,
      ),
    [ballots],
  );

  const pluralityLeader = useMemo(() => {
    return [...SANDBOX_OPTIONS]
      .map((o) => ({ ...o, votes: counts[o.id] }))
      .sort((x, y) => y.votes - x.votes)[0];
  }, [counts]);

  function dropBallot(id: "A" | "B" | "C") {
    playTapClick(id === "A" ? 480 : id === "B" ? 560 : 640);
    setCounts((prev) => ({ ...prev, [id]: Math.min(20, prev[id] + 1) }));
  }

  function runElimination() {
    setShowRunoff(true);
    setCelebrateTick((prev) => prev + 1);
    playBallotSuccessChord();
  }

  function resetArena() {
    playTapClick(380);
    setCounts(INITIAL_COUNTS);
    setShowRunoff(false);
  }

  function handleSoundToggle() {
    const next = toggleSoundEnabled();
    setSoundOn(next);
    if (next) playTapClick(600);
  }

  if (isLoading) {
    return <div className="surface-card h-64 animate-pulse rounded-3xl" aria-busy="true" />;
  }

  if (error || ballots.length === 0) {
    return (
      <p role="alert" className="text-xs text-[#9f1239]">
        {error ?? "Arena simulasi kosong."}
      </p>
    );
  }

  const finalRound = irv.rounds[irv.rounds.length - 1];
  const irvWinner = SANDBOX_OPTIONS.find((o) => o.id === irv.winnerOptionId);
  const flipped = irvWinner && pluralityLeader && irvWinner.id !== pluralityLeader.id;

  return (
    <section
      aria-label="Arena bermain simulasi suara"
      className="surface-card overflow-hidden rounded-3xl"
    >
      <CanvasCelebration trigger={celebrateTick} />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e0d5] bg-[#f6f4ef]/70 px-6 py-4">
        <div>
          <p className="font-mono-code text-[11px] font-semibold tracking-wider text-[#b86b29] uppercase">
            Arena Bermain · Uji Sendiri
          </p>
          <h2 className="font-editorial text-xl font-bold text-[#141413]">
            Tantangan Pecah Suara: Jatuhkan Surat Suara &amp; Lihat Hasilnya
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSoundToggle}
            aria-label={soundOn ? "Matikan efek suara interaktif" : "Aktifkan efek suara interaktif"}
            className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-semibold text-[#57534e] hover:text-[#141413]"
          >
            {soundOn ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#1b4d3e]" aria-hidden="true" />
                Suara Aktif
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[#78716c]" aria-hidden="true" />
                Senyap
              </>
            )}
          </button>
          <button
            type="button"
            onClick={resetArena}
            className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-semibold text-[#57534e] hover:text-[#141413]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-12 lg:items-center">
        <div className="space-y-3 lg:col-span-5">
          <p className="text-xs font-semibold text-[#57534e]">
            Klik kartu kandidat di bawah untuk menjatuhkan surat suara simulasi ({total} suara aktif):
          </p>

          <div className="space-y-2.5">
            {SANDBOX_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => dropBallot(opt.id)}
                className="btn-tactile focus-ring flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[#e5e0d5] bg-[#fffdf9] px-4 py-3 text-left transition-colors hover:border-[#b86b29]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="font-mono-code flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-[#fffdf9]"
                    style={{ backgroundColor: opt.color }}
                  >
                    {opt.id}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#141413]">{opt.label}</p>
                    <p className="text-[11px] text-[#78716c]">
                      Pilihan cadangan pemilih: Kandidat {opt.backup}
                    </p>
                  </div>
                </div>
                <span className="font-mono-code inline-flex items-center gap-1 rounded-lg bg-[#f6f4ef] px-2.5 py-1 text-xs font-bold text-[#141413] tabular">
                  <Plus className="h-3 w-3 text-[#1b4d3e]" aria-hidden="true" />
                  {counts[opt.id]}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={runElimination}
            className="btn-tactile focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1b4d3e] px-4 text-xs font-bold text-[#fffdf9] hover:bg-[#133a2e]"
          >
            <Sparkles className="h-4 w-4 text-[#d4a359]" aria-hidden="true" />
            Jalankan Simulasi Eliminasi IRV
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="rounded-2xl border border-[#e5e0d5] bg-[#f6f4ef] p-4">
            <p className="font-mono-code text-[10px] font-bold tracking-wider text-[#78716c] uppercase">
              Polling Biasa (1 Putaran)
            </p>
            <p className="mt-1 text-sm font-bold text-[#141413]">
              Unggul: {pluralityLeader.label}
            </p>
            <div className="mt-3 space-y-2.5">
              {SANDBOX_OPTIONS.map((opt) => {
                const pct = total > 0 ? Number(((counts[opt.id] / total) * 100).toFixed(1)) : 0;
                return (
                  <div key={opt.id} className="space-y-1">
                    <div className="flex justify-between text-xs tabular">
                      <span className="font-medium text-[#57534e]">{opt.label}</span>
                      <span className="font-mono-code font-bold text-[#141413]">
                        {formatPercent(pct)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#e5e0d5]">
                      <div
                        className="bar-fill h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: opt.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-[#78716c]">
              Pemenang bisa terpilih meski mayoritas (&gt;50%) pemilih sebenarnya tidak memilihnya.
            </p>
          </div>

          <div
            className={`rounded-2xl border p-4 transition-colors ${
              showRunoff
                ? "border-[#1b4d3e]/40 bg-[#e6f0ec]/70"
                : "border-[#2a2925] bg-[#141413] text-[#ece9e2]"
            }`}
          >
            <p
              className={`font-mono-code text-[10px] font-bold tracking-wider uppercase ${
                showRunoff ? "text-[#1b4d3e]" : "text-[#d4a359]"
              }`}
            >
              YukPilih Ranked-Choice (IRV)
            </p>
            <p
              className={`mt-1 inline-flex items-center gap-1.5 text-sm font-bold ${
                showRunoff ? "text-[#133a2e]" : "text-[#fffdf9]"
              }`}
            >
              <Award className="h-4 w-4 text-[#b86b29]" aria-hidden="true" />
              {irvWinner ? `Mayoritas: ${irvWinner.label}` : "Imbang (Seri)"}
            </p>

            {finalRound && (
              <div className="mt-3 space-y-2.5">
                {finalRound.standings.map((st) => (
                  <div key={st.optionId} className="space-y-1">
                    <div className="flex justify-between text-xs tabular">
                      <span className={showRunoff ? "font-semibold text-[#133a2e]" : "text-[#ece9e2]"}>
                        {st.label}
                      </span>
                      <span className="font-mono-code font-bold">
                        {formatPercent(st.percentage)} ({st.votes})
                      </span>
                    </div>
                    <div
                      className={`h-2 overflow-hidden rounded-full ${
                        showRunoff ? "bg-[#fffdf9]" : "bg-[#2a2925]"
                      }`}
                    >
                      <div
                        className="bar-fill h-full rounded-full"
                        style={{
                          width: `${st.percentage}%`,
                          backgroundColor: st.optionId === irv.winnerOptionId ? "#1b4d3e" : "#b86b29",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p
              className={`mt-3 text-[11px] font-medium ${
                showRunoff ? "text-[#133a2e]" : "text-[#a8a29e]"
              }`}
            >
              {flipped
                ? "Hasil berbalik adil: transfer suara dari kandidat tereliminasi memberi konsensus >50%."
                : "Pemenang terkonfirmasi meraih dukungan mayoritas mutlak (>50%)."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

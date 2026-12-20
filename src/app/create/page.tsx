"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  ACCESS_MODE_LABELS,
  VISIBILITY_LABELS,
  VOTING_TYPE_LABELS,
} from "@/lib/format";
import type {
  AccessMode,
  PublicUser,
  ResultVisibility,
  VotingType,
} from "@/lib/types";

interface OptionDraft {
  label: string;
  description: string;
}

export default function CreatePollPage() {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [votingType, setVotingType] = useState<VotingType>("SINGLE");
  const [accessMode, setAccessMode] = useState<AccessMode>("OPEN");
  const [resultVisibility, setResultVisibility] = useState<ResultVisibility>("REALTIME");
  const [status, setStatus] = useState<"ACTIVE" | "DRAFT" | "SCHEDULED">("ACTIVE");
  const [quorumTarget, setQuorumTarget] = useState(20);
  const [maxChoices, setMaxChoices] = useState(2);
  const [allowSegmentTag, setAllowSegmentTag] = useState(false);
  const [segmentText, setSegmentText] = useState("Kelas X, Kelas XI, Kelas XII");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [options, setOptions] = useState<OptionDraft[]>([
    { label: "", description: "" },
    { label: "", description: "" },
    { label: "", description: "" },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((json: { data?: { user: PublicUser | null } }) => {
        setUser(json.data?.user ?? null);
      })
      .catch((err) => console.error("[CreatePage] Auth check gagal:", err))
      .finally(() => setIsLoading(false));
  }, []);

  function updateOption(idx: number, field: keyof OptionDraft, value: string) {
    setOptions((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  }

  function addOption() {
    if (options.length >= 12) return;
    setOptions((prev) => [...prev, { label: "", description: "" }]);
  }

  function removeOption(idx: number) {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedOptions = options
      .map((o) => ({ label: o.label.trim(), description: o.description.trim() || null }))
      .filter((o) => o.label.length > 0);

    if (cleanedOptions.length < 2) {
      setError("Isi minimal 2 opsi pilihan yang tidak kosong.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const segmentOptions = allowSegmentTag
        ? segmentText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const res = await fetch("/api/v1/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description.trim() || null,
          votingType,
          accessMode,
          resultVisibility,
          status,
          quorumTarget: Number(quorumTarget),
          maxChoices: votingType === "MULTIPLE" ? Number(maxChoices) : 1,
          allowSegmentTag,
          segmentOptions,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          options: cleanedOptions,
        }),
      });
      const json = (await res.json()) as {
        data?: { slug: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Gagal membuat jajak pendapat.");
        return;
      }

      router.push(accessMode === "TOKEN_ONLY" ? "/dashboard" : `/p/${json.data.slug}`);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-10" aria-busy="true">
        <div className="h-8 w-52 animate-pulse rounded bg-[#e5e0d5]" />
        <div className="surface-card h-64 animate-pulse rounded-3xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 text-center">
        <div className="surface-card rounded-3xl p-8">
          <h1 className="font-editorial text-2xl font-bold text-[#141413]">Masuk untuk Membuat Polling</h1>
          <p className="mt-2 text-sm text-[#57534e]">
            Pembuat jajak pendapat perlu masuk agar dapat mengelola status, mencetak token undangan, dan mengekspor laporan audit.
          </p>
          <Link
            href="/login?next=/create"
            className="btn-tactile focus-ring mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#141413] px-6 text-sm font-semibold text-[#fffdf9] hover:bg-[#292825]"
          >
            Masuk / Gunakan Akun Demo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] hover:text-[#141413]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke Studio Kreator
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="surface-card space-y-6 rounded-3xl p-6 sm:p-8 lg:col-span-8"
        >
          <div>
            <h1 className="font-editorial text-2xl font-bold text-[#141413] sm:text-3xl">
              Buat Jajak Pendapat Baru
            </h1>
            <p className="mt-1 text-sm text-[#57534e]">
              Konfigurasi metode pemilihan, tingkat keamanan anti-duplikat, dan kebijakan visibilitas hasil.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="poll-title" className="block text-xs font-semibold text-[#57534e]">
                Judul Jajak Pendapat *
              </label>
              <input
                id="poll-title"
                type="text"
                required
                minLength={5}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Pemilihan Tema Proyek P5 Kelas XI PPLG"
                className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3.5 text-sm text-[#141413]"
              />
            </div>

            <div>
              <label htmlFor="poll-desc" className="block text-xs font-semibold text-[#57534e]">
                Deskripsi / Konteks Keputusan
              </label>
              <textarea
                id="poll-desc"
                rows={3}
                maxLength={800}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan latar belakang, aturan pemilihan, atau informasi penting bagi pemilih."
                className="focus-ring mt-1.5 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] p-3.5 text-sm text-[#141413]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="voting-type" className="block text-xs font-semibold text-[#57534e]">
                Metode Pemilihan
              </label>
              <select
                id="voting-type"
                value={votingType}
                onChange={(e) => setVotingType(e.target.value as VotingType)}
                className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-sm text-[#141413]"
              >
                <option value="SINGLE">Pilihan Tunggal (Single Choice)</option>
                <option value="MULTIPLE">Pilihan Ganda (Multiple Choice)</option>
                <option value="RANKED">Peringkat — Instant-Runoff Voting (IRV)</option>
                <option value="RATING">Skala Rating (1–5)</option>
              </select>
            </div>

            <div>
              <label htmlFor="access-mode" className="block text-xs font-semibold text-[#57534e]">
                Mode Akses &amp; Anti-Duplikat
              </label>
              <select
                id="access-mode"
                value={accessMode}
                onChange={(e) => setAccessMode(e.target.value as AccessMode)}
                className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-sm text-[#141413]"
              >
                <option value="OPEN">Terbuka (Signed Cookie + Fingerprint + DB Unique)</option>
                <option value="REGISTERED">Wajib Masuk Akun Terdaftar</option>
                <option value="TOKEN_ONLY">Token Undangan Sekali Pakai</option>
              </select>
            </div>

            <div>
              <label htmlFor="result-visibility" className="block text-xs font-semibold text-[#57534e]">
                Kebijakan Visibilitas Hasil (Bandwagon Guard)
              </label>
              <select
                id="result-visibility"
                value={resultVisibility}
                onChange={(e) => setResultVisibility(e.target.value as ResultVisibility)}
                className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-sm text-[#141413]"
              >
                <option value="REALTIME">Real-Time (Terbuka Langsung)</option>
                <option value="AFTER_VOTE">Tampil Setelah Pemilih Mengirim Suara</option>
                <option value="SEALED_UNTIL_CLOSE">Terkunci Rapat Hingga Polling Ditutup</option>
              </select>
            </div>

            <div>
              <label htmlFor="poll-status" className="block text-xs font-semibold text-[#57534e]">
                Status Awal
              </label>
              <select
                id="poll-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as "ACTIVE" | "DRAFT" | "SCHEDULED")}
                className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-sm text-[#141413]"
              >
                <option value="ACTIVE">Langsung Aktif (Buka Voting)</option>
                <option value="DRAFT">Simpan sebagai Draf</option>
                <option value="SCHEDULED">Terjadwal (Sesuai Waktu Mulai)</option>
              </select>
            </div>

            <div>
              <label htmlFor="quorum-target" className="block text-xs font-semibold text-[#57534e]">
                Target Kuorum Sah (Pemilih)
              </label>
              <input
                id="quorum-target"
                type="number"
                min={1}
                max={100000}
                value={quorumTarget}
                onChange={(e) => setQuorumTarget(Number(e.target.value))}
                className="focus-ring font-mono-code mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3.5 text-sm text-[#141413] tabular"
              />
            </div>

            {votingType === "MULTIPLE" && (
              <div>
                <label htmlFor="max-choices" className="block text-xs font-semibold text-[#57534e]">
                  Maksimal Pilihan per Pemilih
                </label>
                <input
                  id="max-choices"
                  type="number"
                  min={2}
                  max={Math.max(2, options.length)}
                  value={maxChoices}
                  onChange={(e) => setMaxChoices(Number(e.target.value))}
                  className="focus-ring font-mono-code mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3.5 text-sm text-[#141413] tabular"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="starts-at" className="block text-xs font-semibold text-[#57534e]">
                Waktu Mulai (Opsional)
              </label>
              <input
                id="starts-at"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-sm text-[#141413]"
              />
            </div>
            <div>
              <label htmlFor="ends-at" className="block text-xs font-semibold text-[#57534e]">
                Waktu Berakhir Otomatis (Opsional)
              </label>
              <input
                id="ends-at"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3 text-sm text-[#141413]"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[#e5e0d5] bg-[#f6f4ef] p-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#141413]">
              <input
                type="checkbox"
                checked={allowSegmentTag}
                onChange={(e) => setAllowSegmentTag(e.target.checked)}
                className="h-4 w-4 rounded accent-[#1b4d3e]"
              />
              Aktifkan Analitik Segmen Kelompok (Dilindungi K-Anonymity &ge; 3)
            </label>
            {allowSegmentTag && (
              <div className="mt-3">
                <label htmlFor="segment-options" className="block text-xs text-[#57534e]">
                  Daftar pilihan kelompok (pisahkan dengan koma):
                </label>
                <input
                  id="segment-options"
                  type="text"
                  value={segmentText}
                  onChange={(e) => setSegmentText(e.target.value)}
                  className="focus-ring mt-1.5 min-h-10 w-full rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-sm text-[#141413]"
                />
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#141413]">
                Daftar Opsi Pilihan ({options.length}/12)
              </h2>
              <button
                type="button"
                onClick={addOption}
                disabled={options.length >= 12}
                className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-semibold text-[#141413] hover:bg-[#eeebe3] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Opsi
              </button>
            </div>

            {options.length === 0 ? (
              <p className="text-xs text-[#78716c]">Belum ada opsi pilihan. Klik Tambah Opsi.</p>
            ) : options.map((opt, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-2 rounded-2xl border border-[#e5e0d5] bg-[#f6f4ef] p-3.5 sm:flex-row sm:items-start"
              >
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    required={idx < 2}
                    value={opt.label}
                    onChange={(e) => updateOption(idx, "label", e.target.value)}
                    placeholder={`Opsi #${idx + 1} (wajib diisi)`}
                    className="focus-ring min-h-10 w-full rounded-xl border border-[#d3ccbe] bg-[#fffdf9] px-3 text-sm font-medium text-[#141413]"
                  />
                  <input
                    type="text"
                    value={opt.description}
                    onChange={(e) => updateOption(idx, "description", e.target.value)}
                    placeholder="Keterangan singkat opsi (opsional)"
                    className="focus-ring min-h-9 w-full rounded-xl border border-[#e5e0d5] bg-[#fffdf9] px-3 text-xs text-[#57534e]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeOption(idx)}
                  disabled={options.length <= 2}
                  aria-label={`Hapus opsi ${idx + 1}`}
                  className="btn-tactile focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d3ccbe] bg-[#fffdf9] text-[#78716c] hover:border-[#9f1239]/40 hover:text-[#9f1239] disabled:opacity-35"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-[#9f1239]/25 bg-[#fdf2f4] px-4 py-3 text-xs font-medium text-[#9f1239]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-tactile focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-6 text-sm font-bold text-[#fffdf9] hover:bg-[#292825] disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4 text-[#d4a359]" aria-hidden="true" />
            {submitting ? "Menyimpan Jajak Pendapat..." : "Publikasikan Jajak Pendapat"}
          </button>
        </form>

        <aside className="space-y-4 lg:col-span-4">
          <div className="sticky top-20 rounded-3xl border border-[#2a2925] bg-[#141413] p-6 text-[#ece9e2]">
            <p className="font-mono-code text-[11px] font-semibold tracking-wider text-[#d4a359] uppercase">
              Ringkasan Konfigurasi
            </p>
            <h2 className="font-editorial mt-2 text-lg font-bold text-[#fffdf9]">
              {title.trim() || "Judul Polling Anda"}
            </h2>
            <dl className="mt-5 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2 border-b border-[#2a2925] pb-2">
                <dt className="text-[#a8a29e]">Metode</dt>
                <dd className="font-semibold text-[#fffdf9]">{VOTING_TYPE_LABELS[votingType]}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#2a2925] pb-2">
                <dt className="text-[#a8a29e]">Akses</dt>
                <dd className="font-semibold text-[#fffdf9]">{ACCESS_MODE_LABELS[accessMode]}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#2a2925] pb-2">
                <dt className="text-[#a8a29e]">Visibilitas</dt>
                <dd className="font-semibold text-[#fffdf9]">{VISIBILITY_LABELS[resultVisibility]}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#2a2925] pb-2">
                <dt className="text-[#a8a29e]">Target Kuorum</dt>
                <dd className="font-mono-code font-semibold text-[#d4a359] tabular">{quorumTarget} suara</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#a8a29e]">Audit Integritas</dt>
                <dd className="font-semibold text-[#3d9978]">SHA-256 Chain Aktif</dd>
              </div>
            </dl>
            {accessMode === "TOKEN_ONLY" && (
              <p className="mt-4 rounded-xl border border-[#d4a359]/30 bg-[#1c1b18] p-3 text-xs text-[#d4a359]">
                Setelah dibuat, Anda diarahkan ke Studio Kreator untuk mencetak batch Kode Token Sekali Pakai (CSV).
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

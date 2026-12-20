import type { AccessMode, PollStatus, ResultVisibility, VotingType } from "./types";

export const EDITORIAL_CHART_PALETTE = [
  "#1B4D3E",
  "#B86B29",
  "#6D3B5E",
  "#3F6660",
  "#8F3D38",
  "#57534E",
  "#967844",
] as const;

export function pickOptionColor(index: number): string {
  return EDITORIAL_CHART_PALETTE[index % EDITORIAL_CHART_PALETTE.length];
}

export function formatPin(pin: string): string {
  const digits = pin.replace(/\D/g, "");
  if (digits.length === 6) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return pin;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

export function formatPercent(pct: number): string {
  return `${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: pct % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(pct)}%`;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "Tidak dibatasi";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "jajak-pendapat";
}

export const VOTING_TYPE_LABELS: Record<VotingType, string> = {
  SINGLE: "Pilihan Tunggal",
  MULTIPLE: "Pilihan Ganda",
  RANKED: "Peringkat (IRV)",
  RATING: "Skala Rating (1-5)",
};

export const ACCESS_MODE_LABELS: Record<AccessMode, string> = {
  OPEN: "Terbuka",
  REGISTERED: "Akun Terdaftar",
  TOKEN_ONLY: "Token Sekali Pakai",
};

export const VISIBILITY_LABELS: Record<ResultVisibility, string> = {
  REALTIME: "Hasil Langsung",
  AFTER_VOTE: "Tampil Setelah Memilih",
  SEALED_UNTIL_CLOSE: "Terkunci Hingga Ditutup",
};

export const STATUS_LABELS: Record<PollStatus, string> = {
  DRAFT: "Draf",
  SCHEDULED: "Terjadwal",
  ACTIVE: "Aktif",
  PAUSED: "Dijeda",
  CLOSED: "Ditutup",
  ARCHIVED: "Diarsipkan",
};

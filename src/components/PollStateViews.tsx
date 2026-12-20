import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

export function PollCardSkeleton({
  count = 3,
  isLoading = true,
  error = null,
}: {
  count?: number;
  isLoading?: boolean;
  error?: string | null;
}) {
  const items = Array.from({ length: count }, (_, i) => i);
  if (error) {
    return <ErrorStatePanel message={error} />;
  }
  if (!isLoading || items.length === 0) {
    return (
      <EmptyStatePanel
        title="Tidak ada data"
        description="Belum ada item yang siap ditampilkan."
      />
    );
  }
  return (
    <output className="grid gap-4 md:grid-cols-2" aria-label="Memuat data jajak pendapat">
      {items.map((idx) => (
        <div key={idx} className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="h-5 w-20 animate-pulse rounded-full bg-[#e5e0d5]" />
            <div className="h-5 w-24 animate-pulse rounded bg-[#eeebe3]" />
          </div>
          <div className="mt-4 h-6 w-4/5 animate-pulse rounded bg-[#e5e0d5]" />
          <div className="mt-2 h-4 w-full animate-pulse rounded bg-[#eeebe3]" />
          <div className="mt-5 h-2 w-full animate-pulse rounded-full bg-[#eeebe3]" />
          <div className="mt-4 flex justify-between">
            <div className="h-9 w-28 animate-pulse rounded-lg bg-[#e5e0d5]" />
            <div className="h-9 w-24 animate-pulse rounded-lg bg-[#eeebe3]" />
          </div>
        </div>
      ))}
    </output>
  );
}

export function EmptyStatePanel({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#d3ccbe] bg-[#fffdf9] px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#eeebe3] text-[#57534e]">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#141413]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#57534e]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-tactile focus-ring mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#141413] px-4 py-2 text-sm font-semibold text-[#fffdf9] hover:bg-[#292825]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorStatePanel({
  title = "Gagal memuat data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#9f1239]/25 bg-[#fdf2f4] p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9f1239]" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-[#881337]">{title}</h3>
          <p className="mt-1 text-sm text-[#9f1239]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-tactile focus-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#9f1239]/30 bg-white px-3.5 py-2 text-sm font-medium text-[#881337] hover:bg-[#fdf2f4]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Coba Lagi
        </button>
      )}
    </div>
  );
}

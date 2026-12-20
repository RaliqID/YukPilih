"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import type { PublicUser } from "@/lib/types";

function MobileNavMenu({
  user,
  onClose,
  onLogout,
}: {
  user: PublicUser | null;
  onClose: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="border-t border-[#e5e0d5] bg-[#fffdf9] px-4 py-4 md:hidden">
      <div className="flex flex-col gap-2">
        <Link
          href="/"
          onClick={onClose}
          className="focus-ring flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-[#141413] hover:bg-[#f6f4ef]"
        >
          Jelajah Polling
        </Link>
        {user && (
          <Link
            href="/dashboard"
            onClick={onClose}
            className="focus-ring flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[#141413] hover:bg-[#f6f4ef]"
          >
            <LayoutDashboard className="h-4 w-4 text-[#57534e]" />
            Studio Kreator
          </Link>
        )}
        <Link
          href={user ? "/create" : "/login?next=/create"}
          onClick={onClose}
          className="btn-tactile focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-4 text-sm font-semibold text-[#fffdf9]"
        >
          <Plus className="h-4 w-4" />
          Buat Polling
        </Link>
        {user ? (
          <div className="mt-2 flex items-center justify-between border-t border-[#e5e0d5] pt-3">
            <div>
              <p className="text-sm font-semibold text-[#141413]">{user.name}</p>
              <p className="text-xs text-[#78716c]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="btn-tactile focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#d3ccbe] px-3 text-xs font-medium text-[#141413]"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            onClick={onClose}
            className="btn-tactile focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#d3ccbe] px-4 text-sm font-medium text-[#141413]"
          >
            <LogIn className="h-4 w-4" />
            Masuk / Daftar
          </Link>
        )}
      </div>
    </div>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isProjectorMode = pathname?.endsWith("/present");
  const isEmptySession = !isLoading && user === null;

  useEffect(() => {
    let cancelled = false;
    async function fetchMe() {
      try {
        const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
        if (!res.ok) {
          if (!cancelled) setError("Sesi tidak dapat diverifikasi.");
          return;
        }
        const json = (await res.json()) as { data?: { user: PublicUser | null } };
        if (!cancelled) {
          setUser(json.data?.user ?? null);
          setError(null);
        }
      } catch {
        if (!cancelled) setError("Koneksi sesi terputus.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    fetchMe();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  if (isProjectorMode) {
    return null;
  }

  async function handleLogout() {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      setUser(null);
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } catch {
      setError("Gagal keluar sesi.");
    }
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#e5e0d5] bg-[#fffdf9]/95 backdrop-blur">
      <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-lg py-1 text-[#141413]">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141413] text-[#f6f4ef] ring-1 ring-[#b86b29]/40">
            <Check className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
          </span>
          <span className="flex items-baseline gap-2">
            <span className="font-editorial text-lg font-bold tracking-tight text-[#141413]">
              YukPilih
            </span>
            <span className="hidden text-[11px] font-medium tracking-wide text-[#78716c] uppercase sm:inline">
              Civic Studio
            </span>
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1.5 md:flex">
          <Link
            href="/"
            className={`focus-ring rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              pathname === "/"
                ? "bg-[#eeebe3] text-[#141413]"
                : "text-[#57534e] hover:bg-[#f6f4ef] hover:text-[#141413]"
            }`}
          >
            Jelajah
          </Link>
          {user && (
            <Link
              href="/dashboard"
              className={`focus-ring inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname === "/dashboard"
                  ? "bg-[#eeebe3] text-[#141413]"
                  : "text-[#57534e] hover:bg-[#f6f4ef] hover:text-[#141413]"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Studio
            </Link>
          )}
          <Link
            href={user ? "/create" : "/login?next=/create"}
            className="btn-tactile focus-ring ml-1 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-semibold text-[#fffdf9] hover:bg-[#292825]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Buat Polling
          </Link>
          {isLoading ? (
            <span className="ml-2 h-9 w-24 animate-pulse rounded-lg bg-[#eeebe3]" aria-label="Memuat sesi" />
          ) : user ? (
            <div className="ml-2 flex items-center gap-2.5 border-l border-[#e5e0d5] pl-3">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-[#141413]">{user.name}</p>
                <p className="inline-flex items-center gap-1 text-[11px] text-[#78716c]">
                  {user.role === "ADMIN" && (
                    <ShieldCheck className="h-3 w-3 text-[#1b4d3e]" aria-hidden="true" />
                  )}
                  {user.role === "ADMIN" ? "Panitia Admin" : "Kreator"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#d3ccbe] bg-[#fffdf9] px-3 text-xs font-medium text-[#57534e] hover:bg-[#f6f4ef] hover:text-[#141413]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Keluar
              </button>
            </div>
          ) : isEmptySession ? (
            <Link
              href="/login"
              title={error ?? "Masuk atau daftar akun"}
              className="btn-tactile focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#d3ccbe] bg-[#fffdf9] px-3.5 text-xs font-semibold text-[#141413] hover:bg-[#f6f4ef]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              {error ? "Masuk Ulang" : "Masuk"}
            </Link>
          ) : null}
        </nav>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          aria-expanded={mobileOpen}
          className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d3ccbe] bg-[#fffdf9] text-[#141413] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <MobileNavMenu
          user={user}
          onClose={() => setMobileOpen(false)}
          onLogout={handleLogout}
        />
      )}
    </header>
  );
}

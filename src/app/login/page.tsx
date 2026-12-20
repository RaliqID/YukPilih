"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, KeyRound, LogIn, UserPlus } from "lucide-react";

interface DemoAccount {
  label: string;
  email: string;
  pass: string;
  desc: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "Admin Panitia OSIS",
    email: "admin@yukpilih.id",
    pass: "Panitia2026!",
    desc: "Kelola polling OSIS (IRV) & Token Kunjungan Industri",
  },
  {
    label: "Kreator Kelas",
    email: "creator@yukpilih.id",
    pass: "Kreator2026!",
    desc: "Kelola Survei Lab PPLG & Classmeeting Sealed",
  },
  {
    label: "Siswa Pemilih",
    email: "siswa@yukpilih.id",
    pass: "Siswa2026!",
    desc: "Akun siswa terdaftar untuk uji mode REGISTERED",
  },
];

function DemoAccountsSidebar({
  onSelect,
}: {
  onSelect: (acc: DemoAccount) => void;
}) {
  return (
    <aside className="rounded-3xl border border-[#2a2925] bg-[#141413] p-6 text-[#ece9e2] lg:col-span-5">
      <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#fffdf9]">
        <KeyRound className="h-4 w-4 text-[#d4a359]" aria-hidden="true" />
        Akun Uji Siap Pakai (Demo Juri)
      </h2>
      <p className="mt-1 text-xs text-[#a8a29e]">
        Klik salah satu kartu untuk mengisi kredensial demo secara instan.
      </p>

      {DEMO_ACCOUNTS.length === 0 ? (
        <p className="mt-4 text-xs text-[#a8a29e]">Belum ada akun demo tersedia.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => onSelect(acc)}
              className="btn-tactile focus-ring w-full rounded-2xl border border-[#2a2925] bg-[#1c1b18] p-4 text-left transition-colors hover:border-[#d4a359]/60 hover:bg-[#24231f]"
            >
              <p className="text-xs font-bold text-[#fffdf9]">{acc.label}</p>
              <p className="mt-0.5 text-[11px] text-[#a8a29e]">{acc.desc}</p>
              <p className="font-mono-code mt-2 text-[11px] font-semibold text-[#d4a359]">
                {acc.email} · {acc.pass}
              </p>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [segmentLabel, setSegmentLabel] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/v1/auth/login" : "/api/v1/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, segmentLabel: segmentLabel.trim() || null };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setError(json.error?.message ?? "Autentikasi gagal.");
        return;
      }

      router.push(nextPath.startsWith("/") ? nextPath : "/dashboard");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server. Coba lagi.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-12">
      <div className="surface-card rounded-3xl p-6 sm:p-8 lg:col-span-7">
        <div className="flex gap-1.5 rounded-xl bg-[#eeebe3] p-1" role="tablist">
          {(["login", "register"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mode === tab}
              onClick={() => switchMode(tab)}
              className={`btn-tactile focus-ring flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors ${
                mode === tab ? "bg-[#fffdf9] text-[#141413] shadow-xs" : "text-[#57534e] hover:text-[#141413]"
              }`}
            >
              {tab === "login" ? (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Masuk
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Daftar Akun
                </>
              )}
            </button>
          ))}
        </div>

        <h1 className="font-editorial mt-6 text-2xl font-bold text-[#141413]">
          {mode === "login" ? "Masuk ke Studio YukPilih" : "Buat Akun Baru"}
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          {mode === "login"
            ? "Kelola polling, cetak batch token undangan, dan unduh laporan audit."
            : "Daftar untuk membuat jajak pendapat atau mengikuti voting khusus akun terdaftar."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-[#57534e]">
                  Nama Lengkap
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Bima Santoso"
                  className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3.5 text-sm text-[#141413]"
                />
              </div>
              <div>
                <label htmlFor="auth-segment" className="block text-xs font-semibold text-[#57534e]">
                  Kelas / Divisi (Opsional)
                </label>
                <input
                  id="auth-segment"
                  type="text"
                  value={segmentLabel}
                  onChange={(e) => setSegmentLabel(e.target.value)}
                  placeholder="Contoh: Kelas XI PPLG"
                  className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3.5 text-sm text-[#141413]"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[#57534e]">
              Alamat Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@yukpilih.id"
              className="focus-ring mt-1.5 min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] px-3.5 text-sm text-[#141413]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-[#57534e]">
              Kata Sandi
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "Minimal 8 karakter" : "Masukkan kata sandi"}
                className="focus-ring min-h-11 w-full rounded-xl border border-[#d3ccbe] bg-[#f6f4ef] pl-3.5 pr-11 text-sm text-[#141413]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="focus-ring absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#78716c] hover:text-[#141413]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-[#9f1239]/25 bg-[#fdf2f4] px-3.5 py-2.5 text-xs font-medium text-[#9f1239]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="btn-tactile focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#141413] px-4 text-sm font-semibold text-[#fffdf9] hover:bg-[#292825] disabled:opacity-60"
          >
            {isLoading
              ? "Memproses..."
              : mode === "login"
                ? "Masuk Sekarang"
                : "Buat Akun & Masuk"}
          </button>
        </form>
      </div>

      <DemoAccountsSidebar
        onSelect={(acc) => {
          setMode("login");
          setEmail(acc.email);
          setPassword(acc.pass);
          setError(null);
        }}
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-[#78716c]">
          Memuat halaman autentikasi...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

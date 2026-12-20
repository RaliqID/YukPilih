import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "YukPilih — Platform Jajak Pendapat & Keputusan Terverifikasi",
  description:
    "Platform jajak pendapat real-time dengan anti-duplikat berlapis, Ranked-Choice Voting (IRV), mode proyektor QR/PIN, dan audit rantai hash SHA-256.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="flex min-h-dvh flex-col bg-[#f6f4ef] text-[#141413]">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="no-print border-t border-[#e5e0d5] bg-[#fffdf9]">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-[#78716c] sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="font-medium text-[#57534e]">
              YukPilih — Modul C Sistem Jajak Pendapat · SMK Bina Mandiri Multimedia PPLG
            </p>
            <p className="font-mono-code text-[11px] tabular">
              SHA-256 Audit Chain · Instant-Runoff Voting · Native SSE
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}

import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const STATE_FILE = path.join(DATA_DIR, ".running-server.json");
const LOG_FILE = path.join(DATA_DIR, "server.log");

async function checkHealth(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${url}/api/v1/health`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

function openBrowser(url) {
  if (process.env.YUKPILIH_NO_BROWSER === "1") return;
  if (process.platform === "win32") {
    spawn("cmd.exe", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
  }
}

function runNpmStep(label, args) {
  console.log(`\n[YukPilih] ${label}...`);
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  const res = spawnSync(npmCmd, args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (res.status !== 0) {
    console.error(`[GAGAL] Langkah "${label}" gagal dengan exit code ${res.status}.`);
    process.exit(res.status ?? 1);
  }
}

function printReadyBanner(state) {
  console.log("\n==============================================================");
  console.log("  YUKPILIH BERHASIL BERJALAN (PRODUCTION MODE)");
  console.log("==============================================================");
  console.log(`  Alamat Lokal   : ${state.url}`);
  if (state.lanUrl) {
    console.log(`  Alamat LAN/QR  : ${state.lanUrl}`);
  }
  console.log(`  Log Server     : data\\server.log`);
  console.log("--------------------------------------------------------------");
  console.log("  AKUN DEMO JURI:");
  console.log("    Admin   : admin@yukpilih.id   / Panitia2026!");
  console.log("    Kreator : creator@yukpilih.id / Kreator2026!");
  console.log("    Siswa   : siswa@yukpilih.id   / Siswa2026!");
  console.log("  PIN DEMO  : 202-601 | 202-602 | 202-603 | 202-604");
  console.log("  TOKEN UJI : TKN-DEMO-0001 s.d. TKN-DEMO-0005 (PIN 202-602)");
  console.log("--------------------------------------------------------------");
  console.log("  Server berjalan di background. Jendela ini aman ditutup.");
  console.log("  Untuk menghentikan server: double-click STOP-YUKPILIH.bat");
  console.log("==============================================================\n");
}

async function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(STATE_FILE)) {
    try {
      const existing = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
      if (existing.url && (await checkHealth(existing.url))) {
        console.log(`[YukPilih] Server sudah aktif di ${existing.url}`);
        openBrowser(existing.url);
        printReadyBanner(existing);
        return;
      }
      fs.unlinkSync(STATE_FILE);
    } catch {
      fs.unlinkSync(STATE_FILE);
    }
  }

  if (!fs.existsSync(path.join(ROOT, "node_modules"))) {
    runNpmStep("Menginstal dependensi (npm install)", ["install", "--no-audit", "--no-fund"]);
  }

  if (!fs.existsSync(path.join(DATA_DIR, "yukpilih.db"))) {
    runNpmStep("Mengisi database SQLite dengan data demo (npm run seed)", ["run", "seed"]);
  }

  if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    runNpmStep("Membangun bundle produksi Next.js (npm run build)", ["run", "build"]);
  }

  console.log("\n[YukPilih] Menyalakan server lokal di background...");
  const logFd = fs.openSync(LOG_FILE, "w");
  const startScript = path.join(ROOT, "scripts", "start.mjs");
  const child = spawn(process.execPath, [startScript], {
    cwd: ROOT,
    detached: true,
    stdio: ["ignore", logFd, logFd],
    windowsHide: true,
  });
  child.unref();

  let state = null;
  for (let attempt = 0; attempt < 45; attempt += 1) {
    await new Promise((r) => setTimeout(r, 400));
    if (fs.existsSync(STATE_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
        if (parsed.url && (await checkHealth(parsed.url))) {
          state = parsed;
          break;
        }
      } catch {
        // State file still being flushed
      }
    }
  }

  if (!state) {
    console.error("[GAGAL] Server belum merespons setelah 18 detik. Cek log di data\\server.log.");
    process.exit(1);
  }

  openBrowser(state.url);
  printReadyBanner(state);
}

main().catch((err) => {
  console.error("[GAGAL] Terjadi error saat menyalakan YukPilih:", err);
  process.exit(1);
});

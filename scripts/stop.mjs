import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const STATE_FILE = path.join(process.cwd(), "data", ".running-server.json");

function killPidTree(pid) {
  if (!pid || typeof pid !== "number") return false;
  if (process.platform === "win32") {
    const res = spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      stdio: "pipe",
      encoding: "utf8",
    });
    return res.status === 0;
  }
  try {
    process.kill(pid, "SIGTERM");
    return true;
  } catch {
    return false;
  }
}

function main() {
  if (!fs.existsSync(STATE_FILE)) {
    console.log("[YukPilih] Tidak ada server YukPilih yang tercatat sedang berjalan.");
    console.log("           (File data\\.running-server.json tidak ditemukan.)");
    return;
  }

  let state;
  try {
    state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    fs.unlinkSync(STATE_FILE);
    console.log("[YukPilih] File status rusak dan telah dibersihkan.");
    return;
  }

  let stoppedAny = false;
  if (state.childPid && killPidTree(state.childPid)) {
    stoppedAny = true;
  }
  if (state.pid && killPidTree(state.pid)) {
    stoppedAny = true;
  }

  if (fs.existsSync(STATE_FILE)) {
    fs.unlinkSync(STATE_FILE);
  }

  console.log("\n==============================================================");
  if (stoppedAny) {
    console.log(`  [OK] Server YukPilih (${state.url ?? `port ${state.port}`}) BERHASIL DIHENTIKAN.`);
  } else {
    console.log(`  [INFO] Proses server (${state.url ?? `port ${state.port}`}) sudah berhenti sebelumnya.`);
    console.log("         Status lokal telah dibersihkan.");
  }
  console.log("==============================================================\n");
}

main();

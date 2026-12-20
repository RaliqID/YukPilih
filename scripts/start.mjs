import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const DEFAULT_PORT = Number(process.env.PORT || 4310);
const MAX_OFFSET = 50;
const DATA_DIR = path.join(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, ".running-server.json");

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => resolve(false));
    server.listen({ port, host: "0.0.0.0" }, () => {
      server.close(() => resolve(true));
    });
  });
}

async function findFreePort(startPort) {
  for (let offset = 0; offset <= MAX_OFFSET; offset += 1) {
    const candidate = startPort + offset;
    if (await isPortAvailable(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Tidak ditemukan port kosong pada rentang ${startPort}-${startPort + MAX_OFFSET}`);
}

function getLocalLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal && !entry.address.startsWith("169.254.")) {
        candidates.push(entry.address);
      }
    }
  }
  const preferred = candidates.find(
    (ip) => ip.startsWith("192.168.") || ip.startsWith("10.") || /^172\.(1[6-9]|2\d|3[01])\./.test(ip),
  );
  return preferred ?? candidates[0] ?? null;
}

function removeStateFileIfOwned(expectedPid) {
  try {
    if (!fs.existsSync(STATE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    if (raw.pid === expectedPid) {
      fs.unlinkSync(STATE_FILE);
    }
  } catch {
    // Ignore cleanup errors during shutdown
  }
}

const port = await findFreePort(DEFAULT_PORT);
const lanIp = getLocalLanIp();
if (port !== DEFAULT_PORT) {
  console.log(`[YukPilih] Port ${DEFAULT_PORT} sedang dipakai, otomatis berpindah ke port ${port}.`);
}
console.log(`[YukPilih] Menjalankan production server di http://localhost:${port}`);
if (lanIp) {
  console.log(`[YukPilih] Akses jaringan lokal (scan QR HP): http://${lanIp}:${port}`);
}

const nextCli = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextCli, "start", "-p", String(port), "-H", "0.0.0.0"], {
  stdio: "inherit",
  env: { ...process.env, PORT: String(port) },
});

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.writeFileSync(
  STATE_FILE,
  JSON.stringify(
    {
      pid: process.pid,
      childPid: child.pid ?? null,
      port,
      url: `http://localhost:${port}`,
      lanUrl: lanIp ? `http://${lanIp}:${port}` : null,
      startedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
  "utf8",
);

const handleSignal = () => {
  if (child.pid) {
    try {
      child.kill("SIGTERM");
    } catch {
      // Child already stopped
    }
  }
  removeStateFileIfOwned(process.pid);
  process.exit(0);
};

process.on("SIGINT", handleSignal);
process.on("SIGTERM", handleSignal);

child.on("exit", (code) => {
  removeStateFileIfOwned(process.pid);
  process.exit(code ?? 0);
});

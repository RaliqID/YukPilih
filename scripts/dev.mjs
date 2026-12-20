import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";

const DEFAULT_PORT = Number(process.env.PORT || 4310);
const MAX_OFFSET = 50;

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

const port = await findFreePort(DEFAULT_PORT);
if (port !== DEFAULT_PORT) {
  console.log(`[YukPilih] Port ${DEFAULT_PORT} sedang dipakai, otomatis berpindah ke port ${port}.`);
}
console.log(`[YukPilih] Menjalankan dev server di http://localhost:${port}`);

const nextCli = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextCli, "dev", "-p", String(port), "-H", "0.0.0.0"], {
  stdio: "inherit",
  env: { ...process.env, PORT: String(port) },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});

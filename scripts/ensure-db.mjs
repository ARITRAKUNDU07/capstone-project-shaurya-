/**
 * Automatically starts the project-local PostgreSQL cluster (`.pgdata` on port 5433)
 * when `DATABASE_URL` points to it and it is not already running (e.g. after a PC reboot).
 * Uses `detached: true` + `stdio: "ignore"` so Windows does not hold open pipe handles on `postgres.exe`.
 */
import "dotenv/config";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const rootDir = process.cwd();
const pgDataDir = path.join(rootDir, ".pgdata");
const pgLogFile = path.join(rootDir, ".pgdata.log");

function parseDbPortAndHost(rawUrl) {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    return { host: u.hostname, port: Number(u.port || "5432") };
  } catch {
    return null;
  }
}

function isPortReachable(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function findPgCtl() {
  if (process.platform === "win32") {
    const pgRoot = "C:\\Program Files\\PostgreSQL";
    if (fs.existsSync(pgRoot)) {
      const versions = fs
        .readdirSync(pgRoot)
        .sort((a, b) => Number(b) - Number(a));
      for (const ver of versions) {
        const candidate = path.join(pgRoot, ver, "bin", "pg_ctl.exe");
        if (fs.existsSync(candidate)) return candidate;
      }
    }
    return "pg_ctl.exe";
  }
  return "pg_ctl";
}

async function main() {
  const target = parseDbPortAndHost(process.env.DATABASE_URL);
  if (!target) return;

  const isLocalClusterTarget =
    (target.host === "127.0.0.1" || target.host === "localhost") &&
    target.port === 5433 &&
    fs.existsSync(path.join(pgDataDir, "PG_VERSION"));

  if (!isLocalClusterTarget) return;

  if (await isPortReachable("127.0.0.1", target.port)) {
    return;
  }

  console.log(`[db] Starting local PostgreSQL cluster (.pgdata on 127.0.0.1:${target.port})...`);
  const pgCtl = findPgCtl();
  const child = spawn(
    pgCtl,
    ["-D", pgDataDir, "-l", pgLogFile, "-o", `-p ${target.port}`, "start"],
    { detached: true, stdio: "ignore", windowsHide: true },
  );
  child.unref();

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (await isPortReachable("127.0.0.1", target.port)) {
      console.log(`[db] PostgreSQL ready on 127.0.0.1:${target.port}.`);
      return;
    }
    await sleep(250);
  }

  console.error(`[db] Timed out waiting for PostgreSQL on 127.0.0.1:${target.port}. Check .pgdata.log.`);
  process.exit(1);
}

await main();

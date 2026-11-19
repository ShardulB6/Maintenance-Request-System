import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cache = path.join(root, ".cache/tunnel");
const urlFile = path.join(cache, "url.txt");
const cachedBinary = path.join(root, ".cache/cloudflared");
const binary =
  process.env.CLOUDFLARED_BIN || (existsSync(cachedBinary) ? cachedBinary : "cloudflared");
const children = new Set();
let stopping = false;
let ownsSession = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  if (ownsSession) rmSync(urlFile, { force: true });
  for (const child of children) {
    if (!child.pid) continue;
    try {
      if (process.platform === "win32") child.kill("SIGTERM");
      else process.kill(-child.pid, "SIGTERM");
    } catch (error) {
      if (error.code !== "ESRCH") console.error(error.message);
    }
  }
  setTimeout(() => process.exit(code), 1000);
}

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

function start(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: "inherit",
    detached: process.platform !== "win32",
    ...options,
  });
  children.add(child);
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => {
    children.delete(child);
    if (!stopping) {
      console.error(`${path.basename(command)} stopped (exit ${code ?? "signal"}).`);
      stop(1);
    }
  });
  return child;
}

async function checkPort(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", () =>
      reject(new Error(`Port ${port} is in use. Stop the previous tunnel session first.`)),
    );
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}

async function waitFor(url) {
  const deadline = Date.now() + 60000;
  while (!stopping && Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      await response.body?.cancel();
      if (response.ok) return;
    } catch {
      // The dev server may still be starting.
    }
    await delay(500);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

try {
  const version = spawnSync(binary, ["--version"], { encoding: "utf8" });
  if (version.error || version.status !== 0)
    throw new Error(
      "Install cloudflared or set CLOUDFLARED_BIN to its executable path. See https://developers.cloudflare.com/tunnel/downloads/",
    );
  console.log(version.stdout.trim());
  await checkPort(3100);
  await checkPort(3101);
  mkdirSync(cache, { recursive: true });
  ownsSession = true;
  rmSync(urlFile, { force: true });

  const tunnel = start(binary, ["tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:3101"], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  const publicUrl = await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error("Cloudflare did not provide a tunnel URL within 45 seconds.")),
      45000,
    );
    let output = "";
    function onOutput(chunk) {
      process.stdout.write(chunk);
      output = (output + chunk.toString()).slice(-10000);
      const match = output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[0]);
      }
    }
    tunnel.stdout.on("data", onOutput);
    tunnel.stderr.on("data", onOutput);
    tunnel.once("exit", () => {
      clearTimeout(timeout);
      reject(new Error("Cloudflare Tunnel stopped before providing a URL."));
    });
    tunnel.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });

  const environment = {
    ...process.env,
    MAINTENANCE_TUNNEL_URL: publicUrl,
    VITE_SERVER_URL: publicUrl,
    BETTER_AUTH_URL: publicUrl,
    CORS_ORIGIN: publicUrl,
    WRANGLER_SEND_METRICS: "false",
  };
  start(process.execPath, ["apps/server/dev.mjs"], { env: environment });
  await waitFor("http://127.0.0.1:3100/api/health");
  start(process.platform === "win32" ? "pnpm.cmd" : "pnpm", ["--filter", "web", "run", "dev"], {
    env: environment,
  });
  await waitFor("http://127.0.0.1:3101/");
  writeFileSync(urlFile, `${publicUrl}\n`);
  console.log(
    `\nTunnel ready: ${publicUrl}\nAdmin sign-in: ${publicUrl}/admin-login\nTechnician sign-in: ${publicUrl}/technician-login\nPress Ctrl+C to stop the tunnel and its dev servers.\n`,
  );
} catch (error) {
  console.error(error.message);
  stop(1);
}

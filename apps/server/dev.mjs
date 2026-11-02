import { spawn, spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDirectory = path.dirname(fileURLToPath(import.meta.url));
process.chdir(appDirectory);
await import("varlock/auto-load");
const { ENV } = await import("varlock/env");
const tunnelUrl = process.env.MAINTENANCE_TUNNEL_URL;

// Wrangler expects flat SQL files; Drizzle stores each migration in a directory.
const migrationSource = path.resolve(appDirectory, "../../packages/db/src/migrations");
const migrationDirectory = path.join(appDirectory, ".wrangler/migrations");
const runtimeDirectory = path.join(appDirectory, tunnelUrl ? ".wrangler/tunnel" : ".wrangler/dev");
await mkdir(migrationDirectory, { recursive: true });
await mkdir(runtimeDirectory, { recursive: true });
for (const entry of await readdir(migrationSource, { withFileTypes: true })) {
  if (!entry.isDirectory() || !/^\d{14}_/.test(entry.name)) continue;
  const sql = await readFile(path.join(migrationSource, entry.name, "migration.sql"), "utf8");
  await writeFile(path.join(migrationDirectory, `${entry.name}.sql`), sql);
}

const config = JSON.parse(await readFile(path.join(appDirectory, "wrangler.local.json"), "utf8"));
config.main = path.resolve(appDirectory, config.main);
if (tunnelUrl) {
  config.dev = {
    ...config.dev,
    ip: "127.0.0.1",
    port: 3100,
    inspector_port: 9239,
    // Preserve the public HTTPS origin when Wrangler forwards tunnel requests.
    upstream_protocol: "https",
  };
}
config.d1_databases[0].migrations_dir = migrationDirectory;
const configPath = path.join(runtimeDirectory, "wrangler.json");
await writeFile(configPath, JSON.stringify(config, null, 2));

// Keep the validated root .env as the source of local secrets. Wrangler reads
// this ignored file beside the generated config and masks its values in logs.
const variables = ["BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "CORS_ORIGIN"];
await writeFile(
  path.join(runtimeDirectory, ".dev.vars"),
  variables.map((key) => `${key}=${JSON.stringify(ENV[key])}`).join("\n") + "\n",
  { mode: 0o600 },
);

const require = createRequire(import.meta.url);
const wrangler = path.join(
  path.dirname(require.resolve("wrangler/package.json")),
  "bin/wrangler.js",
);
const common = ["--config", configPath, "--persist-to", path.join(appDirectory, ".wrangler/state")];
const childEnvironment = { ...process.env, WRANGLER_SEND_METRICS: "false" };
const migration = spawnSync(
  process.execPath,
  [wrangler, "d1", "migrations", "apply", "maintenance-request-system", "--local", ...common],
  { stdio: "inherit", env: { ...childEnvironment, CI: "true" } },
);
if (migration.error) throw migration.error;
if (migration.status !== 0) process.exit(migration.status ?? 1);

if (!process.argv.includes("--migrate-only")) {
  const server = spawn(process.execPath, [wrangler, "dev", "--local", ...common], {
    stdio: "inherit",
    env: childEnvironment,
  });
  server.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  server.on("exit", (code, signal) => {
    process.exitCode = code ?? (signal === "SIGINT" ? 0 : 1);
  });
}

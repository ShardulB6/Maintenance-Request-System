import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.dirname(fileURLToPath(import.meta.url));
process.chdir(directory);
await import("varlock/auto-load");

const environment = { ...process.env, WRANGLER_SEND_METRICS: "false" };
const serverRequire = createRequire(path.resolve(directory, "../../apps/server/package.json"));
const wrangler = path.join(
  path.dirname(serverRequire.resolve("wrangler/package.json")),
  "bin/wrangler.js",
);

function readWrangler(args) {
  const result = spawnSync(process.execPath, [wrangler, ...args, "--json"], {
    cwd: path.resolve(directory, "../../apps/server"),
    env: environment,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      "Cloudflare authentication failed. Run: pnpm --filter server exec wrangler login",
    );
  }
  return JSON.parse(result.stdout);
}

// Use CI credentials when supplied; otherwise reuse Wrangler's browser login.
// Capture credentials in memory and pass them only in the child's environment.
if (!environment.CLOUDFLARE_ACCOUNT_ID) {
  const identity = readWrangler(["whoami"]);
  if (identity.accounts?.length !== 1) {
    throw new Error("Set CLOUDFLARE_ACCOUNT_ID to select the account to deploy to.");
  }
  environment.CLOUDFLARE_ACCOUNT_ID = identity.accounts[0].id;
}

if (!environment.CLOUDFLARE_API_TOKEN && !environment.CLOUDFLARE_API_KEY) {
  const credentials = readWrangler(["auth", "token"]);
  if (!credentials.token) {
    throw new Error("Use a Wrangler OAuth login or set CLOUDFLARE_API_TOKEN.");
  }
  environment.CLOUDFLARE_API_TOKEN = credentials.token;
}

const command = process.argv[2];
if (command !== "deploy" && command !== "plan") {
  throw new Error("Expected deploy or plan.");
}

const alchemy = path.join(
  path.dirname(fileURLToPath(import.meta.resolve("alchemy"))),
  "../bin/cli.js",
);
const child = spawn(
  process.execPath,
  [alchemy, command, "--stage", "production", ...process.argv.slice(3)],
  {
    cwd: directory,
    env: environment,
    stdio: "inherit",
  },
);
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});

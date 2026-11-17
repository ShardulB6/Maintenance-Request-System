import * as Alchemy from "alchemy";
import * as Cloudflare from "alchemy/Cloudflare";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import "varlock/auto-load";

export const db = Cloudflare.D1.Database("database", {
  // Reuse a matching remote database, or create it on the first deployment.
  name: "maintenance-request-system",
  migrations: "../../packages/db/src/migrations",
});

export const server = Cloudflare.Website.Vite("server", {
  rootDir: "../../apps/web",
  main: "../server/src/index.ts",
  assets: {
    notFoundHandling: "single-page-application",
    runWorkerFirst: ["/api", "/api/*"],
  },
  compatibility: {
    date: "2026-11-16",
    flags: ["nodejs_compat"],
  },
  env: {
    DB: db,
    CORS_ORIGIN: Cloudflare.Worker.URL,
    BETTER_AUTH_SECRET: Config.Redacted("BETTER_AUTH_SECRET"),
    BETTER_AUTH_URL: Cloudflare.Worker.URL,
    VITE_SERVER_URL: Cloudflare.Worker.URL,
  },
});

export type ServerEnv = Cloudflare.InferEnv<typeof server>;

export default Alchemy.Stack(
  "Maintenance-Request-System",
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.gen(function* () {
    const serverWorker = yield* server;

    return {
      website: serverWorker.url,
      server: serverWorker.url,
    };
  }),
);

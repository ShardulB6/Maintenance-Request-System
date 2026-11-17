import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import { ENV } from "./env.server";
import { createAccountRoutes } from "./account-approvals";
import { createMaintenanceRequestRoutes } from "./maintenance-requests";
import { createAuth, getDb } from "./services";

const app = new Hono();

app.use(logger());
app.use(
  "/*",
  cors({
    origin: ENV.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.on(["POST", "GET"], "/api/auth/*", async (c) => (await createAuth()).handler(c.req.raw));
app.get("/api/health", (c) => c.text("OK"));
app.route(
  "/api/requests",
  createMaintenanceRequestRoutes({ getDb, createAuth, origin: ENV.CORS_ORIGIN }),
);
app.route("/api", createAccountRoutes({ getDb, createAuth, origin: ENV.CORS_ORIGIN }));

app.get("/", (c) => {
  return c.text("OK");
});

export default app;

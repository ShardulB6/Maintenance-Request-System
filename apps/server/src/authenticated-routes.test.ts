import type { Database } from "@Maintenance-Request-System/db";
import type { user } from "@Maintenance-Request-System/db/schema/auth";
import { HTTPException } from "hono/http-exception";
import { describe, expect, it, vi } from "vite-plus/test";

import { createAuthenticatedRoutes, type Dependencies } from "./authenticated-routes";

const origin = "http://localhost:3001";

function setup(options: { blockPendingStaff?: boolean } = {}) {
  let currentUser = {
    id: "resident",
    role: "user",
    requestedRole: null,
  } as typeof user.$inferSelect | undefined;
  const database = {
    select: () => ({ from: () => ({ where: async () => [currentUser] }) }),
  } as unknown as Database;
  const getSession = vi.fn(
    async () =>
      ({ user: { id: "resident", role: "admin" } }) as {
        user: { id: string; role: string };
      } | null,
  );
  const dependencies: Dependencies = {
    getDb: () => database,
    createAuth: async () =>
      ({ api: { getSession } }) as unknown as Awaited<ReturnType<Dependencies["createAuth"]>>,
    origin,
  };
  const app = createAuthenticatedRoutes(dependencies, {
    errorLogMessage: "Test request failed",
    ...options,
  });
  app.all("/", (c) => c.json({ account: c.get("currentUser") }));
  app.get("/http-error", () => {
    throw new HTTPException(409, { message: "Request changed." });
  });
  app.get("/unexpected-error", () => {
    throw new Error("Database unavailable");
  });
  return {
    app,
    getSession,
    setCurrentUser: (account: typeof currentUser) => {
      currentUser = account;
    },
  };
}

describe("authenticated routes", () => {
  it("allows GET without an origin and uses current database permissions", async () => {
    const { app } = setup();
    const response = await app.request("/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      account: { id: "resident", role: "user", requestedRole: null },
    });
  });

  it.each(["POST", "DELETE", "PUT", "PATCH", "OPTIONS", "HEAD"])(
    "rejects %s with a missing or incorrect origin before loading the session",
    async (method) => {
      const { app, getSession } = setup();
      for (const headers of [new Headers(), new Headers({ Origin: "http://untrusted.example" })]) {
        const response = await app.request("/", { method, headers });
        expect(response.status).toBe(403);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        if (method !== "HEAD") {
          expect(await response.json()).toEqual({ message: "Invalid request origin." });
        }
      }
      expect(getSession).not.toHaveBeenCalled();
    },
  );

  it.each(["POST", "DELETE", "PUT", "PATCH", "OPTIONS", "HEAD"])(
    "allows %s with the configured origin",
    async (method) => {
      const { app } = setup();
      const response = await app.request("/", { method, headers: { Origin: origin } });
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    },
  );

  it("preserves the missing-session error", async () => {
    const { app, getSession } = setup();
    getSession.mockResolvedValue(null);
    const response = await app.request("/");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "Please sign in to continue." });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("preserves the missing-account error", async () => {
    const { app, setCurrentUser } = setup();
    setCurrentUser(undefined);
    const response = await app.request("/");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "Account not found." });
  });

  it.each([false, true])("makes pending-staff blocking opt-in: %s", async (blockPendingStaff) => {
    const { app, setCurrentUser } = setup({ blockPendingStaff });
    setCurrentUser({
      id: "pending-staff",
      role: "user",
      requestedRole: "technician",
    } as typeof user.$inferSelect);
    const response = await app.request("/");
    expect(response.status).toBe(blockPendingStaff ? 403 : 200);
    if (blockPendingStaff) {
      expect(await response.json()).toEqual({
        message: "This account does not have request access.",
      });
    }
  });

  it("allows approved staff with a requested role when pending-staff blocking is enabled", async () => {
    const { app, setCurrentUser } = setup({ blockPendingStaff: true });
    setCurrentUser({
      id: "technician",
      role: "technician",
      requestedRole: "technician",
    } as typeof user.$inferSelect);
    expect((await app.request("/")).status).toBe(200);
  });

  it("preserves HTTP errors", async () => {
    const { app } = setup();
    const response = await app.request("/http-error");
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ message: "Request changed." });
  });

  it("preserves the generic error response and router log message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { app } = setup();
      const response = await app.request("/unexpected-error");
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({
        message: "Unable to process the request. Please try again.",
      });
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(log).toHaveBeenCalledWith("Test request failed", expect.any(Error));
    } finally {
      log.mockRestore();
    }
  });
});

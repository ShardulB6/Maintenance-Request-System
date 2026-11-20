import type { createAuth } from "@Maintenance-Request-System/auth";
import type { Database } from "@Maintenance-Request-System/db";
import { user } from "@Maintenance-Request-System/db/schema/auth";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";

export type Dependencies = {
  getDb: () => Database;
  createAuth: (database: Database) => Promise<ReturnType<typeof createAuth>>;
  origin: string;
};

type Options = {
  errorLogMessage: string;
  blockPendingStaff?: boolean;
};

export function createAuthenticatedRoutes(dependencies: Dependencies, options: Options) {
  const app = new Hono<{
    Variables: { database: Database; currentUser: typeof user.$inferSelect };
  }>();

  app.use("*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (c.req.method !== "GET" && c.req.header("Origin") !== dependencies.origin) {
      throw new HTTPException(403, { message: "Invalid request origin." });
    }
    const database = dependencies.getDb();
    const auth = await dependencies.createAuth(database);
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) throw new HTTPException(401, { message: "Please sign in to continue." });

    // Check current permissions in the database, even if a session has cached user data.
    const [currentUser] = await database.select().from(user).where(eq(user.id, session.user.id));
    if (!currentUser) throw new HTTPException(401, { message: "Account not found." });
    if (options.blockPendingStaff && currentUser.role === "user" && currentUser.requestedRole) {
      throw new HTTPException(403, { message: "This account does not have request access." });
    }
    c.set("database", database);
    c.set("currentUser", currentUser);
    await next();
  });

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ message: error.message }, error.status);
    console.error(options.errorLogMessage, error);
    return c.json({ message: "Unable to process the request. Please try again." }, 500);
  });
  return app;
}

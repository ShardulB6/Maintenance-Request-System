import type { createAuth } from "@Maintenance-Request-System/auth";
import type { Database } from "@Maintenance-Request-System/db";
import { user } from "@Maintenance-Request-System/db/schema/auth";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

type Dependencies = {
  getDb: () => Database;
  createAuth: (database: Database) => Promise<ReturnType<typeof createAuth>>;
  origin: string;
};

const accountFields = {
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  requestedRole: user.requestedRole,
  approvalStatus: user.approvalStatus,
  createdAt: user.createdAt,
  reviewedAt: user.reviewedAt,
};

export function createAccountRoutes(dependencies: Dependencies) {
  const app = new Hono<{
    Variables: { database: Database; currentUser: typeof user.$inferSelect };
  }>();

  app.use("*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (c.req.method === "POST" && c.req.header("Origin") !== dependencies.origin) {
      throw new HTTPException(403, { message: "Invalid request origin" });
    }
    const database = dependencies.getDb();
    const auth = await dependencies.createAuth(database);
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) throw new HTTPException(401, { message: "Please sign in to continue" });

    // Check current permissions in the database, even if a session has cached user data.
    const [currentUser] = await database.select().from(user).where(eq(user.id, session.user.id));
    if (!currentUser) throw new HTTPException(401, { message: "Account not found" });
    c.set("database", database);
    c.set("currentUser", currentUser);
    await next();
  });

  app.get("/account", (c) => {
    const account = c.get("currentUser");
    return c.json({
      account: {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
        requestedRole: account.requestedRole,
        approvalStatus: account.approvalStatus,
      },
    });
  });

  app.use("/admin/*", async (c, next) => {
    if (c.get("currentUser").role !== "admin") {
      throw new HTTPException(403, { message: "Only an existing admin can review accounts" });
    }
    await next();
  });

  app.get("/admin/account-approvals", async (c) => {
    const accounts = await c
      .get("database")
      .select(accountFields)
      .from(user)
      .where(
        and(
          eq(user.role, "user"),
          eq(user.approvalStatus, "pending"),
          inArray(user.requestedRole, ["technician", "admin"]),
        ),
      )
      .orderBy(asc(user.createdAt));
    return c.json({ accounts });
  });

  app.post("/admin/account-approvals/:id", async (c) => {
    const parsed = z
      .object({ decision: z.enum(["approve", "reject"]) })
      .strict()
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) throw new HTTPException(400, { message: "Choose approve or reject" });
    const reviewer = c.get("currentUser");
    const targetId = c.req.param("id");
    if (targetId === reviewer.id)
      throw new HTTPException(403, { message: "You cannot review your own account" });
    const approved = parsed.data.decision === "approve";
    // Conditional update makes simultaneous reviews safe and grants only the requested role.
    const [account] = await c
      .get("database")
      .update(user)
      .set({
        role: approved ? sql`${user.requestedRole}` : "user",
        approvalStatus: approved ? "approved" : "rejected",
        reviewedBy: reviewer.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(user.id, targetId),
          eq(user.role, "user"),
          eq(user.approvalStatus, "pending"),
          inArray(user.requestedRole, ["technician", "admin"]),
        ),
      )
      .returning(accountFields);
    if (!account)
      throw new HTTPException(409, {
        message: "This account is no longer awaiting approval. Refresh the list.",
      });
    return c.json({ account });
  });

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ message: error.message }, error.status);
    console.error("Account approval request failed", error);
    return c.json({ message: "Unable to process the request. Please try again." }, 500);
  });
  return app;
}

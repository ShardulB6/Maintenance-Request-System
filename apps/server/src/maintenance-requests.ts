import type { createAuth } from "@Maintenance-Request-System/auth";
import type { Database } from "@Maintenance-Request-System/db";
import { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceResponse,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { asc, desc, eq, getTableColumns, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";

import { assignMaintenanceRequest, listAssignableTechnicians } from "./administrator-functions";
import {
  deleteResolvedMaintenanceRequest,
  resolveMaintenanceRequest,
} from "./technician-functions";
import { createMaintenanceRequest } from "./user-functions";
import { respondToMaintenanceRequest } from "./report-messages";
import { changeMaintenanceRequestPriority } from "./report-priority";

type Dependencies = {
  getDb: () => Database;
  createAuth: (database: Database) => Promise<ReturnType<typeof createAuth>>;
  origin: string;
};

export function createMaintenanceRequestRoutes(dependencies: Dependencies) {
  const app = new Hono<{
    Variables: { database: Database; currentUser: typeof user.$inferSelect };
  }>();

  app.use("*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (
      (c.req.method === "POST" || c.req.method === "DELETE") &&
      c.req.header("Origin") !== dependencies.origin
    ) {
      throw new HTTPException(403, { message: "Invalid request origin" });
    }
    const database = dependencies.getDb();
    const auth = await dependencies.createAuth(database);
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) throw new HTTPException(401, { message: "Please sign in to continue" });
    const [currentUser] = await database.select().from(user).where(eq(user.id, session.user.id));
    if (!currentUser) throw new HTTPException(401, { message: "Account not found" });
    if (currentUser.role === "user" && currentUser.requestedRole) {
      throw new HTTPException(403, { message: "This account does not have request access" });
    }
    c.set("database", database);
    c.set("currentUser", currentUser);
    await next();
  });

  app.get("/", async (c) => {
    const database = c.get("database");
    const currentUser = c.get("currentUser");
    const technician = alias(user, "assigned_technician");
    const requests = await database
      .select({
        ...getTableColumns(maintenanceRequest),
        requesterName: user.name,
        technicianName: technician.name,
      })
      .from(maintenanceRequest)
      .innerJoin(user, eq(user.id, maintenanceRequest.requesterId))
      .leftJoin(technician, eq(technician.id, maintenanceRequest.assignedToId))
      .where(
        currentUser.role === "user"
          ? eq(maintenanceRequest.requesterId, currentUser.id)
          : currentUser.role === "technician"
            ? eq(maintenanceRequest.assignedToId, currentUser.id)
            : undefined,
      )
      .orderBy(desc(maintenanceRequest.createdAt), asc(maintenanceRequest.id));

    const responses = requests.length
      ? await database
          .select({ ...getTableColumns(maintenanceResponse), authorName: user.name })
          .from(maintenanceResponse)
          .innerJoin(user, eq(user.id, maintenanceResponse.authorId))
          .where(
            inArray(
              maintenanceResponse.requestId,
              requests.map((request) => request.id),
            ),
          )
          .orderBy(asc(maintenanceResponse.createdAt), asc(maintenanceResponse.id))
      : [];
    const byRequest = new Map<string, typeof responses>();
    for (const response of responses) {
      const items = byRequest.get(response.requestId) ?? [];
      items.push(response);
      byRequest.set(response.requestId, items);
    }
    return c.json({
      requests: requests.map((request) => ({
        ...request,
        responses: byRequest.get(request.id) ?? [],
      })),
    });
  });

  app.get("/technicians", async (c) => {
    const technicians = await listAssignableTechnicians(c.get("database"), c.get("currentUser"));
    return c.json({ technicians });
  });

  app.post("/:id/assign", async (c) => {
    const request = await assignMaintenanceRequest(
      c.get("database"),
      c.get("currentUser"),
      c.req.param("id"),
      await c.req.json().catch(() => null),
    );
    return c.json({ request });
  });

  app.post("/", async (c) => {
    const request = await createMaintenanceRequest(
      c.get("database"),
      c.get("currentUser"),
      await c.req.json().catch(() => null),
    );
    return c.json({ request }, 201);
  });

  app.post("/:id/priority", async (c) => {
    const request = await changeMaintenanceRequestPriority(
      c.get("database"),
      c.get("currentUser"),
      c.req.param("id"),
      await c.req.json().catch(() => null),
    );
    return c.json({ request });
  });

  app.post("/:id/responses", async (c) => {
    const response = await respondToMaintenanceRequest(
      c.get("database"),
      c.get("currentUser"),
      c.req.param("id"),
      await c.req.json().catch(() => null),
    );
    return c.json({ response }, 201);
  });

  app.post("/:id/resolve", async (c) => {
    const request = await resolveMaintenanceRequest(
      c.get("database"),
      c.get("currentUser"),
      c.req.param("id"),
      await c.req.json().catch(() => null),
    );
    return c.json({ request });
  });

  app.delete("/:id", async (c) => {
    const request = await deleteResolvedMaintenanceRequest(
      c.get("database"),
      c.get("currentUser"),
      c.req.param("id"),
    );
    return c.json({ request });
  });

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ message: error.message }, error.status);
    console.error("Maintenance request failed", error);
    return c.json({ message: "Unable to process the request. Please try again." }, 500);
  });
  return app;
}

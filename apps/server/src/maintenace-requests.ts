import type { createAuth } from "@Maintenance-Request-System/auth";
import type { Database } from "@Maintenance-Request-System/db";
import { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceRequestCategories,
  maintenanceRequestIdSchema,
  maintenanceRequestPriorities,
  maintenanceResponse,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { and, asc, desc, eq, getTableColumns, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import { ensureCanViewRequest, ensureRequestExists, ensureRole } from "./ensure-functions";

type Dependencies = {
  getDb: () => Database;
  createAuth: (database: Database) => Promise<ReturnType<typeof createAuth>>;
  origin: string;
};

const createRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(5000),
    location: z.string().trim().min(1).max(200),
    category: z.enum(maintenanceRequestCategories),
    priority: z.enum(maintenanceRequestPriorities).default("normal"),
  })
  .strict();
const responseSchema = z.object({ message: z.string().trim().min(1).max(5000) }).strict();

export function createMaintenanceRequestRoutes(dependencies: Dependencies) {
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
            ? or(
                isNull(maintenanceRequest.assignedToId),
                eq(maintenanceRequest.assignedToId, currentUser.id),
              )
            : undefined,
      )
      .orderBy(desc(maintenanceRequest.createdAt), asc(maintenanceRequest.id));

    const responses = requests.length
      ? await database
          .select({ ...getTableColumns(maintenanceResponse), technicianName: user.name })
          .from(maintenanceResponse)
          .innerJoin(user, eq(user.id, maintenanceResponse.technicianId))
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

  app.post("/", async (c) => {
    const currentUser = ensureRole(c.get("currentUser"), ["user"]);
    const parsed = createRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      throw new HTTPException(400, {
        message:
          "Enter a title, description, location, valid category and priority within the allowed lengths.",
      });
    }
    const [request] = await c
      .get("database")
      .insert(maintenanceRequest)
      .values({
        ...parsed.data,
        id: maintenanceRequestIdSchema.parse(crypto.randomUUID()),
        requesterId: currentUser.id,
      })
      .returning();
    return c.json(
      {
        request: {
          ...request,
          requesterName: currentUser.name,
          technicianName: null,
          responses: [],
        },
      },
      201,
    );
  });

  app.post("/:id/responses", async (c) => {
    const currentUser = ensureRole(c.get("currentUser"), ["technician"]);
    const parsed = responseSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      throw new HTTPException(400, { message: "Enter a response between 1 and 5000 characters." });
    const database = c.get("database");
    const id = maintenanceRequestIdSchema.parse(c.req.param("id"));
    const [request] = await database
      .select()
      .from(maintenanceRequest)
      .where(eq(maintenanceRequest.id, id));
    ensureCanViewRequest(currentUser, ensureRequestExists(request));
    const now = new Date();
    const responseId = crypto.randomUUID();
    // Claim and reply in one transaction. A competing technician cannot claim or reply
    // after another technician has taken the request, even with a stale queue page.
    const [, responses] = await database.batch([
      database
        .update(maintenanceRequest)
        .set({
          assignedToId: currentUser.id,
          status: "in_progress",
          updatedAt: now,
        })
        .where(
          and(
            eq(maintenanceRequest.id, id),
            inArray(maintenanceRequest.status, ["open", "in_progress"]),
            or(
              isNull(maintenanceRequest.assignedToId),
              eq(maintenanceRequest.assignedToId, currentUser.id),
            ),
          ),
        ),
      database
        .insert(maintenanceResponse)
        .select(
          database
            .select({
              id: sql<string>`${responseId}`.as("id"),
              requestId: maintenanceRequest.id,
              technicianId: sql<string>`${currentUser.id}`.as("technician_id"),
              message: sql<string>`${parsed.data.message}`.as("message"),
              createdAt: sql<number>`${now.getTime()}`.as("created_at"),
            })
            .from(maintenanceRequest)
            .where(
              and(
                eq(maintenanceRequest.id, id),
                eq(maintenanceRequest.assignedToId, currentUser.id),
                eq(maintenanceRequest.status, "in_progress"),
              ),
            ),
        )
        .returning(),
    ]);
    if (!responses.length)
      throw new HTTPException(409, {
        message: "This request is no longer available for replies. Refresh the list.",
      });
    return c.json({ response: { ...responses[0], technicianName: currentUser.name } }, 201);
  });

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ message: error.message }, error.status);
    console.error("Maintenance request failed", error);
    return c.json({ message: "Unable to process the request. Please try again." }, 500);
  });
  return app;
}

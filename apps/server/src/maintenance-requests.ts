import { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceResponse,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { asc, desc, eq, getTableColumns, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import { assignMaintenanceRequest, listAssignableTechnicians } from "./administrator-functions";
import { createAuthenticatedRoutes, type Dependencies } from "./authenticated-routes";
import {
  deleteResolvedMaintenanceRequest,
  resolveMaintenanceRequest,
} from "./technician-functions";
import { createMaintenanceRequest } from "./user-functions";
import { respondToMaintenanceRequest } from "./report-messages";
import { changeMaintenanceRequestPriority } from "./report-priority";

export function createMaintenanceRequestRoutes(dependencies: Dependencies) {
  const app = createAuthenticatedRoutes(dependencies, {
    errorLogMessage: "Maintenance request failed",
    blockPendingStaff: true,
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

  return app;
}

import type { Database } from "@Maintenance-Request-System/db";
import { user } from "@Maintenance-Request-System/db/schema/auth";
import { maintenanceRequest } from "@Maintenance-Request-System/db/schema/maintenance-request";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import { ensureRole } from "../permissions";
import { ensureAssigneeIsTechnician } from "./permissions";
import { loadRequest } from "./load-request";

export async function listAssignableTechnicians(
  database: Database,
  actor: typeof user.$inferSelect,
) {
  ensureRole(actor, ["admin"]);
  // Staff approval grants the actual technician role; pending registrations remain users.
  return database
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(eq(user.role, "technician"))
    .orderBy(asc(user.name), asc(user.id));
}

export async function assignMaintenanceRequest(
  database: Database,
  actor: typeof user.$inferSelect,
  requestId: string,
  input: unknown,
) {
  ensureRole(actor, ["admin"]);
  const parsed = z
    .object({ technicianId: z.string().trim().min(1) })
    .strict()
    .safeParse(input);
  if (!parsed.success)
    throw new HTTPException(400, { message: "Choose a technician to assign this request." });
  const existing = await loadRequest(database, requestId);
  const id = existing.id;
  if (existing.status !== "open" && existing.status !== "in_progress")
    throw new HTTPException(409, { message: "Only open or in-progress requests can be assigned." });
  const [account] = await database.select().from(user).where(eq(user.id, parsed.data.technicianId));
  const technician = ensureAssigneeIsTechnician(account);

  const [assigned] = await database
    .update(maintenanceRequest)
    .set({ assignedToId: technician.id, status: "in_progress", updatedAt: new Date() })
    .where(
      and(
        eq(maintenanceRequest.id, id),
        eq(maintenanceRequest.status, existing.status),
        existing.assignedToId === null
          ? isNull(maintenanceRequest.assignedToId)
          : eq(maintenanceRequest.assignedToId, existing.assignedToId),
        // Recheck eligibility in the write as well as the initial validation.
        sql`exists (select 1 from ${user} where ${user.id} = ${technician.id} and ${user.role} = 'technician')`,
      ),
    )
    .returning();
  if (!assigned)
    throw new HTTPException(409, {
      message: "This request or technician has changed. Refresh the list.",
    });
  return { ...assigned, technicianName: technician.name };
}

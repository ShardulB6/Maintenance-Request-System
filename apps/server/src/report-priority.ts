import type { Database } from "@Maintenance-Request-System/db";
import type { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceRequestPriorities,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import { ensureCanChangeRequestPriority } from "./ensure-functions";
import { loadRequest } from "./load-request";

const prioritySchema = z
  .object({ priority: z.enum(maintenanceRequestPriorities).nullable() })
  .strict();

export async function changeMaintenanceRequestPriority(
  database: Database,
  actor: typeof user.$inferSelect,
  requestId: string,
  input: unknown,
) {
  const parsed = prioritySchema.safeParse(input);
  if (!parsed.success)
    throw new HTTPException(400, {
      message: "Choose low, normal, high, urgent, or no priority.",
    });
  const existing = await loadRequest(database, requestId);
  const id = existing.id;
  ensureCanChangeRequestPriority(actor, existing);

  const [updated] = await database
    .update(maintenanceRequest)
    .set({ priority: parsed.data.priority, updatedAt: new Date() })
    .where(
      and(
        eq(maintenanceRequest.id, id),
        actor.role === "technician" ? eq(maintenanceRequest.assignedToId, actor.id) : undefined,
        existing.priority === null
          ? isNull(maintenanceRequest.priority)
          : eq(maintenanceRequest.priority, existing.priority),
      ),
    )
    .returning({
      id: maintenanceRequest.id,
      priority: maintenanceRequest.priority,
      updatedAt: maintenanceRequest.updatedAt,
    });
  if (!updated)
    throw new HTTPException(409, {
      message: "This report's priority or assignment has changed. Refresh the list.",
    });
  return updated;
}

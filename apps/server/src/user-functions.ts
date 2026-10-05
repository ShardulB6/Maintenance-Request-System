import type { Database } from "@Maintenance-Request-System/db";
import type { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceRequestCategories,
  maintenanceRequestIdSchema,
  maintenanceRequestPriorities,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import { ensureRole } from "./ensure-functions";

const createRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(5000),
    location: z.string().trim().min(1).max(200),
    category: z.enum(maintenanceRequestCategories),
    priority: z.enum(maintenanceRequestPriorities).default("normal"),
  })
  .strict();

export async function createMaintenanceRequest(
  database: Database,
  actor: typeof user.$inferSelect,
  input: unknown,
) {
  const currentUser = ensureRole(actor, ["user"]);
  const parsed = createRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new HTTPException(400, {
      message:
        "Enter a title, description, location, valid category and priority within the allowed lengths.",
    });
  }
  const [request] = await database
    .insert(maintenanceRequest)
    .values({
      ...parsed.data,
      id: maintenanceRequestIdSchema.parse(crypto.randomUUID()),
      requesterId: currentUser.id,
    })
    .returning();
  return {
    ...request,
    requesterName: currentUser.name,
    technicianName: null,
    responses: [],
  };
}

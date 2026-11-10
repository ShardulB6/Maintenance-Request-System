import type { Database } from "@Maintenance-Request-System/db";
import type { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceRequestIdSchema,
  maintenanceResponse,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { and, eq, inArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import { ensureCanMessageRequest, ensureRequestExists, ensureRole } from "./ensure-functions";

const messageSchema = z.object({ message: z.string().trim().min(1).max(5000) }).strict();

export async function respondToMaintenanceRequest(
  database: Database,
  actor: typeof user.$inferSelect,
  requestId: string,
  input: unknown,
) {
  const currentUser = ensureRole(actor, ["user", "technician"]);
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success)
    throw new HTTPException(400, { message: "Enter a message between 1 and 5000 characters." });

  const id = maintenanceRequestIdSchema.parse(requestId);
  const [request] = await database
    .select()
    .from(maintenanceRequest)
    .where(eq(maintenanceRequest.id, id));
  ensureCanMessageRequest(currentUser, ensureRequestExists(request));

  // Recheck ownership or active assignment in the write so stale pages cannot send
  // messages after resolution, reassignment, or deletion.
  const permittedRequest = and(
    eq(maintenanceRequest.id, id),
    currentUser.role === "user"
      ? and(
          eq(maintenanceRequest.requesterId, currentUser.id),
          inArray(maintenanceRequest.status, ["open", "in_progress"]),
        )
      : and(
          eq(maintenanceRequest.assignedToId, currentUser.id),
          eq(maintenanceRequest.status, "in_progress"),
        ),
  );
  const now = new Date();
  const [, responses] = await database.batch([
    database.update(maintenanceRequest).set({ updatedAt: now }).where(permittedRequest),
    database
      .insert(maintenanceResponse)
      .select(
        database
          .select({
            id: sql<string>`${crypto.randomUUID()}`.as("id"),
            requestId: maintenanceRequest.id,
            authorId: sql<string>`${currentUser.id}`.as("technician_id"),
            message: sql<string>`${parsed.data.message}`.as("message"),
            createdAt: sql<number>`${now.getTime()}`.as("created_at"),
          })
          .from(maintenanceRequest)
          .where(permittedRequest),
      )
      .returning(),
  ]);
  if (!responses.length)
    throw new HTTPException(409, {
      message: "This report is no longer available for messages. Refresh the list.",
    });
  return { ...responses[0], authorName: currentUser.name };
}

import type { Database } from "@Maintenance-Request-System/db";
import type { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceResponse,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { and, eq, inArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import { ensureCanMessageRequest } from "./ensure-functions";
import { loadRequest } from "./load-request";

const messageSchema = z.object({ message: z.string().trim().min(1).max(5000) }).strict();

export async function respondToMaintenanceRequest(
  database: Database,
  actor: typeof user.$inferSelect,
  requestId: string,
  input: unknown,
) {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success)
    throw new HTTPException(400, { message: "Enter a message between 1 and 5000 characters." });

  const existing = await loadRequest(database, requestId);
  const id = existing.id;
  ensureCanMessageRequest(actor, existing);

  // Recheck ownership or active assignment in the write so stale pages cannot send
  // messages after resolution, reassignment, or deletion.
  const permittedRequest = and(
    eq(maintenanceRequest.id, id),
    actor.role === "user"
      ? and(
          eq(maintenanceRequest.requesterId, actor.id),
          inArray(maintenanceRequest.status, ["open", "in_progress"]),
        )
      : and(
          eq(maintenanceRequest.assignedToId, actor.id),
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
            authorId: sql<string>`${actor.id}`.as("technician_id"),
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
  return { ...responses[0], authorName: actor.name };
}

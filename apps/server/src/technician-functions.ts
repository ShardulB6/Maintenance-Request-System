import type { Database } from "@Maintenance-Request-System/db";
import type { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceRequestIdSchema,
  maintenanceResponse,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import {
  ensureCanChangeRequestStatus,
  ensureCanViewRequest,
  ensureRequestExists,
  ensureRole,
} from "./ensure-functions";

const responseSchema = z.object({ message: z.string().trim().min(1).max(5000) }).strict();
const resolutionSchema = z
  .object({ resolutionNotes: z.string().trim().max(5000).optional() })
  .strict();

export async function deleteResolvedMaintenanceRequest(
  database: Database,
  actor: typeof user.$inferSelect,
  requestId: string,
) {
  const currentUser = ensureRole(actor, ["technician"]);
  const id = maintenanceRequestIdSchema.parse(requestId);
  const [request] = await database
    .select()
    .from(maintenanceRequest)
    .where(eq(maintenanceRequest.id, id));
  const existing = ensureRequestExists(request);
  if (existing.assignedToId !== currentUser.id)
    throw new HTTPException(403, {
      message: "You can only delete requests assigned to you.",
    });
  if (existing.status !== "resolved")
    throw new HTTPException(409, { message: "Only resolved requests can be deleted." });

  // Recheck permissions and status atomically; responses are removed by the foreign-key cascade.
  const [deleted] = await database
    .delete(maintenanceRequest)
    .where(
      and(
        eq(maintenanceRequest.id, id),
        eq(maintenanceRequest.assignedToId, currentUser.id),
        eq(maintenanceRequest.status, "resolved"),
      ),
    )
    .returning({ id: maintenanceRequest.id });
  if (!deleted)
    throw new HTTPException(409, {
      message: "This request is no longer available to delete. Refresh the list.",
    });
  return deleted;
}

export async function resolveMaintenanceRequest(
  database: Database,
  actor: typeof user.$inferSelect,
  requestId: string,
  input: unknown,
) {
  const currentUser = ensureRole(actor, ["technician"]);
  const parsed = resolutionSchema.safeParse(input);
  if (!parsed.success)
    throw new HTTPException(400, {
      message: "Resolution notes must be no longer than 5000 characters.",
    });
  const id = maintenanceRequestIdSchema.parse(requestId);
  const [request] = await database
    .select()
    .from(maintenanceRequest)
    .where(eq(maintenanceRequest.id, id));
  ensureCanChangeRequestStatus(currentUser, ensureRequestExists(request), "resolved");

  const now = new Date();
  // Recheck assignment and status in the update to protect against stale pages.
  const [resolved] = await database
    .update(maintenanceRequest)
    .set({
      status: "resolved",
      resolvedAt: now,
      resolutionNotes: parsed.data.resolutionNotes || null,
      updatedAt: now,
    })
    .where(
      and(
        eq(maintenanceRequest.id, id),
        eq(maintenanceRequest.assignedToId, currentUser.id),
        eq(maintenanceRequest.status, "in_progress"),
      ),
    )
    .returning({
      id: maintenanceRequest.id,
      status: maintenanceRequest.status,
      resolvedAt: maintenanceRequest.resolvedAt,
      resolutionNotes: maintenanceRequest.resolutionNotes,
      updatedAt: maintenanceRequest.updatedAt,
    });
  if (!resolved)
    throw new HTTPException(409, {
      message: "This request is no longer available to resolve. Refresh the list.",
    });
  return resolved;
}

export async function respondToMaintenanceRequest(
  database: Database,
  actor: typeof user.$inferSelect,
  requestId: string,
  input: unknown,
) {
  const currentUser = ensureRole(actor, ["technician"]);
  const parsed = responseSchema.safeParse(input);
  if (!parsed.success)
    throw new HTTPException(400, { message: "Enter a response between 1 and 5000 characters." });
  const id = maintenanceRequestIdSchema.parse(requestId);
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
  return { ...responses[0], technicianName: currentUser.name };
}

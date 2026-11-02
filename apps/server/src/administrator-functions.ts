import type { Database } from "@Maintenance-Request-System/db";
import { user } from "@Maintenance-Request-System/db/schema/auth";
import {
  maintenanceRequest,
  maintenanceRequestIdSchema,
} from "@Maintenance-Request-System/db/schema/maintenance-request";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import {
  ensureAssigneeIsTechnician,
  ensureCanAssignRequest,
  ensureRequestExists,
  ensureRole,
} from "./ensure-functions";

export async function listAssignableTechnicians(
  database: Database,
  actor: typeof user.$inferSelect,
) {
  ensureCanAssignRequest(actor);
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
  ensureCanAssignRequest(actor);
  const parsed = z
    .object({ technicianId: z.string().trim().min(1) })
    .strict()
    .safeParse(input);
  if (!parsed.success)
    throw new HTTPException(400, { message: "Choose a technician to assign this request." });
  const id = maintenanceRequestIdSchema.parse(requestId);
  const [request] = await database
    .select()
    .from(maintenanceRequest)
    .where(eq(maintenanceRequest.id, id));
  const existing = ensureRequestExists(request);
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

export async function listPendingAccountApprovals(
  database: Database,
  actor: typeof user.$inferSelect,
) {
  ensureRole(actor, ["admin"]);
  return database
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
}

export async function reviewAccountApproval(
  database: Database,
  actor: typeof user.$inferSelect,
  targetId: string,
  input: unknown,
) {
  const reviewer = ensureRole(actor, ["admin"]);
  const parsed = z
    .object({ decision: z.enum(["approve", "reject"]) })
    .strict()
    .safeParse(input);
  if (!parsed.success) throw new HTTPException(400, { message: "Choose approve or reject" });
  if (targetId === reviewer.id)
    throw new HTTPException(403, { message: "You cannot review your own account" });
  const approved = parsed.data.decision === "approve";
  // Conditional update makes simultaneous reviews safe and grants only the requested role.
  const [account] = await database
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
  return account;
}

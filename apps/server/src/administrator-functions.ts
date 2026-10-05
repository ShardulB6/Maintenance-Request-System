import type { Database } from "@Maintenance-Request-System/db";
import { user } from "@Maintenance-Request-System/db/schema/auth";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import { ensureRole } from "./ensure-functions";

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

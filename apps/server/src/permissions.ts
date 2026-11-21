import type { Session } from "@Maintenance-Request-System/auth";
import type { UserRole } from "@Maintenance-Request-System/db/schema/auth";
import { HTTPException } from "hono/http-exception";

export type UserWithRole = Pick<Session["user"], "id" | "role">;

export function ensureRole<User extends UserWithRole>(
  user: User,
  allowedRoles: readonly UserRole[],
): User {
  if (!allowedRoles.includes(user.role)) {
    throw new HTTPException(403, { message: "Insufficient permissions." });
  }

  return user;
}

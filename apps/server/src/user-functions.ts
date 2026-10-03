import type { Session } from "@Maintenance-Request-System/auth";

type UserWithRole = Pick<Session["user"], "role"> | null | undefined;

export function isUser(user: UserWithRole): boolean {
  return user?.role === "user";
}

export function isTechnician(user: UserWithRole): boolean {
  return user?.role === "technician";
}

export function isAdmin(user: UserWithRole): boolean {
  return user?.role === "admin";
}

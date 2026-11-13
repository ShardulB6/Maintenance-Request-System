import type { Session } from "@Maintenance-Request-System/auth";
import type { UserRole } from "@Maintenance-Request-System/db/schema/auth";
import type { maintenanceRequest } from "@Maintenance-Request-System/db/schema/maintenance-request";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";

import { isAdmin, isTechnician, isUser } from "./role-functions";

type UserWithRole = Pick<Session["user"], "id" | "role">;
type Request = Pick<
  typeof maintenanceRequest.$inferSelect,
  "requesterId" | "assignedToId" | "status"
>;
type RequestStatus = Request["status"];

// Zod brands are compile-time markers. Only add them after the guard succeeds.
export type AuthenticatedUser = Session["user"] & z.$brand<"AuthenticatedUser">;
export type RoleCheckedUser<
  User extends UserWithRole = UserWithRole,
  Role extends UserRole = UserRole,
> = User & { role: Role } & z.$brand<"RoleCheckedUser">;
export type ExistingRequest<T extends Request = Request> = T & z.$brand<"ExistingRequest">;
export type ViewableRequest<T extends Request = Request> = ExistingRequest<T> &
  z.$brand<"ViewableRequest">;
export type EditableRequest<T extends Request = Request> = ViewableRequest<T> &
  z.$brand<"EditableRequest">;
export type AssignmentAuthorizedUser<User extends UserWithRole = UserWithRole> = RoleCheckedUser<
  User,
  "admin"
> &
  z.$brand<"AssignmentAuthorizedUser">;
export type TechnicianAssignee<User extends UserWithRole = UserWithRole> = User & {
  role: "technician";
} & z.$brand<"TechnicianAssignee">;
export type AllowedRequestStatusChange<
  T extends Request = Request,
  Status extends RequestStatus = RequestStatus,
> = {
  request: ViewableRequest<T>;
  nextStatus: Status;
} & z.$brand<"AllowedRequestStatusChange">;

// Resolved requests can be reopened. Closed and cancelled requests are final.
const statusTransitions: Record<RequestStatus, readonly RequestStatus[]> = {
  open: ["in_progress", "cancelled"],
  in_progress: ["resolved", "cancelled"],
  resolved: ["in_progress", "closed"],
  closed: [],
  cancelled: [],
};

// Pass the session returned by the server's auth.api.getSession().
export function ensureAuthenticated(session: Session | null | undefined): AuthenticatedUser {
  if (!session) {
    throw new HTTPException(401, { message: "Authentication required" });
  }

  return session.user as AuthenticatedUser;
}

export function ensureRole<User extends UserWithRole, const Role extends UserRole>(
  user: User,
  allowedRoles: readonly Role[],
): RoleCheckedUser<User, Role> {
  const roles: readonly UserRole[] = allowedRoles;
  if (!roles.includes(user.role)) {
    throw new HTTPException(403, { message: "Insufficient permissions" });
  }

  return user as RoleCheckedUser<User, Role>;
}

export function ensureRequestExists<T extends Request>(
  request: T | null | undefined,
): ExistingRequest<T> {
  if (request == null) {
    throw new HTTPException(404, { message: "Maintenance request not found" });
  }

  return request as ExistingRequest<T>;
}

export function ensureCanViewRequest<T extends Request>(
  user: UserWithRole,
  request: T,
): ViewableRequest<T> {
  if (
    isAdmin(user) ||
    (isUser(user) && request.requesterId === user.id) ||
    (isTechnician(user) && request.assignedToId === user.id)
  ) {
    return request as ViewableRequest<T>;
  }

  throw new HTTPException(403, { message: "You cannot access this maintenance request" });
}

// Residents can follow up on their own reports until the work is resolved.
// Technician replies require an active assignment, as before.
export function ensureCanMessageRequest<T extends Request>(
  user: UserWithRole,
  request: T,
): ViewableRequest<T> {
  ensureRole(user, ["user", "technician"]);
  const viewable = ensureCanViewRequest(user, request);
  if (isUser(user) && request.status !== "open" && request.status !== "in_progress") {
    throw new HTTPException(409, {
      message: "Messages are read-only once a report is resolved, closed, or cancelled.",
    });
  }
  if (isTechnician(user) && request.status !== "in_progress") {
    throw new HTTPException(409, { message: "Technicians can only message in-progress reports." });
  }
  return viewable;
}

// Priority changes are restricted to administrators and the assigned technician.
export function ensureCanChangeRequestPriority<T extends Request>(
  user: UserWithRole,
  request: T,
): ViewableRequest<T> {
  ensureRole(user, ["admin", "technician"]);
  return ensureCanViewRequest(user, request);
}

// Editing covers request details; assignment, priority and status use separate guards.
export function ensureCanEditRequest<T extends Request>(
  user: UserWithRole,
  request: T,
): EditableRequest<T> {
  const viewableRequest = ensureCanViewRequest(user, request);

  if (
    (isAdmin(user) && (request.status === "open" || request.status === "in_progress")) ||
    (isUser(user) && request.status === "open")
  ) {
    return viewableRequest as EditableRequest<T>;
  }

  throw new HTTPException(403, { message: "You cannot edit this maintenance request" });
}

export function ensureCanAssignRequest<User extends UserWithRole>(
  user: User,
): AssignmentAuthorizedUser<User> {
  return ensureRole(user, ["admin"]) as AssignmentAuthorizedUser<User>;
}

export function ensureAssigneeIsTechnician<User extends UserWithRole>(
  assignee: User | null | undefined,
): TechnicianAssignee<User> {
  if (!assignee) {
    throw new HTTPException(404, { message: "Assignee not found" });
  }

  if (!isTechnician(assignee)) {
    throw new HTTPException(400, { message: "Assignee must be a technician" });
  }

  return assignee as TechnicianAssignee<User>;
}

export function ensureCanChangeRequestStatus<T extends Request, const Status extends RequestStatus>(
  user: UserWithRole,
  request: T,
  nextStatus: Status,
): AllowedRequestStatusChange<T, Status> {
  const viewableRequest = ensureCanViewRequest(user, request);

  const canChangeStatus =
    isAdmin(user) ||
    (isTechnician(user) && (nextStatus === "in_progress" || nextStatus === "resolved")) ||
    (isUser(user) &&
      ((request.status === "open" && nextStatus === "cancelled") ||
        (request.status === "resolved" && nextStatus === "closed")));

  if (!canChangeStatus) {
    throw new HTTPException(403, { message: "You cannot change this request's status" });
  }

  if (!statusTransitions[request.status].includes(nextStatus)) {
    throw new HTTPException(409, {
      message: `Cannot change request status from ${request.status} to ${nextStatus}`,
    });
  }

  if ((nextStatus === "in_progress" || nextStatus === "resolved") && !request.assignedToId) {
    throw new HTTPException(409, {
      message: "Assign a technician before starting or resolving work",
    });
  }

  return { request: viewableRequest, nextStatus } as AllowedRequestStatusChange<T, Status>;
}

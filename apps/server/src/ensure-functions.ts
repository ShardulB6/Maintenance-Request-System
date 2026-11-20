import type { Session } from "@Maintenance-Request-System/auth";
import type { UserRole } from "@Maintenance-Request-System/db/schema/auth";
import type { maintenanceRequest } from "@Maintenance-Request-System/db/schema/maintenance-request";
import { HTTPException } from "hono/http-exception";

type UserWithRole = Pick<Session["user"], "id" | "role">;
type Request = Pick<
  typeof maintenanceRequest.$inferSelect,
  "requesterId" | "assignedToId" | "status"
>;
type RequestStatus = Request["status"];

// Resolved requests can be reopened. Closed and cancelled requests are final.
const statusTransitions: Record<RequestStatus, readonly RequestStatus[]> = {
  open: ["in_progress", "cancelled"],
  in_progress: ["resolved", "cancelled"],
  resolved: ["in_progress", "closed"],
  closed: [],
  cancelled: [],
};

export function ensureRole<User extends UserWithRole>(
  user: User,
  allowedRoles: readonly UserRole[],
): User {
  if (!allowedRoles.includes(user.role)) {
    throw new HTTPException(403, { message: "Insufficient permissions." });
  }

  return user;
}

export function ensureRequestExists<T extends Request>(request: T | null | undefined): T {
  if (request == null) {
    throw new HTTPException(404, { message: "Maintenance request not found." });
  }

  return request;
}

export function ensureCanViewRequest<T extends Request>(user: UserWithRole, request: T): T {
  if (
    user.role === "admin" ||
    (user.role === "user" && request.requesterId === user.id) ||
    (user.role === "technician" && request.assignedToId === user.id)
  ) {
    return request;
  }

  throw new HTTPException(403, { message: "You cannot access this maintenance request." });
}

// Residents can follow up on their own reports until the work is resolved.
// Technician replies require an active assignment, as before.
export function ensureCanMessageRequest<T extends Request>(user: UserWithRole, request: T): T {
  ensureRole(user, ["user", "technician"]);
  const viewable = ensureCanViewRequest(user, request);
  if (user.role === "user" && request.status !== "open" && request.status !== "in_progress") {
    throw new HTTPException(409, {
      message: "Messages are read-only once a report is resolved, closed, or cancelled.",
    });
  }
  if (user.role === "technician" && request.status !== "in_progress") {
    throw new HTTPException(409, { message: "Technicians can only message in-progress reports." });
  }
  return viewable;
}

// Priority changes are restricted to administrators and the assigned technician.
export function ensureCanChangeRequestPriority<T extends Request>(
  user: UserWithRole,
  request: T,
): T {
  ensureRole(user, ["admin", "technician"]);
  return ensureCanViewRequest(user, request);
}

export function ensureAssigneeIsTechnician<User extends UserWithRole>(
  assignee: User | null | undefined,
): User {
  if (!assignee) {
    throw new HTTPException(404, { message: "Assignee not found." });
  }

  if (assignee.role !== "technician") {
    throw new HTTPException(400, { message: "Assignee must be a technician." });
  }

  return assignee;
}

export function ensureCanChangeRequestStatus<T extends Request, const Status extends RequestStatus>(
  user: UserWithRole,
  request: T,
  nextStatus: Status,
) {
  const viewableRequest = ensureCanViewRequest(user, request);

  const canChangeStatus =
    user.role === "admin" ||
    (user.role === "technician" && (nextStatus === "in_progress" || nextStatus === "resolved")) ||
    (user.role === "user" &&
      ((request.status === "open" && nextStatus === "cancelled") ||
        (request.status === "resolved" && nextStatus === "closed")));

  if (!canChangeStatus) {
    throw new HTTPException(403, { message: "You cannot change this request's status." });
  }

  if (!statusTransitions[request.status].includes(nextStatus)) {
    throw new HTTPException(409, {
      message: `Cannot change request status from ${request.status} to ${nextStatus}.`,
    });
  }

  if ((nextStatus === "in_progress" || nextStatus === "resolved") && !request.assignedToId) {
    throw new HTTPException(409, {
      message: "Assign a technician before starting or resolving work.",
    });
  }

  return { request: viewableRequest, nextStatus };
}

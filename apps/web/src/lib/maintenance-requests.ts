import { request } from "./api";

export const categories = ["plumbing", "electrical", "hvac", "general"] as const;
export const priorities = ["low", "normal", "high", "urgent"] as const;
export type NewMaintenanceRequest = {
  title: string;
  description: string;
  location: string;
  category: (typeof categories)[number];
  priority: (typeof priorities)[number];
};
export type MaintenanceResponse = {
  id: string;
  requestId: string;
  technicianId: string;
  technicianName: string;
  message: string;
  createdAt: string;
};
export type MaintenanceRequest = NewMaintenanceRequest & {
  id: string;
  requesterId: string;
  requesterName: string;
  assignedToId: string | null;
  technicianName: string | null;
  status: "open" | "in_progress" | "resolved" | "closed" | "cancelled";
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  responses: MaintenanceResponse[];
};
export type MaintenanceResolution = Pick<
  MaintenanceRequest,
  "id" | "status" | "updatedAt" | "resolvedAt" | "resolutionNotes"
>;
export type Technician = { id: string; name: string; email: string };
export type MaintenanceAssignment = Pick<
  MaintenanceRequest,
  "id" | "assignedToId" | "technicianName" | "status" | "updatedAt"
>;

export async function getAssignableTechnicians(signal?: AbortSignal) {
  return (await request<{ technicians: Technician[] }>("/requests/technicians", { signal }))
    .technicians;
}

export async function assignRequest(id: string, technicianId: string) {
  return (
    await request<{ request: MaintenanceAssignment }>(
      `/requests/${encodeURIComponent(id)}/assign`,
      {
        method: "POST",
        body: JSON.stringify({ technicianId }),
      },
    )
  ).request;
}

export async function getMaintenanceRequests(signal?: AbortSignal) {
  return (await request<{ requests: MaintenanceRequest[] }>("/requests", { signal })).requests;
}
export async function createMaintenanceRequest(data: NewMaintenanceRequest) {
  return (
    await request<{ request: MaintenanceRequest }>("/requests", {
      method: "POST",
      body: JSON.stringify(data),
    })
  ).request;
}
export async function respondToRequest(id: string, message: string) {
  return (
    await request<{ response: MaintenanceResponse }>(
      `/requests/${encodeURIComponent(id)}/responses`,
      {
        method: "POST",
        body: JSON.stringify({ message }),
      },
    )
  ).response;
}

export async function resolveRequest(id: string, resolutionNotes: string) {
  return (
    await request<{ request: MaintenanceResolution }>(
      `/requests/${encodeURIComponent(id)}/resolve`,
      {
        method: "POST",
        body: JSON.stringify({ resolutionNotes }),
      },
    )
  ).request;
}

export async function deleteResolvedRequest(id: string) {
  return (
    await request<{ request: Pick<MaintenanceRequest, "id"> }>(
      `/requests/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    )
  ).request;
}

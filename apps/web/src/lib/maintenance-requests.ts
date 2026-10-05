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
  responses: MaintenanceResponse[];
};

export async function getMaintenanceRequests() {
  return (await request<{ requests: MaintenanceRequest[] }>("/requests")).requests;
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

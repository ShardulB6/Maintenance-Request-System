import { ENV } from "../env";

export type PortalRole = "user" | "technician" | "admin";
export type Account = {
  id: string;
  name: string;
  email: string;
  role: PortalRole;
  requestedRole: "technician" | "admin" | null;
  approvalStatus: "pending" | "approved" | "rejected";
};
export type PendingAccount = Account & { createdAt: string; reviewedAt: string | null };

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${ENV.VITE_SERVER_URL}/api${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? "Unable to connect. Please try again.");
  }
  return response.json();
}

export async function getAccount() {
  return (await request<{ account: Account }>("/account")).account;
}
export async function getPendingAccounts() {
  return (await request<{ accounts: PendingAccount[] }>("/admin/account-approvals")).accounts;
}
export function reviewAccount(id: string, decision: "approve" | "reject") {
  return request<{ account: PendingAccount }>(
    `/admin/account-approvals/${encodeURIComponent(id)}`,
    {
      method: "POST",
      body: JSON.stringify({ decision }),
    },
  );
}
export function accountDestination(account: Account) {
  if (account.role === "user" && account.requestedRole) return "/pending-approval" as const;
  return account.role === "admin" ? ("/admin/accounts" as const) : ("/dashboard" as const);
}

import type {
  ApprovalStatus,
  StaffRole,
  UserRole,
} from "@Maintenance-Request-System/db/auth-constants";

import { request } from "./api";

export type PortalRole = UserRole;
export type Account = {
  id: string;
  name: string;
  email: string;
  role: PortalRole;
  requestedRole: StaffRole | null;
  approvalStatus: ApprovalStatus;
};
export type PendingAccount = Account & { createdAt: string; reviewedAt: string | null };

export function isAwaitingApproval(account: Pick<Account, "role" | "requestedRole">) {
  return account.role === "user" && !!account.requestedRole;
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
  if (isAwaitingApproval(account)) return "/pending-approval" as const;
  return "/dashboard" as const;
}

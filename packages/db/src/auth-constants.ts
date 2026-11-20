export const userRoles = ["technician", "admin", "user"] as const;
export type UserRole = (typeof userRoles)[number];

export const staffRoles = ["technician", "admin"] as const;
export type StaffRole = (typeof staffRoles)[number];

export const approvalStatuses = ["pending", "approved", "rejected"] as const;
export type ApprovalStatus = (typeof approvalStatuses)[number];

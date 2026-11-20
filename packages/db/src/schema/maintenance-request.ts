import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index, check } from "drizzle-orm/sqlite-core";
import { z } from "zod";

import { user } from "./auth";

export const maintenanceRequestIdSchema = z.string().min(1).brand<"MaintenanceRequestId">();
export type MaintenanceRequestId = z.infer<typeof maintenanceRequestIdSchema>;

export const maintenanceRequestCategories = ["plumbing", "electrical", "hvac", "general"] as const;
export const maintenanceRequestPriorities = ["low", "normal", "high", "urgent"] as const;
export const maintenanceRequestStatuses = [
  "open",
  "in_progress",
  "resolved",
  "closed",
  "cancelled",
] as const;

function enumValues(values: readonly string[]) {
  return sql.raw(values.map((value) => `'${value.replaceAll("'", "''")}'`).join(", "));
}

export const maintenanceRequest = sqliteTable(
  "maintenance_requests",
  {
    id: text("id").$type<MaintenanceRequestId>().primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    location: text("location").notNull(),
    category: text("category", { enum: maintenanceRequestCategories }).notNull(),
    priority: text("priority", { enum: maintenanceRequestPriorities }),
    status: text("status", { enum: maintenanceRequestStatuses }).notNull().default("open"),
    requesterId: text("requester_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    assignedToId: text("assigned_to_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => new Date())
      .notNull(),
    resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
    resolutionNotes: text("resolution_notes"),
  },
  (table) => [
    index("maintenance_requests_requester_idx").on(table.requesterId),
    index("maintenance_requests_assigned_to_idx").on(table.assignedToId),
    index("maintenance_requests_status_idx").on(table.status),
    check(
      "maintenance_requests_category_check",
      sql`${table.category} in (${enumValues(maintenanceRequestCategories)})`,
    ),
    check(
      "maintenance_requests_priority_check",
      sql`${table.priority} in (${enumValues(maintenanceRequestPriorities)})`,
    ),
    check(
      "maintenance_requests_status_check",
      sql`${table.status} in (${enumValues(maintenanceRequestStatuses)})`,
    ),
  ],
);

export const maintenanceResponse = sqliteTable(
  "maintenance_responses",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id")
      .$type<MaintenanceRequestId>()
      .notNull()
      .references(() => maintenanceRequest.id, { onDelete: "cascade" }),
    // Keep the existing SQL column so stored technician replies remain intact.
    authorId: text("technician_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    message: text("message").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [index("maintenance_responses_request_idx").on(table.requestId, table.createdAt)],
);

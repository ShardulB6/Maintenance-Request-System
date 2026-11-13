-- D1 keeps foreign keys enabled inside migrations. Back up replies before
-- rebuilding their parent table, since DROP TABLE triggers ON DELETE CASCADE.
CREATE TABLE `__priority_migration_responses` AS SELECT `id`, `request_id`, `technician_id`, `message`, `created_at` FROM `maintenance_responses`;
--> statement-breakpoint
CREATE TABLE `__new_maintenance_requests` (
	`id` text PRIMARY KEY,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`location` text NOT NULL,
	`category` text NOT NULL,
	`priority` text,
	`status` text DEFAULT 'open' NOT NULL,
	`requester_id` text NOT NULL,
	`assigned_to_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`resolved_at` integer,
	`resolution_notes` text,
	CONSTRAINT `fk_maintenance_requests_requester_id_user_id_fk` FOREIGN KEY (`requester_id`) REFERENCES `user`(`id`) ON DELETE RESTRICT,
	CONSTRAINT `fk_maintenance_requests_assigned_to_id_user_id_fk` FOREIGN KEY (`assigned_to_id`) REFERENCES `user`(`id`) ON DELETE SET NULL,
	CONSTRAINT "maintenance_requests_category_check" CHECK("category" in ('plumbing', 'electrical', 'hvac', 'general')),
	CONSTRAINT "maintenance_requests_priority_check" CHECK("priority" in ('low', 'normal', 'high', 'urgent')),
	CONSTRAINT "maintenance_requests_status_check" CHECK("status" in ('open', 'in_progress', 'resolved', 'closed', 'cancelled'))
);
--> statement-breakpoint
INSERT INTO `__new_maintenance_requests`(`id`, `title`, `description`, `location`, `category`, `priority`, `status`, `requester_id`, `assigned_to_id`, `created_at`, `updated_at`, `resolved_at`, `resolution_notes`) SELECT `id`, `title`, `description`, `location`, `category`, `priority`, `status`, `requester_id`, `assigned_to_id`, `created_at`, `updated_at`, `resolved_at`, `resolution_notes` FROM `maintenance_requests`;--> statement-breakpoint
DROP TABLE `maintenance_requests`;--> statement-breakpoint
ALTER TABLE `__new_maintenance_requests` RENAME TO `maintenance_requests`;--> statement-breakpoint
INSERT INTO `maintenance_responses` (`id`, `request_id`, `technician_id`, `message`, `created_at`) SELECT `id`, `request_id`, `technician_id`, `message`, `created_at` FROM `__priority_migration_responses`;
--> statement-breakpoint
DROP TABLE `__priority_migration_responses`;
--> statement-breakpoint
CREATE INDEX `maintenance_requests_requester_idx` ON `maintenance_requests` (`requester_id`);--> statement-breakpoint
CREATE INDEX `maintenance_requests_assigned_to_idx` ON `maintenance_requests` (`assigned_to_id`);--> statement-breakpoint
CREATE INDEX `maintenance_requests_status_idx` ON `maintenance_requests` (`status`);

CREATE TABLE `maintenance_responses` (
	`id` text PRIMARY KEY,
	`request_id` text NOT NULL,
	`technician_id` text NOT NULL,
	`message` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `fk_maintenance_responses_request_id_maintenance_requests_id_fk` FOREIGN KEY (`request_id`) REFERENCES `maintenance_requests`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_maintenance_responses_technician_id_user_id_fk` FOREIGN KEY (`technician_id`) REFERENCES `user`(`id`) ON DELETE RESTRICT
);
--> statement-breakpoint
CREATE INDEX `maintenance_responses_request_idx` ON `maintenance_responses` (`request_id`,`created_at`);
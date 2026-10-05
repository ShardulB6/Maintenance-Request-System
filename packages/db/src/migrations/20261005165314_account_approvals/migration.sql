ALTER TABLE `user` ADD `requested_role` text CONSTRAINT `user_requested_role_check` CHECK (`requested_role` in ('technician', 'admin'));--> statement-breakpoint
ALTER TABLE `user` ADD `approval_status` text DEFAULT 'pending' NOT NULL CONSTRAINT `user_approval_status_check` CHECK (`approval_status` in ('pending', 'approved', 'rejected'));--> statement-breakpoint
ALTER TABLE `user` ADD `reviewed_by` text;--> statement-breakpoint
ALTER TABLE `user` ADD `reviewed_at` integer;--> statement-breakpoint
CREATE INDEX `user_pending_approval_idx` ON `user` (`approval_status`,`requested_role`);

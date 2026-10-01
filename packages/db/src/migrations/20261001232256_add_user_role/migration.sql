-- Enforce the role constraint on the added column without rebuilding the user
-- table, which is referenced by sessions and accounts.
ALTER TABLE `user` ADD `role` text DEFAULT 'user' NOT NULL
  CONSTRAINT `user_role_check` CHECK (`role` IN ('technician', 'admin', 'user'));

CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`protocol` text NOT NULL,
	`username` text NOT NULL UNIQUE,
	`password` text NOT NULL,
	`limit_ip` integer NOT NULL,
	`limit_quota` integer NOT NULL,
	`status` text,
	`expired_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);

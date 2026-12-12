CREATE TABLE `accounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`type` text NOT NULL,
	`protocol` text NOT NULL,
	`username` text NOT NULL UNIQUE,
	`password` text NOT NULL,
	`limit_ip` integer DEFAULT 0 NOT NULL,
	`used_ip` integer DEFAULT 0 NOT NULL,
	`limit_quota` integer DEFAULT 0 NOT NULL,
	`used_quota` integer DEFAULT 0 NOT NULL,
	`status` text,
	`locked_at` integer,
	`unlocked_at` integer,
	`expired_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `configs` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`ip` text NOT NULL,
	`city` text NOT NULL,
	`isp` text NOT NULL,
	`domain` text NOT NULL,
	`nameserver` text NOT NULL,
	`api_token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);

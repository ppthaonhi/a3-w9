CREATE TABLE `visit_activity` (
	`id` text PRIMARY KEY NOT NULL,
	`visitor` text NOT NULL,
	`visit` text NOT NULL,
	`at` integer NOT NULL,
	`device` text NOT NULL,
	`browser` text NOT NULL,
	`area` text NOT NULL,
	`views` integer NOT NULL,
	`opens` integer NOT NULL,
	`duration` integer NOT NULL,
	`clicks` integer NOT NULL,
	`touch` integer NOT NULL,
	`mouse` integer NOT NULL,
	`cells` text NOT NULL,
	`targets` text NOT NULL,
	`features` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `visit_period` ON `visit_activity` (`at`);--> statement-breakpoint
CREATE TABLE `ai_activity` (
	`bucket` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL,
	`kind` text NOT NULL,
	`outcome` text NOT NULL,
	`n` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ai_period` ON `ai_activity` (`at`);--> statement-breakpoint
CREATE TABLE `visit_browsers` (
	`id` text PRIMARY KEY NOT NULL,
	`first_seen` integer NOT NULL,
	`last_seen` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `visit_expiry` ON `visit_browsers` (`last_seen`);
CREATE TABLE `guitar_plans` (
	`scope` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`plan` text
);
--> statement-breakpoint
CREATE INDEX `expired_plans` ON `guitar_plans` (`expires`);
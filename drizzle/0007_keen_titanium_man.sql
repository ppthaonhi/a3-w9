CREATE TABLE `player_feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL,
	`mode` text NOT NULL,
	`stage` integer NOT NULL,
	`device` text NOT NULL,
	`finished` integer NOT NULL,
	`goal` integer NOT NULL,
	`guitar` integer NOT NULL,
	`obstacle` integer NOT NULL,
	`priority` integer NOT NULL,
	`again` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `feedback_period` ON `player_feedback` (`at`);--> statement-breakpoint
ALTER TABLE `visit_activity` ADD `play_key` text;--> statement-breakpoint
ALTER TABLE `visit_activity` ADD `mode` text;--> statement-breakpoint
ALTER TABLE `visit_activity` ADD `stage` integer;--> statement-breakpoint
ALTER TABLE `visit_activity` ADD `finished` integer;--> statement-breakpoint
CREATE INDEX `visit_play` ON `visit_activity` (`play_key`,`at`);
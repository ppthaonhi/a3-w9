CREATE TABLE `counters` (
	`type` text PRIMARY KEY NOT NULL,
	`n` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `gestures` (
	`room` text NOT NULL,
	`player` integer NOT NULL,
	`n` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`data` text NOT NULL,
	FOREIGN KEY (`room`) REFERENCES `rooms`(`ref`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `player_stream` ON `gestures` (`room`,`player`,`n`);--> statement-breakpoint
CREATE INDEX `active_gestures` ON `gestures` (`at`);--> statement-breakpoint
CREATE TABLE `listeners` (
	`id` text PRIMARY KEY NOT NULL,
	`seen` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`ref` text NOT NULL,
	`host` text NOT NULL,
	`guest` text,
	`game` text NOT NULL,
	`stage` integer NOT NULL,
	`version` integer NOT NULL,
	`seen` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rooms_ref_unique` ON `rooms` (`ref`);--> statement-breakpoint
CREATE INDEX `active_rooms` ON `rooms` (`seen`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`stage` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `songs` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`payload` text NOT NULL,
	`plays` integer DEFAULT 0 NOT NULL,
	`counts` text DEFAULT '{}' NOT NULL,
	`serial` integer DEFAULT 0 NOT NULL,
	`last` text,
	`updated` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `songs_source_unique` ON `songs` (`source`);
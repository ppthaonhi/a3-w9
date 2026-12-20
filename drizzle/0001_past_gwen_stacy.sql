CREATE TABLE `shows` (
	`ticket` text PRIMARY KEY NOT NULL,
	`secret` text NOT NULL,
	`state` text NOT NULL,
	`version` integer NOT NULL,
	`score` text,
	`seen` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shows_secret_unique` ON `shows` (`secret`);--> statement-breakpoint
CREATE INDEX `active_shows` ON `shows` (`seen`);
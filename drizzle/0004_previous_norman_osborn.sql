ALTER TABLE `shows` ADD `guest_code` text;--> statement-breakpoint
CREATE UNIQUE INDEX `shows_guest_code_unique` ON `shows` (`guest_code`);
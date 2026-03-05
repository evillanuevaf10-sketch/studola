CREATE TABLE `group_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`startedBy` int NOT NULL,
	`durationMinutes` int NOT NULL DEFAULT 25,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`endedAt` timestamp,
	CONSTRAINT `group_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `study_groups` ADD `pinnedMessage` text;--> statement-breakpoint
ALTER TABLE `study_groups` ADD `pinnedAt` timestamp;
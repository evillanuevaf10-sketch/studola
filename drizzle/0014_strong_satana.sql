CREATE TABLE `group_announcement_reactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`userId` int NOT NULL,
	`emoji` varchar(8) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `group_announcement_reactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `study_groups` ADD `topicOfWeekId` int;
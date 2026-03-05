CREATE TABLE `group_challenge_answers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`challengeId` int NOT NULL,
	`userId` int NOT NULL,
	`answers` json NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`completedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `group_challenge_answers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `group_challenges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`topicId` int NOT NULL,
	`createdBy` int NOT NULL,
	`questionIds` json NOT NULL,
	`deadline` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `group_challenges_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `group_xp` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`totalXp` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `group_xp_id` PRIMARY KEY(`id`),
	CONSTRAINT `group_xp_groupId_unique` UNIQUE(`groupId`)
);
--> statement-breakpoint
CREATE TABLE `group_xp_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`userId` int NOT NULL,
	`amount` int NOT NULL,
	`reason` varchar(128) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `group_xp_log_id` PRIMARY KEY(`id`)
);

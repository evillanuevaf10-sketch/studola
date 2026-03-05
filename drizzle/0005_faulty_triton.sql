CREATE TABLE `daily_challenge_seeds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`challengeDate` varchar(10) NOT NULL,
	`topicId` int NOT NULL,
	`questionIds` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `daily_challenge_seeds_id` PRIMARY KEY(`id`),
	CONSTRAINT `daily_challenge_seeds_challengeDate_unique` UNIQUE(`challengeDate`)
);
--> statement-breakpoint
CREATE TABLE `mastery_decay_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`runDate` varchar(10) NOT NULL,
	`usersAffected` int NOT NULL DEFAULT 0,
	`topicsDecayed` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mastery_decay_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `daily_challenge_attempts` MODIFY COLUMN `challengeDate` varchar(10) NOT NULL;
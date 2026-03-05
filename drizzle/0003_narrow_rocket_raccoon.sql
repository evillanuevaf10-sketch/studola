CREATE TABLE `boss_battle_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`subjectId` int NOT NULL,
	`score` float NOT NULL,
	`passed` boolean NOT NULL,
	`xpEarned` int NOT NULL DEFAULT 0,
	`answers` json,
	`completedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `boss_battle_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `daily_challenge_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`challengeDate` date NOT NULL,
	`topicId` int NOT NULL,
	`score` float NOT NULL,
	`xpEarned` int NOT NULL DEFAULT 0,
	`answers` json,
	`completedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `daily_challenge_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `streakFreezes` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `weeklyXp` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `weeklyXpResetAt` timestamp;--> statement-breakpoint
ALTER TABLE `users` ADD `comboCount` int DEFAULT 0 NOT NULL;
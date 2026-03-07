CREATE TABLE `password_reset_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` bigint NOT NULL,
	`usedAt` bigint,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `password_reset_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_reset_tokens_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `shared_decks` MODIFY COLUMN `topicId` int;--> statement-breakpoint
ALTER TABLE `shared_decks` ADD `customDeckId` int;--> statement-breakpoint
ALTER TABLE `shared_decks` ADD `isPublic` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `studyGoal` enum('premed_classes','mcat_prep','med_student_classes','step2_prep');--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(255);
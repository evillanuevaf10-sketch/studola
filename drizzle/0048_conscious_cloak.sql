CREATE TABLE `deck_ratings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sharedDeckId` int NOT NULL,
	`userId` int NOT NULL,
	`rating` int NOT NULL,
	`reviewText` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deck_ratings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `custom_decks` ADD `clonedFromId` int;--> statement-breakpoint
ALTER TABLE `shared_decks` ADD `cloneCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `shared_decks` ADD `avgRating` float;--> statement-breakpoint
ALTER TABLE `shared_decks` ADD `ratingCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `shared_decks` ADD `subjectTag` varchar(64);--> statement-breakpoint
ALTER TABLE `shared_decks` ADD `examTag` enum('mcat','step1','step2','premed','other');
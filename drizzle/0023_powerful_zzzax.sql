CREATE TABLE `custom_deck_cards` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deckId` int NOT NULL,
	`front` text NOT NULL,
	`back` text NOT NULL,
	`frontImageUrl` text,
	`backImageUrl` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `custom_deck_cards_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `custom_decks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(128) NOT NULL,
	`description` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `custom_decks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `group_study_challenge_progress` (
	`id` int AUTO_INCREMENT NOT NULL,
	`challengeId` int NOT NULL,
	`userId` int NOT NULL,
	`progress` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `group_study_challenge_progress_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `group_study_challenges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`createdBy` int NOT NULL,
	`title` varchar(128) NOT NULL,
	`description` text,
	`targetType` enum('cards','quizzes','xp') NOT NULL DEFAULT 'cards',
	`targetCount` int NOT NULL DEFAULT 20,
	`deadline` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `group_study_challenges_id` PRIMARY KEY(`id`)
);

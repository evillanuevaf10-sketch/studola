CREATE TABLE `shared_decks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`topicId` int NOT NULL,
	`creatorId` int NOT NULL,
	`shareToken` varchar(32) NOT NULL,
	`title` varchar(128) NOT NULL,
	`description` text,
	`cardCount` int NOT NULL DEFAULT 0,
	`importCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `shared_decks_id` PRIMARY KEY(`id`),
	CONSTRAINT `shared_decks_shareToken_unique` UNIQUE(`shareToken`)
);

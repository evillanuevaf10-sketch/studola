CREATE TABLE `battle_answers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`battleId` int NOT NULL,
	`userId` int NOT NULL,
	`questionId` int NOT NULL,
	`selected` varchar(1) NOT NULL,
	`correct` boolean NOT NULL,
	`answeredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `battle_answers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `battle_rooms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(8) NOT NULL,
	`challengerId` int NOT NULL,
	`challengedId` int,
	`topicId` int NOT NULL,
	`xpWager` int NOT NULL DEFAULT 50,
	`status` enum('waiting','active','finished','expired') NOT NULL DEFAULT 'waiting',
	`questionIds` json,
	`winnerId` int,
	`challengerScore` float,
	`challengedScore` float,
	`xpTransferred` int NOT NULL DEFAULT 0,
	`expiresAt` timestamp NOT NULL,
	`startedAt` timestamp,
	`finishedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `battle_rooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `battle_rooms_code_unique` UNIQUE(`code`)
);

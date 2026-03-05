CREATE TABLE `passage_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`passageId` int NOT NULL,
	`score` int NOT NULL,
	`total` int NOT NULL,
	`xpEarned` int NOT NULL DEFAULT 0,
	`completedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `passage_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `passage_questions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`passageId` int NOT NULL,
	`question` text NOT NULL,
	`optionA` text NOT NULL,
	`optionB` text NOT NULL,
	`optionC` text NOT NULL,
	`optionD` text NOT NULL,
	`correctOption` varchar(1) NOT NULL,
	`explanation` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	CONSTRAINT `passage_questions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `passages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`topicId` int NOT NULL,
	`difficulty` enum('easy','medium','hard') NOT NULL,
	`passageText` text NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `passages_id` PRIMARY KEY(`id`)
);

CREATE TABLE `feynman_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`topicId` int NOT NULL,
	`response` text NOT NULL,
	`aiScore` int,
	`aiFeedback` text,
	`xpAwarded` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `feynman_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mental_health_checkins` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`energy` int NOT NULL,
	`motivation` int NOT NULL,
	`anxiety` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mental_health_checkins_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rest_days` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rest_days_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `study_room_members` (
	`id` int AUTO_INCREMENT NOT NULL,
	`roomId` int NOT NULL,
	`userId` int NOT NULL,
	`xpAtJoin` int NOT NULL DEFAULT 0,
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `study_room_members_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `study_rooms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(128) NOT NULL,
	`hostUserId` int NOT NULL,
	`status` enum('active','closed') NOT NULL DEFAULT 'active',
	`pomodoroMinutes` int NOT NULL DEFAULT 25,
	`startedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `study_rooms_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `flashcards` ADD `yieldTier` int DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE `practice_exam_attempts` ADD `testDayMode` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `practice_exam_attempts` ADD `pressureReport` text;--> statement-breakpoint
ALTER TABLE `quiz_questions` ADD `yieldTier` int DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `goalScore` int;--> statement-breakpoint
ALTER TABLE `users` ADD `myWhy` text;
CREATE TABLE `study_plan_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`planId` int NOT NULL,
	`scheduledDate` varchar(10) NOT NULL,
	`taskType` enum('topic','practice_exam','review') NOT NULL,
	`contentId` varchar(64) NOT NULL,
	`contentLabel` varchar(128),
	`status` enum('pending','in_progress','completed') NOT NULL DEFAULT 'pending',
	`sortOrder` int NOT NULL DEFAULT 0,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `study_plan_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `study_plans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`examDate` varchar(10) NOT NULL,
	`targetScore` int NOT NULL,
	`diagnosticResults` text NOT NULL DEFAULT ('{}'),
	`userAvailability` text NOT NULL DEFAULT ('{}'),
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `study_plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `onboardingCompleted` boolean DEFAULT false NOT NULL;
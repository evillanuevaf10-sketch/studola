CREATE TABLE `study_plan_template_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`templateId` int NOT NULL,
	`dayOffset` int NOT NULL,
	`taskType` enum('quiz','flashcards','practice_exam','passages','review','feynman','rest') NOT NULL,
	`contentLabel` varchar(128) NOT NULL,
	`topicId` int,
	`subjectId` int,
	`sortOrder` int NOT NULL DEFAULT 0,
	CONSTRAINT `study_plan_template_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `study_plan_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(128) NOT NULL,
	`description` text,
	`durationWeeks` int NOT NULL,
	`createdBy` int NOT NULL,
	`isPublished` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `study_plan_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `xp_shop_items` MODIFY COLUMN `itemType` enum('profile_theme','avatar_frame','badge_frame','streak_freeze') NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `notifSrsEnabled` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `notifExamEnabled` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `notifSrsThreshold` int DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `notifExamDaysThreshold` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `streakFreezes` int DEFAULT 0 NOT NULL;
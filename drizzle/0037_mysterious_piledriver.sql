CREATE TABLE `beta_feedback` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`rating` int NOT NULL,
	`category` varchar(64) NOT NULL DEFAULT 'general',
	`message` text NOT NULL,
	`page` varchar(256),
	`status` enum('new','reviewed','resolved') NOT NULL DEFAULT 'new',
	`adminNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `beta_feedback_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `changelog` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(256) NOT NULL,
	`body` text NOT NULL,
	`type` enum('feature','improvement','fix','announcement') NOT NULL DEFAULT 'feature',
	`publishedAt` timestamp NOT NULL DEFAULT (now()),
	`createdBy` int NOT NULL,
	CONSTRAINT `changelog_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `changelog_reads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`lastReadAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `changelog_reads_id` PRIMARY KEY(`id`)
);

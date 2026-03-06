CREATE TABLE `content_flags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`contentType` enum('flashcard','question') NOT NULL,
	`contentId` int NOT NULL,
	`reason` varchar(255) NOT NULL,
	`status` enum('open','resolved','dismissed') NOT NULL DEFAULT 'open',
	`adminNote` text,
	`resolvedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `content_flags_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `referrals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`referrerId` int NOT NULL,
	`refereeId` int,
	`code` varchar(16) NOT NULL,
	`completedAt` timestamp,
	`xpAwarded` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `referrals_id` PRIMARY KEY(`id`),
	CONSTRAINT `referrals_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`sessionDate` varchar(10) NOT NULL,
	`durationMinutes` int NOT NULL DEFAULT 0,
	`activityType` enum('flashcards','quiz','practice_exam','passages','review') NOT NULL,
	`topicId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `study_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `xp_shop_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(64) NOT NULL,
	`description` text,
	`itemType` enum('profile_theme','avatar_frame','badge_frame') NOT NULL,
	`cost` int NOT NULL,
	`value` varchar(128) NOT NULL,
	`previewColor` varchar(32),
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `xp_shop_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `xp_shop_purchases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`itemId` int NOT NULL,
	`equippedAt` timestamp,
	`purchasedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `xp_shop_purchases_id` PRIMARY KEY(`id`)
);

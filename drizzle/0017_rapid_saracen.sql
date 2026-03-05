CREATE TABLE `community_question_votes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`questionId` int NOT NULL,
	`vote` enum('up','down') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `community_question_votes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `community_questions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`submittedBy` int NOT NULL,
	`topicId` int NOT NULL,
	`question` text NOT NULL,
	`optionA` text NOT NULL,
	`optionB` text NOT NULL,
	`optionC` text NOT NULL,
	`optionD` text NOT NULL,
	`correctOption` enum('A','B','C','D') NOT NULL,
	`explanation` text,
	`upvotes` int NOT NULL DEFAULT 0,
	`downvotes` int NOT NULL DEFAULT 0,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`promotedToOfficial` boolean NOT NULL DEFAULT false,
	`promotedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `community_questions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `feed_kudos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`activityId` int NOT NULL,
	`fromUserId` int NOT NULL,
	`reaction` enum('fire','strong','brain') NOT NULL DEFAULT 'fire',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `feed_kudos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monthly_wrapped` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`month` varchar(7) NOT NULL,
	`totalQuestions` int NOT NULL DEFAULT 0,
	`totalFlashcards` int NOT NULL DEFAULT 0,
	`totalXpEarned` int NOT NULL DEFAULT 0,
	`totalBattles` int NOT NULL DEFAULT 0,
	`battlesWon` int NOT NULL DEFAULT 0,
	`badgesEarned` int NOT NULL DEFAULT 0,
	`longestStreak` int NOT NULL DEFAULT 0,
	`subjectAccuracy` json,
	`topSubject` varchar(128),
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `monthly_wrapped_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `question_quality_ratings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`questionId` int NOT NULL,
	`rating` enum('up','down') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `question_quality_ratings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `spin_wheel_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`topicId` int NOT NULL,
	`attemptDate` varchar(10) NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`total` int NOT NULL DEFAULT 5,
	`xpEarned` int NOT NULL DEFAULT 0,
	`completedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `spin_wheel_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subject_mastery_crowns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`subjectId` int NOT NULL,
	`totalQuestions` int NOT NULL DEFAULT 0,
	`correctAnswers` int NOT NULL DEFAULT 0,
	`accuracy` float NOT NULL DEFAULT 0,
	`crowned` boolean NOT NULL DEFAULT false,
	`crownedAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `subject_mastery_crowns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `topic_segment_scores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`topicId` int NOT NULL,
	`weekStart` varchar(10) NOT NULL,
	`totalQuestions` int NOT NULL DEFAULT 0,
	`correctAnswers` int NOT NULL DEFAULT 0,
	`accuracy` float NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `topic_segment_scores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `battle_rooms` ADD `isAsync` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `battle_rooms` ADD `asyncDeadline` timestamp;
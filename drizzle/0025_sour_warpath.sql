CREATE TABLE `practice_exam_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`examId` varchar(32) NOT NULL,
	`status` enum('not_started','in_progress','completed') NOT NULL DEFAULT 'not_started',
	`currentSectionIndex` int NOT NULL DEFAULT 0,
	`currentQuestionIndex` int NOT NULL DEFAULT 0,
	`answers` text NOT NULL DEFAULT ('{}'),
	`flaggedQuestions` text NOT NULL DEFAULT ('[]'),
	`sectionTimeRemaining` text NOT NULL DEFAULT ('[]'),
	`isPaused` boolean NOT NULL DEFAULT false,
	`pausedAt` timestamp,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	`scoreReport` text,
	`xpAwarded` int NOT NULL DEFAULT 0,
	CONSTRAINT `practice_exam_attempts_id` PRIMARY KEY(`id`)
);

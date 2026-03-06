ALTER TABLE `study_rooms` ADD `breakMinutes` int DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `study_rooms` ADD `currentPhase` enum('idle','work','break') DEFAULT 'idle' NOT NULL;--> statement-breakpoint
ALTER TABLE `study_rooms` ADD `pomodoroEndsAt` int;--> statement-breakpoint
ALTER TABLE `study_rooms` ADD `pomodoroRound` int DEFAULT 0 NOT NULL;
ALTER TABLE `custom_deck_cards` ADD `cardType` enum('basic','cloze') DEFAULT 'basic' NOT NULL;--> statement-breakpoint
ALTER TABLE `spaced_repetition_cards` ADD `fsrsStability` float;--> statement-breakpoint
ALTER TABLE `spaced_repetition_cards` ADD `fsrsDifficulty` float;--> statement-breakpoint
ALTER TABLE `spaced_repetition_cards` ADD `fsrsState` smallint DEFAULT 0;--> statement-breakpoint
ALTER TABLE `spaced_repetition_cards` ADD `fsrsElapsedDays` int DEFAULT 0;--> statement-breakpoint
ALTER TABLE `spaced_repetition_cards` ADD `fsrsScheduledDays` int DEFAULT 0;--> statement-breakpoint
ALTER TABLE `spaced_repetition_cards` ADD `fsrsReps` int DEFAULT 0;--> statement-breakpoint
ALTER TABLE `spaced_repetition_cards` ADD `fsrsLapses` int DEFAULT 0;
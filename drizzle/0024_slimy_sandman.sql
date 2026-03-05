ALTER TABLE `flashcards` ADD `frontImageUrl` text;--> statement-breakpoint
ALTER TABLE `flashcards` ADD `backImageUrl` text;--> statement-breakpoint
ALTER TABLE `score_prediction_snapshots` ADD `sectionName` varchar(16);
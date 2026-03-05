ALTER TABLE `users` ADD `streakBrokenAt` timestamp;--> statement-breakpoint
ALTER TABLE `users` ADD `streakBeforeBreak` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `recoveryCardsReviewed` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `pushSubscription` text;
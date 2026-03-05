ALTER TABLE `study_groups` ADD `inviteToken` varchar(64);--> statement-breakpoint
ALTER TABLE `study_groups` ADD `isPublic` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `study_groups` ADD `maxMembers` int DEFAULT 10 NOT NULL;
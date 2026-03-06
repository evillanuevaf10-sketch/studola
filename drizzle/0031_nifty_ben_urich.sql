CREATE INDEX `idx_cf_status` ON `content_flags` (`status`);--> statement-breakpoint
CREATE INDEX `idx_cf_user_content` ON `content_flags` (`userId`,`contentType`,`contentId`);--> statement-breakpoint
CREATE INDEX `idx_pea_user_exam` ON `practice_exam_attempts` (`userId`,`examId`);--> statement-breakpoint
CREATE INDEX `idx_pea_user_status` ON `practice_exam_attempts` (`userId`,`status`);--> statement-breakpoint
CREATE INDEX `idx_spt_plan_date` ON `study_plan_tasks` (`planId`,`scheduledDate`);--> statement-breakpoint
CREATE INDEX `idx_spt_plan_status` ON `study_plan_tasks` (`planId`,`status`);
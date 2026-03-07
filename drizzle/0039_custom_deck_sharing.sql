-- Phase 2: Custom Deck Sharing
-- Make topicId nullable (was NOT NULL) to allow custom-deck shares
ALTER TABLE `shared_decks` MODIFY COLUMN `topicId` int NULL;
-- Add customDeckId column for custom-deck shares
ALTER TABLE `shared_decks` ADD COLUMN `customDeckId` int NULL AFTER `topicId`;
-- Add isPublic flag for community deck browser
ALTER TABLE `shared_decks` ADD COLUMN `isPublic` tinyint(1) NOT NULL DEFAULT 0 AFTER `importCount`;

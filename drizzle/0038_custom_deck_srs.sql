-- Phase 1: Add customDeckCardId to spaced_repetition_cards so custom deck cards
-- can be scheduled by the SM-2 SRS engine alongside official flashcards.

-- 1. Make flashcardId nullable (was NOT NULL)
ALTER TABLE `spaced_repetition_cards`
  MODIFY COLUMN `flashcardId` int NULL;

-- 2. Add customDeckCardId column (nullable)
ALTER TABLE `spaced_repetition_cards`
  ADD COLUMN `customDeckCardId` int NULL AFTER `flashcardId`;

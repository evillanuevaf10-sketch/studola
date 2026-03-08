CREATE TABLE `deck_quiz_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`deckId` int NOT NULL,
	`mode` enum('learn','flashcards','quiz','quiz_exam') NOT NULL,
	`totalCards` int NOT NULL,
	`masteredCards` int NOT NULL,
	`score` int,
	`durationSeconds` int NOT NULL DEFAULT 0,
	`completedAt` bigint NOT NULL,
	CONSTRAINT `deck_quiz_results_id` PRIMARY KEY(`id`)
);

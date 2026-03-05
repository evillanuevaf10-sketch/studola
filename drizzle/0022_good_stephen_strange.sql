CREATE TABLE `score_prediction_snapshots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`snapshotDate` varchar(10) NOT NULL,
	`composite` int NOT NULL,
	`bandLow` int NOT NULL,
	`bandHigh` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `score_prediction_snapshots_id` PRIMARY KEY(`id`)
);

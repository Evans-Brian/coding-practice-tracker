CREATE TABLE `common_practice_additions` (
	`queue_id` text NOT NULL,
	`position` integer NOT NULL,
	`question_id` text NOT NULL,
	PRIMARY KEY(`queue_id`, `position`),
	FOREIGN KEY (`queue_id`) REFERENCES `common_practice_queue`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "common_practice_additions_position_check" CHECK("common_practice_additions"."position" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `common_practice_additions_queue_question_idx` ON `common_practice_additions` (`queue_id`,`question_id`);
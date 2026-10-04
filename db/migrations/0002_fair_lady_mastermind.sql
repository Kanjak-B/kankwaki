CREATE TABLE `absences` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `assignments` ADD `done_at` text;--> statement-breakpoint
ALTER TABLE `assignments` ADD `offered` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `members` ADD `emoji` text;--> statement-breakpoint
ALTER TABLE `members` ADD `calendar_token` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `weight` integer DEFAULT 1 NOT NULL;
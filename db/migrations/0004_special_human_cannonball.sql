CREATE TABLE `skills` (
	`member_id` text NOT NULL,
	`task_id` text NOT NULL,
	PRIMARY KEY(`member_id`, `task_id`),
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action
);

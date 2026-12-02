CREATE TABLE `daymark_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`date_key` text NOT NULL,
	`payload` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL
);

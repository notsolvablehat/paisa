ALTER TABLE "goal" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "goal" ADD COLUMN "delete_reason" text;--> statement-breakpoint
ALTER TABLE "goal" ADD CONSTRAINT "goal_delete_reason_len" CHECK (char_length("goal"."delete_reason") <= 200);
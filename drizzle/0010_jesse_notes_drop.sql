ALTER TABLE "users" ALTER COLUMN "membership_tier" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."membership_tier";--> statement-breakpoint
CREATE TYPE "public"."membership_tier" AS ENUM('supporter', 'mission_partner', 'seven_hundred_club', 'mission_sponsor');--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "membership_tier" SET DATA TYPE "public"."membership_tier" USING "membership_tier"::"public"."membership_tier";--> statement-breakpoint
ALTER TABLE "cards" ALTER COLUMN "type_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cards" DROP COLUMN "design";--> statement-breakpoint
ALTER TABLE "events" DROP COLUMN "charity_percent";--> statement-breakpoint
DROP TYPE "public"."card_design";
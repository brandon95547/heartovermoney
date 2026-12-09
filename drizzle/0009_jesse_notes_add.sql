CREATE TYPE "public"."ticket_kind" AS ENUM('general', 'vip_early');--> statement-breakpoint
CREATE TABLE "card_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"corner" text NOT NULL,
	"face" text NOT NULL,
	"image" text,
	"is_joker" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "card_types_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "giveaways" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"partner" text NOT NULL,
	"cap" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "giveaways_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "ticket_kind" NOT NULL,
	"code" text NOT NULL,
	"order_id" uuid,
	"giveaway_id" uuid,
	"checked_in_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"user_id" uuid
);
--> statement-breakpoint
ALTER TABLE "artists" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "type_id" uuid;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "art_charity_percent" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "auction_charity_percent" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "ticket_steps" jsonb DEFAULT '[{"daysOut":90,"cents":2000},{"daysOut":60,"cents":3000},{"daysOut":30,"cents":6000}]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "vip_entry_cents" integer DEFAULT 10000 NOT NULL;--> statement-breakpoint
ALTER TABLE "lots" ADD COLUMN "listed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lots" ADD COLUMN "seller_id" uuid;--> statement-breakpoint
ALTER TABLE "menu_items" ADD COLUMN "vendor_id" uuid;--> statement-breakpoint
ALTER TABLE "giveaways" ADD CONSTRAINT "giveaways_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_giveaway_id_giveaways_id_fk" FOREIGN KEY ("giveaway_id") REFERENCES "public"."giveaways"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "giveaways_event" ON "giveaways" USING btree ("event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tickets_event_user" ON "tickets" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "tickets_giveaway" ON "tickets" USING btree ("giveaway_id");--> statement-breakpoint
CREATE INDEX "vendors_event" ON "vendors" USING btree ("event_id");--> statement-breakpoint
ALTER TABLE "artists" ADD CONSTRAINT "artists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_type_id_card_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."card_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lots" ADD CONSTRAINT "lots_seller_id_users_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artists" ADD CONSTRAINT "artists_user_id_unique" UNIQUE("user_id");--> statement-breakpoint
-- Carry the data over: one charity share becomes the art and auction shares; the three card
-- designs become card types; City Builder members become Mission Sponsors (the tier's new name).
UPDATE "events" SET "art_charity_percent" = "charity_percent", "auction_charity_percent" = "charity_percent";--> statement-breakpoint
INSERT INTO "card_types" ("slug", "name", "corner", "face", "is_joker") VALUES
	('joker', 'Joker', 'JOKER', '🎩', true),
	('queen', 'Queen', 'Q ♦', '♛', false),
	('rabbit', 'Rabbit', 'W', '🐇', false);--> statement-breakpoint
UPDATE "cards" SET "type_id" = (SELECT "id" FROM "card_types" WHERE "card_types"."slug" = "cards"."design"::text);--> statement-breakpoint
UPDATE "users" SET "membership_tier" = 'mission_sponsor' WHERE "membership_tier" = 'city_builder';

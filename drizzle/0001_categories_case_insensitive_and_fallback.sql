ALTER TABLE "categories" DROP CONSTRAINT "categories_user_id_name_unique";--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "is_fallback" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Data migration (added by hand): existing users already have an "Otros" category created at
-- sign-up; mark it as their fallback so every user ends up with exactly one.
UPDATE "categories" SET "is_fallback" = true WHERE lower("name") = 'otros';--> statement-breakpoint
CREATE UNIQUE INDEX "categories_user_id_lower_name_unique" ON "categories" USING btree ("user_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "categories_one_fallback_per_user" ON "categories" USING btree ("user_id") WHERE "categories"."is_fallback";
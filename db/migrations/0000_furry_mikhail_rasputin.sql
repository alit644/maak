CREATE TYPE "public"."actor_role" AS ENUM('patient', 'caregiver');--> statement-breakpoint
CREATE TYPE "public"."alert_level" AS ENUM('normal', 'warning', 'critical_low', 'critical_high');--> statement-breakpoint
CREATE TYPE "public"."ckd_stage" AS ENUM('none', 'stage_3a', 'stage_3b', 'stage_4');--> statement-breakpoint
CREATE TYPE "public"."diabetes_treatment" AS ENUM('insulin', 'oral', 'both', 'diet_only');--> statement-breakpoint
CREATE TYPE "public"."food_category" AS ENUM('breakfast', 'lunch', 'dinner', 'snack', 'drink', 'side');--> statement-breakpoint
CREATE TYPE "public"."glucose_context" AS ENUM('fasting', 'pre_meal', 'post_meal_2h', 'bedtime', 'random');--> statement-breakpoint
CREATE TYPE "public"."limit_source" AS ENUM('reference_default', 'doctor_custom');--> statement-breakpoint
CREATE TYPE "public"."meal_type" AS ENUM('breakfast', 'lunch', 'dinner', 'snack');--> statement-breakpoint
CREATE TYPE "public"."reading_type" AS ENUM('glucose', 'blood_pressure');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('caregiver', 'admin');--> statement-breakpoint
CREATE TYPE "public"."verdict_level" AS ENUM('green', 'yellow', 'red');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_portions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"food_id" uuid NOT NULL,
	"label_ar" text NOT NULL,
	"grams" integer NOT NULL,
	"carbs_g" numeric(7, 2) NOT NULL,
	"sodium_mg" numeric(8, 2) NOT NULL,
	"potassium_mg" numeric(8, 2) NOT NULL,
	"phosphorus_mg" numeric(8, 2) NOT NULL,
	"protein_g" numeric(7, 2) NOT NULL,
	"calories" numeric(7, 2) NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	CONSTRAINT "food_portions_non_negative_chk" CHECK ("food_portions"."grams" > 0 AND "food_portions"."carbs_g" >= 0 AND "food_portions"."sodium_mg" >= 0 AND "food_portions"."potassium_mg" >= 0 AND "food_portions"."phosphorus_mg" >= 0 AND "food_portions"."protein_g" >= 0 AND "food_portions"."calories" >= 0)
);
--> statement-breakpoint
CREATE TABLE "foods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_ar" text NOT NULL,
	"name_normalized" text NOT NULL,
	"aliases_ar" text DEFAULT '' NOT NULL,
	"category" "food_category" NOT NULL,
	"cuisine" text DEFAULT 'levantine' NOT NULL,
	"data_source" text NOT NULL,
	"verified_by_dietitian" boolean DEFAULT false NOT NULL,
	"swap_tip_ar" text,
	"is_custom" boolean DEFAULT false NOT NULL,
	"owner_patient_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "foods_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "health_readings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"reading_type" "reading_type" NOT NULL,
	"glucose_mg_dl" integer,
	"glucose_context" "glucose_context",
	"systolic_mmhg" integer,
	"diastolic_mmhg" integer,
	"pulse_bpm" integer,
	"related_meal_log_id" uuid,
	"alert_level" "alert_level" DEFAULT 'normal' NOT NULL,
	"notes" text,
	"measured_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "health_readings_payload_chk" CHECK (("health_readings"."reading_type" = 'glucose' AND "health_readings"."glucose_mg_dl" BETWEEN 20 AND 900) OR ("health_readings"."reading_type" = 'blood_pressure' AND "health_readings"."systolic_mmhg" BETWEEN 50 AND 260 AND "health_readings"."diastolic_mmhg" BETWEEN 30 AND 160))
);
--> statement-breakpoint
CREATE TABLE "meal_log_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"meal_log_id" uuid NOT NULL,
	"food_id" uuid NOT NULL,
	"portion_id" uuid NOT NULL,
	"quantity" numeric(5, 2) DEFAULT '1.00' NOT NULL,
	"carbs_g" numeric(7, 2) NOT NULL,
	"sodium_mg" numeric(8, 2) NOT NULL,
	"potassium_mg" numeric(8, 2) NOT NULL,
	"phosphorus_mg" numeric(8, 2) NOT NULL,
	"protein_g" numeric(7, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meal_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"meal_type" "meal_type" NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL,
	"total_carbs_g" numeric(7, 2) NOT NULL,
	"total_sodium_mg" numeric(8, 2) NOT NULL,
	"total_potassium_mg" numeric(8, 2) NOT NULL,
	"total_phosphorus_mg" numeric(8, 2) NOT NULL,
	"total_protein_g" numeric(7, 2) NOT NULL,
	"overall_verdict" "verdict_level" NOT NULL,
	"logged_by_role" "actor_role" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_device_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"device_label" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_device_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "patient_limits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"daily_carbs_g" integer DEFAULT 150 NOT NULL,
	"meal_carbs_g" integer DEFAULT 45 NOT NULL,
	"daily_sodium_mg" integer DEFAULT 1500 NOT NULL,
	"daily_potassium_mg" integer DEFAULT 2000 NOT NULL,
	"daily_phosphorus_mg" integer DEFAULT 800 NOT NULL,
	"daily_protein_g" integer DEFAULT 55 NOT NULL,
	"glucose_low_mg_dl" integer DEFAULT 70 NOT NULL,
	"glucose_high_mg_dl" integer DEFAULT 250 NOT NULL,
	"source" "limit_source" DEFAULT 'reference_default' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_limits_patient_id_unique" UNIQUE("patient_id"),
	CONSTRAINT "patient_limits_positive_chk" CHECK ("patient_limits"."daily_carbs_g" > 0 AND "patient_limits"."meal_carbs_g" > 0 AND "patient_limits"."daily_sodium_mg" > 0 AND "patient_limits"."daily_potassium_mg" > 0 AND "patient_limits"."daily_phosphorus_mg" > 0 AND "patient_limits"."daily_protein_g" > 0 AND "patient_limits"."glucose_low_mg_dl" > 0 AND "patient_limits"."glucose_high_mg_dl" > "patient_limits"."glucose_low_mg_dl")
);
--> statement-breakpoint
CREATE TABLE "patient_pairing_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"device_label" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_pairing_tokens_code_hash_unique" UNIQUE("code_hash")
);
--> statement-breakpoint
CREATE TABLE "patients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"caregiver_id" text NOT NULL,
	"display_name" text NOT NULL,
	"has_diabetes" boolean DEFAULT true NOT NULL,
	"diabetes_treatment" "diabetes_treatment" DEFAULT 'insulin' NOT NULL,
	"has_hypertension" boolean DEFAULT true NOT NULL,
	"has_ckd" boolean DEFAULT true NOT NULL,
	"ckd_stage" "ckd_stage" DEFAULT 'stage_4' NOT NULL,
	"ckd_function_percent" integer,
	"is_dialysis" boolean DEFAULT false NOT NULL,
	"disclaimer_accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patients_v1_no_dialysis_chk" CHECK ("patients"."is_dialysis" = false),
	CONSTRAINT "patients_ckd_percent_range_chk" CHECK ("patients"."ckd_function_percent" IS NULL OR ("patients"."ckd_function_percent" >= 1 AND "patients"."ckd_function_percent" <= 100))
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'caregiver' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_portions" ADD CONSTRAINT "food_portions_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foods" ADD CONSTRAINT "foods_owner_patient_id_patients_id_fk" FOREIGN KEY ("owner_patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_readings" ADD CONSTRAINT "health_readings_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "health_readings" ADD CONSTRAINT "health_readings_related_meal_log_id_meal_logs_id_fk" FOREIGN KEY ("related_meal_log_id") REFERENCES "public"."meal_logs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_log_items" ADD CONSTRAINT "meal_log_items_meal_log_id_meal_logs_id_fk" FOREIGN KEY ("meal_log_id") REFERENCES "public"."meal_logs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_log_items" ADD CONSTRAINT "meal_log_items_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_log_items" ADD CONSTRAINT "meal_log_items_portion_id_food_portions_id_fk" FOREIGN KEY ("portion_id") REFERENCES "public"."food_portions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_logs" ADD CONSTRAINT "meal_logs_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_device_sessions" ADD CONSTRAINT "patient_device_sessions_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_limits" ADD CONSTRAINT "patient_limits_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_pairing_tokens" ADD CONSTRAINT "patient_pairing_tokens_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patients" ADD CONSTRAINT "patients_caregiver_id_users_id_fk" FOREIGN KEY ("caregiver_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user_id_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "food_portions_food_id_idx" ON "food_portions" USING btree ("food_id");--> statement-breakpoint
CREATE INDEX "foods_name_normalized_idx" ON "foods" USING btree ("name_normalized");--> statement-breakpoint
CREATE INDEX "foods_category_idx" ON "foods" USING btree ("category");--> statement-breakpoint
CREATE INDEX "health_readings_patient_measured_at_idx" ON "health_readings" USING btree ("patient_id","measured_at");--> statement-breakpoint
CREATE INDEX "meal_log_items_meal_log_id_idx" ON "meal_log_items" USING btree ("meal_log_id");--> statement-breakpoint
CREATE INDEX "meal_logs_patient_logged_at_idx" ON "meal_logs" USING btree ("patient_id","logged_at");--> statement-breakpoint
CREATE INDEX "patient_device_sessions_patient_idx" ON "patient_device_sessions" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "patient_pairing_tokens_patient_idx" ON "patient_pairing_tokens" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "patients_caregiver_id_idx" ON "patients" USING btree ("caregiver_id");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
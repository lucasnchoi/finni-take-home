CREATE TYPE "public"."patient_status" AS ENUM('inquiry', 'onboarding', 'active', 'churned');--> statement-breakpoint
CREATE TABLE "patient_status_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"from_status" "patient_status",
	"to_status" "patient_status" NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"first_name" text NOT NULL,
	"middle_name" text,
	"last_name" text NOT NULL,
	"date_of_birth" date NOT NULL,
	"status" "patient_status" DEFAULT 'inquiry' NOT NULL,
	"address_line1" text NOT NULL,
	"address_line2" text,
	"city" text NOT NULL,
	"state" char(2) NOT NULL,
	"zip_code" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "patients_first_name_check" CHECK (length(trim("patients"."first_name")) > 0),
	CONSTRAINT "patients_last_name_check" CHECK (length(trim("patients"."last_name")) > 0),
	CONSTRAINT "patients_date_of_birth_check" CHECK ("patients"."date_of_birth" <= current_date),
	CONSTRAINT "patients_zip_code_check" CHECK ("patients"."zip_code" ~ '^\d{5}(-\d{4})?$')
);
--> statement-breakpoint
ALTER TABLE "patient_status_events" ADD CONSTRAINT "patient_status_events_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "patient_status_events_patient_idx" ON "patient_status_events" USING btree ("patient_id","changed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "patients_name_idx" ON "patients" USING btree ("last_name","first_name") WHERE "patients"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "patients_status_idx" ON "patients" USING btree ("status") WHERE "patients"."deleted_at" is null;
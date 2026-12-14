-- Only codes actually sent by text count against the daily allowance.
ALTER TABLE "otp_challenges" ADD COLUMN "texted" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "otp_challenges_texted_created_at_idx" ON "otp_challenges" ("created_at") WHERE "texted";

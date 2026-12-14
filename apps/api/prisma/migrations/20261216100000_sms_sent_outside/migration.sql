-- Texts sent on a day that Evenly didn't record; they count against that day's allowance.
ALTER TABLE "sms_allowance_days" ADD COLUMN "sent_outside" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "sms_allowance_days" ADD CONSTRAINT "sms_allowance_days_sent_outside_check" CHECK ("sent_outside" >= 0 AND "sent_outside" <= 1000);

-- 2 Firebase test texts were sent on 14 Dec 2026 (India time) before the counter existed.
-- Only affects that day; harmless if this runs later.
INSERT INTO "sms_allowance_days" ("day", "extra", "sent_outside", "updated_at")
VALUES ('2026-12-14', 0, 2, CURRENT_TIMESTAMP)
ON CONFLICT ("day") DO UPDATE SET "sent_outside" = GREATEST("sms_allowance_days"."sent_outside", 2);

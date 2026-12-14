-- Extra sign-in texts allowed by the admin for one day, on top of the standing daily limit.
CREATE TABLE "sms_allowance_days" (
    "day" DATE NOT NULL,
    "extra" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sms_allowance_days_pkey" PRIMARY KEY ("day"),
    CONSTRAINT "sms_allowance_days_extra_check" CHECK ("extra" >= 0 AND "extra" <= 1000)
);


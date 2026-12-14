-- Drop-off funnel: when an invitation link was first opened.
ALTER TABLE "invitations" ADD COLUMN "first_opened_at" TIMESTAMPTZ(3);

-- Acquisition log kept by the admin (friend groups approached outside the app).
CREATE TABLE "outreach_entries" (
    "id" UUID NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "contact_name" VARCHAR(80),
    "channel" VARCHAR(30) NOT NULL,
    "approached_on" DATE NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'APPROACHED',
    "group_id" UUID,
    "notes" VARCHAR(2000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "outreach_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "outreach_entries_status_check" CHECK ("status" IN ('APPROACHED', 'INTERESTED', 'DECLINED', 'SIGNED_UP'))
);
ALTER TABLE "outreach_entries" ADD CONSTRAINT "outreach_entries_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "feedback_notes" (
    "id" UUID NOT NULL,
    "outreach_id" UUID NOT NULL,
    "person" VARCHAR(80) NOT NULL,
    "heard_on" DATE NOT NULL,
    "notes" VARCHAR(4000) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "feedback_notes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "feedback_notes_outreach_id_idx" ON "feedback_notes"("outreach_id");
ALTER TABLE "feedback_notes" ADD CONSTRAINT "feedback_notes_outreach_id_fkey" FOREIGN KEY ("outreach_id") REFERENCES "outreach_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

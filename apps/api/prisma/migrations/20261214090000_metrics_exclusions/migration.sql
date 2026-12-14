-- Own, test and dummy accounts/groups are marked by the admin and left out of the scoreboard.
ALTER TABLE "users" ADD COLUMN "metrics_excluded" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "groups" ADD COLUMN "metrics_excluded" BOOLEAN NOT NULL DEFAULT false;

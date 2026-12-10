-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "idempotency_key" VARCHAR(80);

-- CreateIndex
CREATE UNIQUE INDEX "expenses_created_by_idempotency_key_key" ON "expenses"("created_by", "idempotency_key");


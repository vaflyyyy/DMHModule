-- AlterTable
ALTER TABLE "prescription_executions" ADD COLUMN     "executorRole" TEXT;

-- AlterTable
ALTER TABLE "prescriptions" ADD COLUMN     "executedAt" TIMESTAMP(3),
ADD COLUMN     "executedById" TEXT,
ADD COLUMN     "executedByRole" TEXT;

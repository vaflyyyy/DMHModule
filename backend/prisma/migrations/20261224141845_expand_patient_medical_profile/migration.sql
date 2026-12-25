-- AlterTable
ALTER TABLE "patients" ADD COLUMN     "address" TEXT,
ADD COLUMN     "emergencyContactName" TEXT,
ADD COLUMN     "emergencyContactPhone" TEXT,
ADD COLUMN     "heightCm" INTEGER,
ADD COLUMN     "insuranceNo" TEXT,
ADD COLUMN     "insuranceOrg" TEXT,
ADD COLUMN     "nationalId" TEXT,
ADD COLUMN     "occupation" TEXT,
ADD COLUMN     "weightKg" DECIMAL(5,1);

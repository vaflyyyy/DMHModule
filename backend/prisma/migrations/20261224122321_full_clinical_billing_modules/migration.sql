-- CreateEnum
CREATE TYPE "PrescriptionType" AS ENUM ('MEDICATION', 'INFUSION', 'PROCEDURE');

-- CreateEnum
CREATE TYPE "PrescriptionStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ExecutionStatus" AS ENUM ('DONE', 'SKIPPED', 'MISSED');

-- CreateEnum
CREATE TYPE "CatalogCategory" AS ENUM ('BED_DAY', 'SERVICE', 'PROCEDURE', 'MEDICATION', 'CONSUMABLE');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShiftType" AS ENUM ('DAY', 'EVENING', 'NIGHT');

-- AlterTable
ALTER TABLE "admissions" ADD COLUMN     "attendingNurseId" TEXT,
ADD COLUMN     "bedDailyRate" DECIMAL(12,2) NOT NULL DEFAULT 3500,
ADD COLUMN     "recommendations" TEXT,
ADD COLUMN     "referralDoctor" TEXT,
ADD COLUMN     "referralNumber" TEXT,
ADD COLUMN     "referralOrg" TEXT,
ADD COLUMN     "treatmentPlan" TEXT;

-- CreateTable
CREATE TABLE "bed_transfers" (
    "id" TEXT NOT NULL,
    "admissionId" TEXT NOT NULL,
    "fromBedId" TEXT NOT NULL,
    "toBedId" TEXT NOT NULL,
    "reason" TEXT,
    "transferredById" TEXT,
    "transferredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bed_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescriptions" (
    "id" TEXT NOT NULL,
    "admissionId" TEXT NOT NULL,
    "prescribedById" TEXT,
    "type" "PrescriptionType" NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT,
    "route" TEXT,
    "frequencyPerDay" INTEGER NOT NULL DEFAULT 1,
    "scheduledTimes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "instructions" TEXT,
    "status" "PrescriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescription_executions" (
    "id" TEXT NOT NULL,
    "prescriptionId" TEXT NOT NULL,
    "executorId" TEXT,
    "scheduledAt" TIMESTAMP(3),
    "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ExecutionStatus" NOT NULL DEFAULT 'DONE',
    "notes" TEXT,

    CONSTRAINT "prescription_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observations" (
    "id" TEXT NOT NULL,
    "admissionId" TEXT NOT NULL,
    "recordedById" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "temperature" DECIMAL(4,1),
    "systolicBp" INTEGER,
    "diastolicBp" INTEGER,
    "heartRate" INTEGER,
    "spo2" INTEGER,
    "diuresisMl" INTEGER,
    "notes" TEXT,
    "hasAlert" BOOLEAN NOT NULL DEFAULT false,
    "alertReasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discharge_templates" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "diagnosisCode" TEXT,
    "summaryTemplate" TEXT NOT NULL,
    "recommendationsTemplate" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discharge_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_catalog_items" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "CatalogCategory" NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'шт',
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_catalog_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_write_offs" (
    "id" TEXT NOT NULL,
    "admissionId" TEXT NOT NULL,
    "catalogItemId" TEXT,
    "itemName" TEXT NOT NULL,
    "category" "CatalogCategory" NOT NULL DEFAULT 'CONSUMABLE',
    "quantity" DECIMAL(10,2) NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'шт',
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "totalPrice" DECIMAL(12,2) NOT NULL,
    "writtenOffById" TEXT,
    "writtenOffAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "material_write_offs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "admissionId" TEXT NOT NULL,
    "bedDaysCount" INTEGER NOT NULL DEFAULT 1,
    "bedDayAmount" DECIMAL(12,2) NOT NULL,
    "servicesAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "proceduresAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "materialsAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'ISSUED',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nurse_shift_handovers" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "shiftDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "shiftType" "ShiftType" NOT NULL,
    "outgoingNurseId" TEXT,
    "incomingNurseId" TEXT,
    "pendingPrescriptionsCount" INTEGER NOT NULL DEFAULT 0,
    "patientNotes" TEXT,
    "handoverSummary" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nurse_shift_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bed_transfers_admissionId_idx" ON "bed_transfers"("admissionId");

-- CreateIndex
CREATE INDEX "prescriptions_admissionId_idx" ON "prescriptions"("admissionId");

-- CreateIndex
CREATE INDEX "prescriptions_status_idx" ON "prescriptions"("status");

-- CreateIndex
CREATE INDEX "prescription_executions_prescriptionId_idx" ON "prescription_executions"("prescriptionId");

-- CreateIndex
CREATE INDEX "prescription_executions_executedAt_idx" ON "prescription_executions"("executedAt");

-- CreateIndex
CREATE INDEX "observations_admissionId_idx" ON "observations"("admissionId");

-- CreateIndex
CREATE INDEX "observations_recordedAt_idx" ON "observations"("recordedAt");

-- CreateIndex
CREATE INDEX "observations_hasAlert_idx" ON "observations"("hasAlert");

-- CreateIndex
CREATE UNIQUE INDEX "discharge_templates_code_key" ON "discharge_templates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "service_catalog_items_code_key" ON "service_catalog_items"("code");

-- CreateIndex
CREATE INDEX "service_catalog_items_category_idx" ON "service_catalog_items"("category");

-- CreateIndex
CREATE INDEX "material_write_offs_admissionId_idx" ON "material_write_offs"("admissionId");

-- CreateIndex
CREATE INDEX "material_write_offs_writtenOffAt_idx" ON "material_write_offs"("writtenOffAt");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_invoiceNumber_key" ON "invoices"("invoiceNumber");

-- CreateIndex
CREATE INDEX "invoices_admissionId_idx" ON "invoices"("admissionId");

-- CreateIndex
CREATE INDEX "invoices_status_idx" ON "invoices"("status");

-- CreateIndex
CREATE INDEX "nurse_shift_handovers_departmentId_idx" ON "nurse_shift_handovers"("departmentId");

-- CreateIndex
CREATE INDEX "nurse_shift_handovers_shiftDate_idx" ON "nurse_shift_handovers"("shiftDate");

-- AddForeignKey
ALTER TABLE "admissions" ADD CONSTRAINT "admissions_attendingNurseId_fkey" FOREIGN KEY ("attendingNurseId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_transfers" ADD CONSTRAINT "bed_transfers_admissionId_fkey" FOREIGN KEY ("admissionId") REFERENCES "admissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_transfers" ADD CONSTRAINT "bed_transfers_fromBedId_fkey" FOREIGN KEY ("fromBedId") REFERENCES "beds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_transfers" ADD CONSTRAINT "bed_transfers_toBedId_fkey" FOREIGN KEY ("toBedId") REFERENCES "beds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bed_transfers" ADD CONSTRAINT "bed_transfers_transferredById_fkey" FOREIGN KEY ("transferredById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_admissionId_fkey" FOREIGN KEY ("admissionId") REFERENCES "admissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_prescribedById_fkey" FOREIGN KEY ("prescribedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription_executions" ADD CONSTRAINT "prescription_executions_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "prescriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription_executions" ADD CONSTRAINT "prescription_executions_executorId_fkey" FOREIGN KEY ("executorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_admissionId_fkey" FOREIGN KEY ("admissionId") REFERENCES "admissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_write_offs" ADD CONSTRAINT "material_write_offs_admissionId_fkey" FOREIGN KEY ("admissionId") REFERENCES "admissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_write_offs" ADD CONSTRAINT "material_write_offs_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "service_catalog_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_write_offs" ADD CONSTRAINT "material_write_offs_writtenOffById_fkey" FOREIGN KEY ("writtenOffById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_admissionId_fkey" FOREIGN KEY ("admissionId") REFERENCES "admissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nurse_shift_handovers" ADD CONSTRAINT "nurse_shift_handovers_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nurse_shift_handovers" ADD CONSTRAINT "nurse_shift_handovers_outgoingNurseId_fkey" FOREIGN KEY ("outgoingNurseId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nurse_shift_handovers" ADD CONSTRAINT "nurse_shift_handovers_incomingNurseId_fkey" FOREIGN KEY ("incomingNurseId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "vital_alert_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "tempHigh" DECIMAL(4,1) NOT NULL DEFAULT 38.0,
    "tempLow" DECIMAL(4,1) NOT NULL DEFAULT 35.4,
    "sbpHigh" INTEGER NOT NULL DEFAULT 160,
    "sbpLow" INTEGER NOT NULL DEFAULT 89,
    "dbpHigh" INTEGER NOT NULL DEFAULT 100,
    "hrHigh" INTEGER NOT NULL DEFAULT 115,
    "hrLow" INTEGER NOT NULL DEFAULT 49,
    "spo2Low" INTEGER NOT NULL DEFAULT 93,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vital_alert_settings_pkey" PRIMARY KEY ("id")
);

-- Защита на уровне БД от повторной активной госпитализации одного пациента
CREATE UNIQUE INDEX IF NOT EXISTS "admissions_one_active_per_patient_idx"
ON "admissions" ("patientId")
WHERE "status" = 'ACTIVE';

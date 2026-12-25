-- Защита на уровне БД от повторного выставления активного счёта на одну госпитализацию
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_one_active_per_admission_idx"
ON "invoices" ("admissionId")
WHERE "status" <> 'CANCELLED';

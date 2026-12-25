export type BedStatus =
  | 'AVAILABLE'
  | 'OCCUPIED'
  | 'RESERVED'
  | 'CLEANING'
  | 'MAINTENANCE';

export type PatientStatus = 'ACTIVE' | 'IN_TREATMENT' | 'DISCHARGED' | 'ARCHIVED';
export type AdmissionStatus = 'PLANNED' | 'ACTIVE' | 'DISCHARGED' | 'CANCELLED';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type PrescriptionType = 'MEDICATION' | 'INFUSION' | 'PROCEDURE';
export type PrescriptionStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type ExecutionStatus = 'DONE' | 'SKIPPED' | 'MISSED';
export type CatalogCategory =
  | 'BED_DAY'
  | 'SERVICE'
  | 'PROCEDURE'
  | 'MEDICATION'
  | 'CONSUMABLE';
export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED';
export type ShiftType = 'DAY' | 'EVENING' | 'NIGHT';

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  dependencies: {
    database: {
      status: 'connected' | 'disconnected' | 'not_configured';
      latencyMs?: number;
      error?: string;
    };
    dchIntegration: {
      provider: 'DCH_MIS';
      status: 'not_configured' | 'disabled' | 'connected' | 'error';
      documentationStatus: 'pending';
      message: string;
      baseUrlConfigured: boolean;
      apiKeyConfigured: boolean;
      checkedAt: string;
    };
  };
}

export interface DchContractDescriptor {
  domain: 'EMR' | 'SCHEDULE' | 'WAREHOUSE' | 'BILLING' | 'AUDIT';
  title: string;
  status: 'WAITING_FOR_DCH_API';
  operations: string[];
  requiredFromCustomer: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  position?: string | null;
  role: {
    id: string;
    code: string;
    name: string;
    permissions: string[];
  };
}

export interface RoleItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  permissions: string[];
  isSystem: boolean;
  _count?: { users: number };
}

export interface UserItem {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  position?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  role: {
    id: string;
    code: string;
    name: string;
  };
}

export interface StaffMember {
  id: string;
  fullName: string;
  position?: string | null;
  role: {
    code: 'DOCTOR' | 'NURSE';
    name: string;
  };
}

export interface VitalThresholdsResponse {
  configured: boolean;
  disclaimer: string;
  thresholds: {
    tempHigh: number;
    tempLow: number;
    sbpHigh: number;
    sbpLow: number;
    dbpHigh: number;
    hrHigh: number;
    hrLow: number;
    spo2Low: number;
  };
  updatedAt?: string | null;
}

export interface DepartmentItem {
  id: string;
  code: string;
  name: string;
  floor?: number | null;
  description?: string | null;
  isActive: boolean;
}

export interface WardItem {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  capacity: number;
  department?: { id: string; code: string; name: string };
  beds?: BedItem[];
}

export interface BedItem {
  id: string;
  code: string;
  wardId: string;
  bedType: 'STANDARD' | 'INFUSION' | 'OBSERVATION' | 'INTENSIVE';
  status: BedStatus;
  notes?: string | null;
  ward?: {
    id: string;
    code: string;
    name: string;
    department?: { id: string; code: string; name: string };
  };
  admissions?: Array<{
    id: string;
    admissionNumber: string;
    patient: {
      id: string;
      medicalCardNo: string;
      lastName: string;
      firstName: string;
      middleName?: string | null;
    };
  }>;
}

export interface PatientItem {
  id: string;
  medicalCardNo: string;
  externalMisId?: string | null;
  nationalId?: string | null;
  lastName: string;
  firstName: string;
  middleName?: string | null;
  birthDate: string;
  gender: Gender;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  occupation?: string | null;
  insuranceOrg?: string | null;
  insuranceNo?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  heightCm?: number | null;
  weightKg?: string | number | null;
  bloodGroup?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  status: PatientStatus;
  createdAt: string;
  admissions?: AdmissionItem[];
}

export interface AdmissionItem {
  id: string;
  admissionNumber: string;
  patientId: string;
  departmentId: string;
  wardId: string;
  bedId: string;
  referralNumber?: string | null;
  referralDoctor?: string | null;
  referralOrg?: string | null;
  diagnosisCode?: string | null;
  diagnosisText?: string | null;
  treatmentPlan?: string | null;
  recommendations?: string | null;
  bedDailyRate?: string | number;
  status: AdmissionStatus;
  admittedAt: string;
  plannedDischargeAt?: string | null;
  dischargedAt?: string | null;
  dischargeSummary?: string | null;
  notes?: string | null;
  patient?: {
    id: string;
    medicalCardNo: string;
    lastName: string;
    firstName: string;
    middleName?: string | null;
    allergies?: string | null;
  };
  department?: { id: string; code?: string; name: string };
  ward?: { id: string; code: string; name: string };
  bed?: { id: string; code: string; status: BedStatus };
  attendingDoctor?: { id: string; fullName: string } | null;
  attendingNurse?: { id: string; fullName: string } | null;
}

export interface PrescriptionExecutionItem {
  id: string;
  prescriptionId: string;
  executedAt: string;
  executorRole?: string | null;
  status: ExecutionStatus;
  notes?: string | null;
  executor?: { id: string; fullName: string } | null;
}

export interface PrescriptionItem {
  id: string;
  admissionId: string;
  type: PrescriptionType;
  name: string;
  dosage?: string | null;
  route?: string | null;
  frequencyPerDay: number;
  scheduledTimes: string[];
  instructions?: string | null;
  status: PrescriptionStatus;
  executedAt?: string | null;
  executedById?: string | null;
  executedByRole?: string | null;
  createdAt: string;
  prescribedBy?: { id: string; fullName: string } | null;
  admission?: {
    id: string;
    admissionNumber: string;
    status: AdmissionStatus;
    bed?: { code: string };
    patient?: {
      id: string;
      medicalCardNo: string;
      lastName: string;
      firstName: string;
      middleName?: string | null;
    };
  };
  executions?: PrescriptionExecutionItem[];
}

export interface MissedPrescriptionAlert {
  prescriptionId: string;
  admissionId: string;
  admissionNumber: string;
  patientName: string;
  bedCode: string;
  prescriptionName: string;
  type: PrescriptionType;
  scheduledTime: string;
  overdueMinutes: number;
}

export interface ObservationItem {
  id: string;
  admissionId: string;
  recordedAt: string;
  temperature?: string | number | null;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  heartRate?: number | null;
  spo2?: number | null;
  diuresisMl?: number | null;
  notes?: string | null;
  hasAlert: boolean;
  alertReasons: string[];
  recordedBy?: { id: string; fullName: string } | null;
  admission?: {
    id: string;
    admissionNumber: string;
    bed?: { code: string };
    patient?: {
      id: string;
      lastName: string;
      firstName: string;
      middleName?: string | null;
    };
  };
}

export interface DischargeTemplateItem {
  id: string;
  code: string;
  title: string;
  diagnosisCode?: string | null;
  summaryTemplate: string;
  recommendationsTemplate: string;
}

export interface ServiceCatalogItem {
  id: string;
  code: string;
  name: string;
  category: CatalogCategory;
  unit: string;
  unitPrice: string | number;
}

export interface MaterialWriteOffItem {
  id: string;
  admissionId: string;
  itemName: string;
  category: CatalogCategory;
  quantity: string | number;
  unit: string;
  unitPrice: string | number;
  totalPrice: string | number;
  writtenOffAt: string;
  notes?: string | null;
  writtenOffBy?: { id: string; fullName: string } | null;
  admission?: {
    id: string;
    admissionNumber: string;
    patient?: { lastName: string; firstName: string; middleName?: string | null };
  };
}

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  admissionId: string;
  bedDaysCount: number;
  bedDayAmount: string | number;
  servicesAmount: string | number;
  proceduresAmount: string | number;
  materialsAmount: string | number;
  totalAmount: string | number;
  status: InvoiceStatus;
  issuedAt: string;
  paidAt?: string | null;
  admission?: {
    id: string;
    admissionNumber: string;
    patient?: {
      id: string;
      medicalCardNo: string;
      lastName: string;
      firstName: string;
      middleName?: string | null;
    };
  };
}

export interface NurseShiftSnapshot {
  pendingPrescriptionsCount: number;
  pendingPrescriptions: Array<{
    id: string;
    name: string;
    type: PrescriptionType;
    dosage?: string | null;
    bedCode: string;
    patientName: string;
    doneToday: number;
    frequencyPerDay: number;
  }>;
  activePatientsCount: number;
  patientHighlights: Array<{
    admissionId: string;
    admissionNumber: string;
    bedCode: string;
    wardName: string;
    patientName: string;
    allergies?: string | null;
    chronicConditions?: string | null;
    latestAlert: string[];
  }>;
}

export interface NurseShiftHandoverItem {
  id: string;
  shiftDate: string;
  shiftType: ShiftType;
  pendingPrescriptionsCount: number;
  patientNotes?: string | null;
  handoverSummary: string;
  acceptedAt?: string | null;
  department?: { id: string; name: string };
  outgoingNurse?: { id: string; fullName: string } | null;
  incomingNurse?: { id: string; fullName: string } | null;
}

export interface ReportsOverview {
  period: { from: string; to: string };
  beds: {
    totalBeds: number;
    occupiedBeds: number;
    occupancyRate: number;
    bedTurnover: number;
  };
  byDepartment: Array<{
    departmentId: string;
    code: string;
    name: string;
    totalBeds: number;
    occupiedBeds: number;
    availableBeds: number;
    occupancyRate: number;
  }>;
  admissionsByDay: Array<{ date: string; admissionsCount: number }>;
  clinical: {
    totalAdmissions: number;
    dischargedCount: number;
    averageLengthOfStayDays: number;
    prescriptionExecutionRate: number;
    totalExecutions: number;
    doneExecutions: number;
  };
  financial: {
    invoicesCount: number;
    bedDayRevenue: number;
    servicesRevenue: number;
    proceduresRevenue: number;
    materialsRevenue: number;
    writeOffsTotal?: number;
    totalRevenue: number;
    averageRevenuePerCase: number;
    costStructure: Record<string, number>;
  };
}

export interface AuditLogItem {
  id: string;
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  createdAt: string;
  actor?: {
    id: string;
    email: string;
    fullName: string;
  } | null;
}

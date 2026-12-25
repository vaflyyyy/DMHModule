export const DCH_MIS_ADAPTER = Symbol('DCH_MIS_ADAPTER');

export type DchIntegrationStatus = 'not_configured' | 'disabled' | 'connected' | 'error';

export interface DchIntegrationHealth {
  provider: 'DCH_MIS';
  status: DchIntegrationStatus;
  documentationStatus: 'pending';
  message: string;
  baseUrlConfigured: boolean;
  apiKeyConfigured: boolean;
  checkedAt: string;
}

export interface DchContractDescriptor {
  domain: 'EMR' | 'SCHEDULE' | 'WAREHOUSE' | 'BILLING' | 'AUDIT';
  title: string;
  status: 'WAITING_FOR_DCH_API';
  operations: string[];
  requiredFromCustomer: string;
}

export interface DchExternalPatientRef {
  externalMisId: string;
  medicalCardNo?: string;
  lastName: string;
  firstName: string;
  middleName?: string;
  birthDate: string;
}

export interface DchEmrSlot {
  externalReferralId: string;
  patientExternalMisId: string;
  doctorName: string;
  diagnosisCode?: string;
  scheduledDate: string;
}

export interface DchWarehouseStockItem {
  externalSku: string;
  name: string;
  unit: string;
  availableQty: number;
}

export interface DchMisAdapterPort {
  getStatus(): Promise<DchIntegrationHealth>;
  getContracts(): DchContractDescriptor[];
  findPatientByExternalId(externalMisId: string): Promise<DchExternalPatientRef | null>;
  pushAdmissionEvent(payload: {
    admissionNumber: string;
    patientExternalMisId?: string;
    event: 'ADMITTED' | 'DISCHARGED' | 'CANCELLED';
    occurredAt: string;
  }): Promise<void>;
  fetchReferralSchedule(dateIso: string): Promise<DchEmrSlot[]>;
  checkWarehouseStock(externalSku: string): Promise<DchWarehouseStockItem | null>;
  exportInvoiceToBilling(payload: {
    invoiceNumber: string;
    admissionNumber: string;
    totalAmount: number;
  }): Promise<void>;
  forwardAuditEvent(payload: {
    action: string;
    entityType: string;
    entityId?: string;
    occurredAt: string;
  }): Promise<void>;
}

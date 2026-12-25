import type {
  AdmissionItem,
  AuditLogItem,
  AuthUser,
  BedItem,
  BedStatus,
  DchContractDescriptor,
  DepartmentItem,
  DischargeTemplateItem,
  ExecutionStatus,
  HealthResponse,
  InvoiceItem,
  InvoiceStatus,
  MaterialWriteOffItem,
  MissedPrescriptionAlert,
  NurseShiftHandoverItem,
  NurseShiftSnapshot,
  ObservationItem,
  PatientItem,
  PrescriptionItem,
  PrescriptionStatus,
  PrescriptionType,
  ReportsOverview,
  RoleItem,
  ServiceCatalogItem,
  ShiftType,
  StaffMember,
  UserItem,
  VitalThresholdsResponse,
  WardItem,
} from '../types';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'
).replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'dch_access_token';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      `Не удалось связаться с сервером API (${API_BASE_URL}). Проверьте, что backend запущен.`,
    );
  }

  if (!response.ok) {
    let message = `Ошибка запроса (${response.status})`;
    try {
      const data = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(data.message)) {
        message = data.message.join('; ');
      } else if (data.message) {
        message = data.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export const api = {
  baseUrl: API_BASE_URL,

  getHealth: () => request<HealthResponse>('/health'),
  getDchContracts: () => request<DchContractDescriptor[]>('/integrations/dch/contracts'),

  login: (email: string, password: string) =>
    request<{
      accessToken: string;
      tokenType: string;
      expiresIn: number;
      user: AuthUser;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: () => request<AuthUser>('/auth/me'),

  getPatients: (search?: string) => {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return request<PatientItem[]>(`/patients${query}`);
  },
  getPatient: (id: string) => request<PatientItem>(`/patients/${id}`),
  createPatient: (payload: {
    medicalCardNo: string;
    nationalId?: string;
    lastName: string;
    firstName: string;
    middleName?: string;
    birthDate: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER';
    phone?: string;
    email?: string;
    address?: string;
    occupation?: string;
    insuranceOrg?: string;
    insuranceNo?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    heightCm?: number;
    weightKg?: number;
    bloodGroup?: string;
    allergies?: string;
    chronicConditions?: string;
  }) =>
    request<PatientItem>('/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePatient: (
    id: string,
    payload: {
      nationalId?: string;
      phone?: string;
      email?: string;
      address?: string;
      occupation?: string;
      insuranceOrg?: string;
      insuranceNo?: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      heightCm?: number;
      weightKg?: number;
      bloodGroup?: string;
      allergies?: string;
      chronicConditions?: string;
    },
  ) =>
    request<PatientItem>(`/patients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getDepartments: () => request<DepartmentItem[]>('/departments'),
  createDepartment: (payload: {
    code: string;
    name: string;
    floor?: number;
    description?: string;
  }) =>
    request<DepartmentItem>('/departments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getWards: () => request<WardItem[]>('/wards'),
  createWard: (payload: {
    code: string;
    name: string;
    departmentId: string;
    capacity?: number;
  }) =>
    request<WardItem>('/wards', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBeds: () => request<BedItem[]>('/beds'),
  createBed: (payload: {
    code: string;
    wardId: string;
    bedType?: 'STANDARD' | 'INFUSION' | 'OBSERVATION' | 'INTENSIVE';
    notes?: string;
  }) =>
    request<BedItem>('/beds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBedsSummary: () => request<Record<string, number>>('/beds/summary'),
  updateBedStatus: (id: string, status: BedStatus, notes?: string) =>
    request<BedItem>(`/beds/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    }),

  getAdmissions: (status?: string) => {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<AdmissionItem[]>(`/admissions${query}`);
  },
  getAdmission: (id: string) => request<AdmissionItem>(`/admissions/${id}`),
  createAdmission: (payload: {
    patientId: string;
    departmentId: string;
    wardId: string;
    bedId: string;
    attendingDoctorId?: string;
    attendingNurseId?: string;
    referralNumber?: string;
    referralDoctor?: string;
    referralOrg?: string;
    diagnosisCode?: string;
    diagnosisText?: string;
    treatmentPlan?: string;
    bedDailyRate?: number;
    notes?: string;
  }) =>
    request<AdmissionItem>('/admissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  transferAdmissionBed: (
    admissionId: string,
    payload: { toBedId: string; reason?: string },
  ) =>
    request<{ admission: AdmissionItem }>(`/admissions/${admissionId}/transfer`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPrescriptions: (admissionId?: string) => {
    const query = admissionId
      ? `?admissionId=${encodeURIComponent(admissionId)}`
      : '';
    return request<PrescriptionItem[]>(`/prescriptions${query}`);
  },
  getPrescriptionAlerts: () =>
    request<MissedPrescriptionAlert[]>('/prescriptions/alerts'),
  createPrescription: (payload: {
    admissionId: string;
    type: PrescriptionType;
    name: string;
    dosage?: string;
    route?: string;
    frequencyPerDay?: number;
    scheduledTimes?: string[];
    instructions?: string;
  }) =>
    request<PrescriptionItem>('/prescriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePrescription: (
    id: string,
    payload: {
      name?: string;
      dosage?: string;
      route?: string;
      frequencyPerDay?: number;
      scheduledTimes?: string[];
      instructions?: string;
    },
  ) =>
    request<PrescriptionItem>(`/prescriptions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updatePrescriptionStatus: (id: string, status: PrescriptionStatus) =>
    request<PrescriptionItem>(`/prescriptions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  executePrescription: (
    id: string,
    payload: { status?: ExecutionStatus; notes?: string },
  ) =>
    request(`/prescriptions/${id}/execute`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getObservations: (admissionId?: string) => {
    const query = admissionId
      ? `?admissionId=${encodeURIComponent(admissionId)}`
      : '';
    return request<ObservationItem[]>(`/observations${query}`);
  },
  getObservationAlerts: () => request<ObservationItem[]>('/observations/alerts'),
  getVitalThresholds: () =>
    request<VitalThresholdsResponse>('/observations/thresholds'),
  updateVitalThresholds: (
    payload: Partial<VitalThresholdsResponse['thresholds']>,
  ) =>
    request<VitalThresholdsResponse>('/observations/thresholds', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createObservation: (payload: {
    admissionId: string;
    temperature?: number;
    systolicBp?: number;
    diastolicBp?: number;
    heartRate?: number;
    spo2?: number;
    diuresisMl?: number;
    notes?: string;
  }) =>
    request<ObservationItem>('/observations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDischargeQueue: () => request<AdmissionItem[]>('/discharge/queue'),
  getDischargeTemplates: () =>
    request<DischargeTemplateItem[]>('/discharge/templates'),
  completeDischarge: (
    admissionId: string,
    dischargeSummary?: string,
    recommendations?: string,
  ) =>
    request<AdmissionItem>(`/discharge/${admissionId}`, {
      method: 'POST',
      body: JSON.stringify({ dischargeSummary, recommendations }),
    }),
  downloadDischargePdf: async (admissionId: string, filename: string) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/discharge/${admissionId}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new ApiError(res.status, 'Не удалось сформировать PDF-эпикриз.');
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  getBillingCatalog: () => request<ServiceCatalogItem[]>('/billing/catalog'),
  getWriteOffs: (admissionId?: string) => {
    const query = admissionId
      ? `?admissionId=${encodeURIComponent(admissionId)}`
      : '';
    return request<MaterialWriteOffItem[]>(`/billing/write-offs${query}`);
  },
  createWriteOff: (payload: {
    admissionId: string;
    catalogItemId?: string;
    itemName?: string;
    quantity: number;
    unit?: string;
    unitPrice?: number;
    notes?: string;
  }) =>
    request<MaterialWriteOffItem>('/billing/write-offs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getInvoices: (admissionId?: string) => {
    const query = admissionId
      ? `?admissionId=${encodeURIComponent(admissionId)}`
      : '';
    return request<InvoiceItem[]>(`/billing/invoices${query}`);
  },
  calculateInvoice: (admissionId: string) =>
    request<InvoiceItem>(`/billing/invoices/calculate/${admissionId}`, {
      method: 'POST',
    }),
  updateInvoiceStatus: (id: string, status: InvoiceStatus) =>
    request<InvoiceItem>(`/billing/invoices/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getNurseShiftSnapshot: (departmentId?: string) => {
    const query = departmentId
      ? `?departmentId=${encodeURIComponent(departmentId)}`
      : '';
    return request<NurseShiftSnapshot>(`/nurse-shifts/snapshot${query}`);
  },
  getNurseShifts: () => request<NurseShiftHandoverItem[]>('/nurse-shifts'),
  createNurseShift: (payload: {
    departmentId: string;
    shiftType: ShiftType;
    patientNotes?: string;
    handoverSummary: string;
  }) =>
    request<NurseShiftHandoverItem>('/nurse-shifts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  acceptNurseShift: (id: string) =>
    request<NurseShiftHandoverItem>(`/nurse-shifts/${id}/accept`, {
      method: 'PATCH',
    }),

  getReportsOverview: (params?: {
    from?: string;
    to?: string;
    departmentId?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    if (params?.departmentId) query.set('departmentId', params.departmentId);
    const qs = query.toString();
    return request<ReportsOverview>(`/reports/overview${qs ? `?${qs}` : ''}`);
  },

  getStaff: () => request<StaffMember[]>('/users/staff'),
  getUsers: () => request<UserItem[]>('/users'),
  getRoles: () => request<RoleItem[]>('/roles'),
  createUser: (payload: {
    email: string;
    fullName: string;
    password: string;
    roleId: string;
    phone?: string;
    position?: string;
  }) =>
    request<UserItem>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUser: (
    id: string,
    payload: { fullName?: string; roleId?: string; phone?: string; position?: string },
  ) =>
    request<UserItem>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  resetUserPassword: (id: string, password: string) =>
    request<{ ok: boolean }>(`/users/${id}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password }),
    }),
  updateUserStatus: (id: string, isActive: boolean) =>
    request<UserItem>(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  deleteUser: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/users/${id}`, {
      method: 'DELETE',
    }),

  getAuditLogs: (limit = 50, entityType?: string) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (entityType) params.set('entityType', entityType);
    return request<AuditLogItem[]>(`/audit-logs?${params.toString()}`);
  },
};

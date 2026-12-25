import type {
  AdmissionStatus,
  BedStatus,
  CatalogCategory,
  Gender,
  InvoiceStatus,
  PatientStatus,
  PrescriptionStatus,
  PrescriptionType,
  ShiftType,
} from '../types';

export const BED_STATUS_META: Record<
  BedStatus,
  { label: string; tone: 'success' | 'info' | 'warning' | 'neutral' | 'danger' }
> = {
  AVAILABLE: { label: 'Свободна', tone: 'success' },
  OCCUPIED: { label: 'Занята', tone: 'info' },
  RESERVED: { label: 'Бронь', tone: 'warning' },
  CLEANING: { label: 'Санобработка', tone: 'neutral' },
  MAINTENANCE: { label: 'Ремонт / недоступна', tone: 'danger' },
};

export const BED_TYPE_LABELS: Record<string, string> = {
  STANDARD: 'Стандартная',
  INFUSION: 'Инфузионная',
  OBSERVATION: 'Наблюдения',
  INTENSIVE: 'Интенсивная',
};

export const PATIENT_STATUS_META: Record<
  PatientStatus,
  { label: string; tone: 'teal' | 'info' | 'neutral' | 'warning' }
> = {
  ACTIVE: { label: 'Активен', tone: 'teal' },
  IN_TREATMENT: { label: 'На лечении', tone: 'info' },
  DISCHARGED: { label: 'Выписан', tone: 'neutral' },
  ARCHIVED: { label: 'В архиве', tone: 'warning' },
};

export const ADMISSION_STATUS_META: Record<
  AdmissionStatus,
  { label: string; tone: 'warning' | 'info' | 'success' | 'danger' }
> = {
  PLANNED: { label: 'Плановая', tone: 'warning' },
  ACTIVE: { label: 'В стационаре', tone: 'info' },
  DISCHARGED: { label: 'Выписан', tone: 'success' },
  CANCELLED: { label: 'Отменена', tone: 'danger' },
};

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Мужской',
  FEMALE: 'Женский',
  OTHER: 'Другой',
};

export const PRESCRIPTION_TYPE_LABELS: Record<PrescriptionType, string> = {
  MEDICATION: 'Лекарство',
  INFUSION: 'Инфузия',
  PROCEDURE: 'Процедура',
};

export const PRESCRIPTION_STATUS_META: Record<
  PrescriptionStatus,
  { label: string; tone: 'teal' | 'success' | 'danger' }
> = {
  ACTIVE: { label: 'Активно', tone: 'teal' },
  COMPLETED: { label: 'Выполнено', tone: 'success' },
  CANCELLED: { label: 'Отменено', tone: 'danger' },
};

export const CATALOG_CATEGORY_LABELS: Record<CatalogCategory, string> = {
  BED_DAY: 'Койко-день',
  SERVICE: 'Услуга',
  PROCEDURE: 'Процедура',
  MEDICATION: 'Препарат',
  CONSUMABLE: 'Расходник',
};

export const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
  DRAFT: { label: 'Черновик', tone: 'neutral' },
  ISSUED: { label: 'Выставлен', tone: 'warning' },
  PAID: { label: 'Оплачен', tone: 'success' },
  CANCELLED: { label: 'Отменён', tone: 'danger' },
};

export const SHIFT_TYPE_LABELS: Record<ShiftType, string> = {
  DAY: 'Дневная смена',
  EVENING: 'Вечерняя смена',
  NIGHT: 'Ночная смена',
};

export function formatMoney(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  return `${num.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽`;
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ru-RU');
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFullName(person?: {
  lastName?: string;
  firstName?: string;
  middleName?: string | null;
}): string {
  if (!person) return '—';
  return [person.lastName, person.firstName, person.middleName]
    .filter(Boolean)
    .join(' ');
}

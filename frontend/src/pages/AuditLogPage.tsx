import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { AuditLogItem } from '../types';
import { formatDateTime } from '../utils/labels';

const ACTION_LABELS: Record<string, string> = {
  AUTH_LOGIN_SUCCESS: 'Успешный вход в систему',
  AUTH_LOGIN_FAILED: 'Неудачная попытка входа',
  RBAC_ACCESS_DENIED: 'Отказ в доступе (RBAC)',
  USER_CREATED: 'Создан пользователь',
  USER_UPDATED: 'Обновлён пользователь',
  USER_ACTIVATED: 'Пользователь активирован',
  USER_DEACTIVATED: 'Пользователь отключён',
  USER_PASSWORD_RESET: 'Сброс пароля пользователя',
  USER_DELETED: 'Удалена учётная запись',
  PATIENT_CREATED: 'Зарегистрирован пациент',
  PATIENT_UPDATED: 'Обновлена карта пациента',
  BED_STATUS_UPDATED: 'Изменён статус койки',
  ADMISSION_CREATED: 'Оформлена госпитализация',
  ADMISSION_UPDATED: 'Обновлена госпитализация',
  BED_TRANSFERRED: 'Перевод пациента на другую койку',
  ADMISSION_DISCHARGED: 'Пациент выписан',
  PRESCRIPTION_CREATED: 'Создано назначение',
  PRESCRIPTION_UPDATED: 'Изменено назначение',
  PRESCRIPTION_CANCELLED: 'Отменено назначение',
  PRESCRIPTION_STATUS_UPDATED: 'Изменён статус назначения',
  PRESCRIPTION_EXECUTED: 'Назначение выполнено медсестрой',
  PRESCRIPTION_EXECUTE_FORBIDDEN: 'Запрещённая попытка исполнения',
  PRESCRIPTION_EXECUTE_CONFLICT: 'Повторная попытка исполнения (409)',
  PRESCRIPTION_EDIT_FORBIDDEN: 'Запрещённая попытка редактирования',
  PRESCRIPTION_EDIT_BLOCKED_COMPLETED: 'Попытка изменить выполненное назначение',
  OBSERVATION_RECORDED: 'Записаны витальные показатели',
  OBSERVATION_ALERT_TRIGGERED: 'Зафиксировано отклонение показателей',
  VITAL_THRESHOLDS_UPDATED: 'Обновлены пороги оповещений',
  MATERIAL_WRITTEN_OFF: 'Списание материалов / услуг',
  INVOICE_ISSUED: 'Выставлен счёт',
  INVOICE_STATUS_UPDATED: 'Изменён статус счёта',
  NURSE_SHIFT_HANDOVER_CREATED: 'Оформлена передача смены',
  NURSE_SHIFT_ACCEPTED: 'Смена принята медсестрой',
};

const ENTITY_LABELS: Record<string, string> = {
  User: 'Пользователь',
  Patient: 'Пациент',
  Bed: 'Койка',
  Admission: 'Госпитализация',
  Prescription: 'Назначение',
  Observation: 'Наблюдение',
  VitalAlertSettings: 'Пороги наблюдений',
  MaterialWriteOff: 'Списание',
  Invoice: 'Счёт',
  NurseShiftHandover: 'Передача смены',
  Authorization: 'Доступ (RBAC)',
};

const DETAIL_KEY_LABELS: Record<string, string> = {
  admissionNumber: 'Случай',
  medicalCardNo: 'Медкарта',
  invoiceNumber: 'Счёт',
  totalAmount: 'Сумма (₸)',
  bedDaysCount: 'Койко-дни',
  fromBedCode: 'Из койки',
  toBedCode: 'На койку',
  code: 'Койка',
  from: 'Было',
  to: 'Стало',
  name: 'Наименование',
  itemName: 'Позиция',
  quantity: 'Кол-во',
  totalPrice: 'Сумма (₸)',
  roleCode: 'Роль',
  email: 'Email',
  deletedEmail: 'Удалён Email',
  deletedFullName: 'Удалён',
  reason: 'Причина',
  shiftType: 'Смена',
  pendingPrescriptionsCount: 'Неисполненных назначений',
  hasAlert: 'Отклонение',
  path: 'Маршрут',
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatAuditDetails(entry: AuditLogItem): string {
  const meta = entry.metadata;
  if (!meta) return '—';

  if (
    entry.action === 'PRESCRIPTION_UPDATED' &&
    meta.before &&
    meta.after &&
    typeof meta.before === 'object' &&
    typeof meta.after === 'object'
  ) {
    const before = meta.before as Record<string, unknown>;
    const after = meta.after as Record<string, unknown>;
    const diffs: string[] = [];
    const labels: Record<string, string> = {
      name: 'Название',
      dosage: 'Доза',
      route: 'Путь',
      frequencyPerDay: 'Кратность',
      scheduledTimes: 'Время',
      instructions: 'Инструкция',
    };
    for (const key of Object.keys(labels)) {
      const bVal = JSON.stringify(before[key] ?? null);
      const aVal = JSON.stringify(after[key] ?? null);
      if (bVal !== aVal) {
        diffs.push(
          `${labels[key]}: ${String(before[key] ?? '—')} → ${String(after[key] ?? '—')}`,
        );
      }
    }
    return diffs.length > 0 ? diffs.join('; ') : 'Без изменений полей';
  }

  if (Array.isArray(meta.alertReasons) && meta.alertReasons.length > 0) {
    return (meta.alertReasons as string[]).join('; ');
  }

  const parts: string[] = [];
  for (const [key, val] of Object.entries(meta)) {
    if (val === null || val === undefined || typeof val === 'object') continue;
    const strVal = String(val);
    if (key.endsWith('Id') || UUID_REGEX.test(strVal)) continue;
    const label = DETAIL_KEY_LABELS[key] ?? key;
    if (key === 'hasAlert') {
      parts.push(`${label}: ${val ? 'Да' : 'Нет'}`);
    } else {
      parts.push(`${label}: ${strVal}`);
    }
    if (parts.length >= 4) break;
  }

  return parts.length > 0 ? parts.join(' · ') : 'Операция зафиксирована';
}

export function AuditLogPage() {
  const { user } = useAppContext();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [entityFilter, setEntityFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getAuditLogs(100, entityFilter || undefined);
      setLogs(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Нет доступа или ошибка загрузки журнала аудита',
      );
    }
  }, [user, entityFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Журнал аудита</h1>
          <p>
            Неизменяемая история критических действий: входы, изменения
            назначений, статусов коек, списаний и выписки.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            className="select"
            style={{ width: 220 }}
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
          >
            <option value="">Все разделы</option>
            <option value="User">Пользователи</option>
            <option value="Patient">Пациенты</option>
            <option value="Bed">Коечный фонд</option>
            <option value="Admission">Госпитализации</option>
            <option value="Prescription">Назначения</option>
            <option value="Observation">Наблюдения</option>
            <option value="Invoice">Счета</option>
            <option value="NurseShiftHandover">Передача смен</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadLogs()}
          >
            <RefreshCw size={15} />
            <span>Обновить</span>
          </button>
        </div>
      </div>

      {!user && (
        <div className="notice notice-info">
          Для просмотра журнала аудита требуется вход под ролью с правом{' '}
          <code>audit:read</code>.
        </div>
      )}

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="card">
        <div className="table-wrap">
          {logs.length === 0 ? (
            <div className="empty-state">
              {user
                ? 'Записей аудита пока нет.'
                : 'Войдите в систему для загрузки журнала.'}
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Дата и время</th>
                  <th>Действие</th>
                  <th>Раздел</th>
                  <th>Пользователь</th>
                  <th>Детали / изменения</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="tabular">{formatDateTime(entry.createdAt)}</td>
                    <td>
                      <StatusBadge
                        label={ACTION_LABELS[entry.action] ?? entry.action}
                        tone={
                          entry.action.includes('FORBIDDEN') ||
                          entry.action.includes('DENIED') ||
                          entry.action.includes('FAILED') ||
                          entry.action.includes('CONFLICT')
                            ? 'danger'
                            : 'neutral'
                        }
                      />
                    </td>
                    <td>{ENTITY_LABELS[entry.entityType] ?? entry.entityType}</td>
                    <td>{entry.actor?.fullName ?? entry.actorEmail ?? 'Система'}</td>
                    <td
                      style={{
                        fontSize: 12.5,
                        color: 'var(--text-secondary)',
                        maxWidth: 380,
                      }}
                    >
                      {formatAuditDetails(entry)}
                    </td>
                    <td className="tabular">{entry.ipAddress ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

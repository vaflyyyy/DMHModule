import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { AuditLogItem } from '../types';
import { formatDateTime } from '../utils/labels';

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
        diffs.push(`${labels[key]}: ${String(before[key] ?? '—')} → ${String(after[key] ?? '—')}`);
      }
    }
    return diffs.length > 0 ? diffs.join('; ') : 'Без изменений полей';
  }

  const pairs = Object.entries(meta)
    .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${String(v)}`);
  return pairs.length > 0 ? pairs.join(' · ') : JSON.stringify(meta);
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
      setError(err instanceof Error ? err.message : 'Нет доступа или ошибка загрузки журнала аудита');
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
          <p>Неизменяемая история критических действий: входы, изменения назначений, статусов коек и выписки.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            className="select"
            style={{ width: 210 }}
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
          >
            <option value="">Все сущности</option>
            <option value="User">User</option>
            <option value="Patient">Patient</option>
            <option value="Bed">Bed</option>
            <option value="Admission">Admission</option>
            <option value="Prescription">Prescription</option>
            <option value="Observation">Observation</option>
            <option value="Invoice">Invoice</option>
            <option value="NurseShiftHandover">NurseShiftHandover</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={() => void loadLogs()}>
            <RefreshCw size={15} />
            <span>Обновить</span>
          </button>
        </div>
      </div>

      {!user && (
        <div className="notice notice-info">
          Для просмотра журнала аудита требуется вход под ролью с правом <code>audit:read</code>.
        </div>
      )}

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="card">
        <div className="table-wrap">
          {logs.length === 0 ? (
            <div className="empty-state">
              {user ? 'Записей аудита пока нет.' : 'Войдите в систему для загрузки журнала.'}
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Дата и время</th>
                  <th>Действие</th>
                  <th>Сущность</th>
                  <th>Пользователь</th>
                  <th>Детали / изменения</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="tabular">{formatDateTime(entry.createdAt)}</td>
                    <td><StatusBadge label={entry.action} tone="neutral" /></td>
                    <td>{entry.entityType}</td>
                    <td>{entry.actor?.fullName ?? entry.actorEmail ?? 'Система'}</td>
                    <td style={{ fontSize: 12.5, color: 'var(--text-secondary)', maxWidth: 360 }}>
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

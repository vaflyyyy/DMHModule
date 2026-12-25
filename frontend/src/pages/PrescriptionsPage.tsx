import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Edit3, Plus, XCircle } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type {
  AdmissionItem,
  MissedPrescriptionAlert,
  PrescriptionItem,
  PrescriptionType,
} from '../types';
import {
  PRESCRIPTION_STATUS_META,
  PRESCRIPTION_TYPE_LABELS,
  formatDateTime,
  formatFullName,
} from '../utils/labels';

export function PrescriptionsPage() {
  const { user } = useAppContext();
  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [alerts, setAlerts] = useState<MissedPrescriptionAlert[]>([]);
  const [activeAdmissions, setActiveAdmissions] = useState<AdmissionItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [admissionId, setAdmissionId] = useState('');
  const [type, setType] = useState<PrescriptionType>('INFUSION');
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [route, setRoute] = useState('');
  const [frequencyPerDay, setFrequencyPerDay] = useState('1');
  const [scheduledTimes, setScheduledTimes] = useState('09:00');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [executingIds, setExecutingIds] = useState<Record<string, boolean>>({});
  const [editingItem, setEditingItem] = useState<PrescriptionItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editDosage, setEditDosage] = useState('');
  const [editTimes, setEditTimes] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const canCreatePrescription = Boolean(
    user &&
      (user.role.permissions.includes('*') ||
        user.role.permissions.includes('prescriptions:write')),
  );
  const canExecutePrescription = Boolean(
    user &&
      user.role.code === 'NURSE' &&
      user.role.permissions.includes('prescriptions:execute'),
  );

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [list, alertList, admissions] = await Promise.all([
        api.getPrescriptions(),
        api.getPrescriptionAlerts(),
        api.getAdmissions('ACTIVE'),
      ]);
      setItems(list);
      setAlerts(alertList);
      setActiveAdmissions(admissions);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки назначений');
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createPrescription({
        admissionId,
        type,
        name,
        dosage: dosage || undefined,
        route: route || undefined,
        frequencyPerDay: Number(frequencyPerDay) || 1,
        scheduledTimes: scheduledTimes
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        instructions: instructions || undefined,
      });
      setName('');
      setDosage('');
      setRoute('');
      setInstructions('');
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать назначение');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExecute = async (id: string) => {
    if (executingIds[id]) return;
    setExecutingIds((prev) => ({ ...prev, [id]: true }));
    setError(null);
    try {
      await api.executePrescription(id, { status: 'DONE' });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отметить выполнение');
      await loadData();
    } finally {
      setExecutingIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const openEditModal = (item: PrescriptionItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditDosage(item.dosage ?? '');
    setEditTimes(item.scheduledTimes.join(', '));
    setEditInstructions(item.instructions ?? '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEdit(true);
    setError(null);
    try {
      await api.updatePrescription(editingItem.id, {
        name: editName,
        dosage: editDosage,
        scheduledTimes: editTimes
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        instructions: editInstructions,
      });
      setEditingItem(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось изменить назначение');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCancelPrescription = async (id: string) => {
    setError(null);
    try {
      await api.updatePrescriptionStatus(id, 'CANCELLED');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отменить назначение');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Назначения и лист выполнения</h1>
          <p>Лекарственные назначения, инфузии, процедуры и контроль исполнения медсёстрами.</p>
        </div>
        {canCreatePrescription && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowForm((v) => !v)}
          >
            <Plus size={16} />
            <span>{showForm ? 'Скрыть форму' : 'Новое назначение'}</span>
          </button>
        )}
      </div>

      {alerts.length > 0 && (
        <div className="notice notice-warning" style={{ flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <AlertTriangle size={16} />
            <span>Оповещение о пропущенных назначениях ({alerts.length})</span>
          </div>
          <div style={{ display: 'grid', gap: 4 }}>
            {alerts.slice(0, 5).map((a) => (
              <div key={`${a.prescriptionId}-${a.scheduledTime}`}>
                Койка <strong>{a.bedCode}</strong> · {a.patientName}: <strong>{a.prescriptionName}</strong> (план {a.scheduledTime}, просрочено на {a.overdueMinutes} мин)
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <div className="notice notice-danger">{error}</div>}

      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Добавить врачебное назначение</h2>
          </div>
          <form onSubmit={handleCreate} className="card-body">
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="pr-adm">Пациент (активная госпитализация) *</label>
                <select
                  id="pr-adm"
                  className="select"
                  required
                  value={admissionId}
                  onChange={(e) => setAdmissionId(e.target.value)}
                >
                  <option value="">Выберите случай...</option>
                  {activeAdmissions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.admissionNumber} — {formatFullName(a.patient)} (койка {a.bed?.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="pr-type">Тип назначения *</label>
                <select
                  id="pr-type"
                  className="select"
                  value={type}
                  onChange={(e) => setType(e.target.value as PrescriptionType)}
                >
                  <option value="MEDICATION">Лекарство</option>
                  <option value="INFUSION">Инфузия</option>
                  <option value="PROCEDURE">Процедура</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="pr-name">Наименование *</label>
                <input
                  id="pr-name"
                  className="input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Натрия хлорид 0.9% + Витамин C"
                />
              </div>
              <div className="form-field">
                <label htmlFor="pr-dose">Дозировка / объём</label>
                <input
                  id="pr-dose"
                  className="input"
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="200 мл, в/в капельно"
                />
              </div>
              <div className="form-field">
                <label htmlFor="pr-freq">Кратность в день</label>
                <input
                  id="pr-freq"
                  className="input"
                  type="number"
                  min={1}
                  max={24}
                  value={frequencyPerDay}
                  onChange={(e) => setFrequencyPerDay(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="pr-times">Время (через запятую)</label>
                <input
                  id="pr-times"
                  className="input"
                  value={scheduledTimes}
                  onChange={(e) => setScheduledTimes(e.target.value)}
                  placeholder="09:00, 15:00"
                />
              </div>
              <div className="form-field full">
                <label htmlFor="pr-route">Способ введения / примечание</label>
                <input
                  id="pr-route"
                  className="input"
                  value={route}
                  onChange={(e) => setRoute(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label htmlFor="pr-inst">Инструкция медсестре</label>
                <textarea
                  id="pr-inst"
                  className="textarea"
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                Отмена
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Сохранение...' : 'Назначить'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          {items.length === 0 ? (
            <div className="empty-state">Назначений пока нет.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Пациент / койка</th>
                  <th>Тип</th>
                  <th>Назначение и доза</th>
                  <th>График</th>
                  <th>Последнее исполнение</th>
                  <th>Статус</th>
                  <th>Действие</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const lastExec = item.executions?.[0];
                  const meta = PRESCRIPTION_STATUS_META[item.status];
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{formatFullName(item.admission?.patient)}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Койка {item.admission?.bed?.code ?? '—'} · {item.admission?.admissionNumber}
                        </div>
                      </td>
                      <td>
                        <StatusBadge label={PRESCRIPTION_TYPE_LABELS[item.type]} tone="neutral" />
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{item.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {item.dosage ?? '—'} {item.route ? `· ${item.route}` : ''}
                        </div>
                      </td>
                      <td className="tabular">
                        {item.frequencyPerDay} р/д ({item.scheduledTimes.join(', ')})
                      </td>
                      <td>
                        {lastExec ? (
                          <div>
                            <div className="tabular">{formatDateTime(lastExec.executedAt)}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {lastExec.executor?.fullName ?? 'Медсестра'}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Не выполнялось</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge label={meta.label} tone={meta.tone} />
                      </td>
                      <td>
                        {item.status === 'COMPLETED' ? (
                          <StatusBadge label="Выполнено" tone="success" />
                        ) : item.status === 'ACTIVE' ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {canExecutePrescription && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={Boolean(executingIds[item.id])}
                                onClick={() => void handleExecute(item.id)}
                              >
                                <Check size={13} />
                                <span>
                                  {executingIds[item.id] ? 'Выполнение...' : 'Исполнено'}
                                </span>
                              </button>
                            )}
                            {canCreatePrescription && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => openEditModal(item)}
                                >
                                  <Edit3 size={13} />
                                  <span>Изменить</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => void handleCancelPrescription(item.id)}
                                >
                                  <XCircle size={13} />
                                  <span>Отменить</span>
                                </button>
                              </>
                            )}
                            {!canExecutePrescription && !canCreatePrescription && (
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                Ожидает медсестру
                              </span>
                            )}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {editingItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-header">
              <h2 className="card-title">Изменить назначение</h2>
            </div>
            <form onSubmit={handleSaveEdit} className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="form-field">
                <label htmlFor="ed-name">Наименование *</label>
                <input
                  id="ed-name"
                  className="input"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ed-dosage">Дозировка / объём</label>
                <input
                  id="ed-dosage"
                  className="input"
                  value={editDosage}
                  onChange={(e) => setEditDosage(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ed-times">Время (через запятую)</label>
                <input
                  id="ed-times"
                  className="input"
                  value={editTimes}
                  onChange={(e) => setEditTimes(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ed-inst">Инструкция медсестре</label>
                <textarea
                  id="ed-inst"
                  className="textarea"
                  rows={2}
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingItem(null)}
                >
                  Отмена
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Сохранение...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

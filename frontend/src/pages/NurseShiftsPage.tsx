import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type {
  DepartmentItem,
  NurseShiftHandoverItem,
  NurseShiftSnapshot,
  ShiftType,
} from '../types';
import { SHIFT_TYPE_LABELS, formatDateTime } from '../utils/labels';

export function NurseShiftsPage() {
  const { user } = useAppContext();
  const [snapshot, setSnapshot] = useState<NurseShiftSnapshot | null>(null);
  const [handovers, setHandovers] = useState<NurseShiftHandoverItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [shiftType, setShiftType] = useState<ShiftType>('DAY');
  const [patientNotes, setPatientNotes] = useState('');
  const [handoverSummary, setHandoverSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [snap, list, depts] = await Promise.all([
        api.getNurseShiftSnapshot(),
        api.getNurseShifts(),
        api.getDepartments(),
      ]);
      setSnapshot(snap);
      setHandovers(list);
      setDepartments(depts);
      if (!departmentId && depts[0]) {
        setDepartmentId(depts[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки данных смены');
    }
  }, [user, departmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createNurseShift({
        departmentId,
        shiftType,
        patientNotes: patientNotes || undefined,
        handoverSummary,
      });
      setPatientNotes('');
      setHandoverSummary('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка оформления передачи смены');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async (id: string) => {
    setError(null);
    try {
      await api.acceptNurseShift(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось принять смену');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Передача смен медсестёр</h1>
          <p>Неисполненные назначения, особенности пациентов и журнал сдачи-приёма смен.</p>
        </div>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              Неисполненные назначения сегодня ({snapshot?.pendingPrescriptionsCount ?? 0})
            </h2>
          </div>
          <div className="table-wrap">
            {!snapshot || snapshot.pendingPrescriptions.length === 0 ? (
              <div className="empty-state">Все плановые назначения на сегодня выполнены.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Койка</th>
                    <th>Пациент</th>
                    <th>Назначение</th>
                    <th>Выполнено</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.pendingPrescriptions.map((p) => (
                    <tr key={p.id}>
                      <td className="tabular">{p.bedCode}</td>
                      <td>{p.patientName}</td>
                      <td>{p.name}</td>
                      <td className="tabular">
                        {p.doneToday} / {p.frequencyPerDay}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Оформить передачу смены</h2>
          </div>
          <form onSubmit={handleSubmit} className="card-body" style={{ display: 'grid', gap: 12 }}>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="sh-dept">Отделение *</label>
                <select
                  id="sh-dept"
                  className="select"
                  required
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="sh-type">Смена *</label>
                <select
                  id="sh-type"
                  className="select"
                  value={shiftType}
                  onChange={(e) => setShiftType(e.target.value as ShiftType)}
                >
                  <option value="DAY">Дневная смена</option>
                  <option value="EVENING">Вечерняя смена</option>
                  <option value="NIGHT">Ночная смена</option>
                </select>
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="sh-pnotes">Особенности пациентов (аллергии, тревоги)</label>
              <textarea
                id="sh-pnotes"
                className="textarea"
                rows={2}
                value={patientNotes}
                onChange={(e) => setPatientNotes(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="sh-sum">Сводка передачи смены *</label>
              <textarea
                id="sh-sum"
                className="textarea"
                rows={3}
                required
                value={handoverSummary}
                onChange={(e) => setHandoverSummary(e.target.value)}
                placeholder="Состояние отделения, остатки, задачи следующей смене..."
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <ClipboardCheck size={15} />
              <span>{submitting ? 'Сохранение...' : 'Передать смену'}</span>
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">История передачи смен</h2>
        </div>
        <div className="table-wrap">
          {handovers.length === 0 ? (
            <div className="empty-state">Записей передачи смен пока нет.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Смена</th>
                  <th>Отделение</th>
                  <th>Сдала</th>
                  <th>Приняла</th>
                  <th>Неисполн.</th>
                  <th>Статус</th>
                </tr>
              </thead>
              <tbody>
                {handovers.map((h) => (
                  <tr key={h.id}>
                    <td className="tabular">{formatDateTime(h.shiftDate)}</td>
                    <td>{SHIFT_TYPE_LABELS[h.shiftType]}</td>
                    <td>{h.department?.name ?? '—'}</td>
                    <td>{h.outgoingNurse?.fullName ?? '—'}</td>
                    <td>{h.incomingNurse?.fullName ?? '—'}</td>
                    <td className="tabular">{h.pendingPrescriptionsCount}</td>
                    <td>
                      {h.acceptedAt ? (
                        <StatusBadge label="Принята" tone="success" />
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void handleAccept(h.id)}
                        >
                          <CheckCircle2 size={13} />
                          <span>Принять</span>
                        </button>
                      )}
                    </td>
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

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRightLeft, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { AdmissionItem, BedItem, PatientItem, StaffMember } from '../types';
import { ADMISSION_STATUS_META, formatDateTime, formatFullName } from '../utils/labels';

export function AdmissionsPage() {
  const { user } = useAppContext();
  const [admissions, setAdmissions] = useState<AdmissionItem[]>([]);
  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [beds, setBeds] = useState<BedItem[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [patientId, setPatientId] = useState('');
  const [bedId, setBedId] = useState('');
  const [attendingDoctorId, setAttendingDoctorId] = useState('');
  const [attendingNurseId, setAttendingNurseId] = useState('');
  const [referralNumber, setReferralNumber] = useState('');
  const [referralDoctor, setReferralDoctor] = useState('');
  const [diagnosisCode, setDiagnosisCode] = useState('');
  const [diagnosisText, setDiagnosisText] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [bedDailyRate, setBedDailyRate] = useState('3500');
  const [submitting, setSubmitting] = useState(false);

  const [transferTarget, setTransferTarget] = useState<AdmissionItem | null>(null);
  const [toBedId, setToBedId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [transferring, setTransferring] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [admList, patList, bedList, staffList] = await Promise.all([
        api.getAdmissions(),
        api.getPatients(),
        api.getBeds(),
        api.getStaff(),
      ]);
      setAdmissions(admList);
      setPatients(patList);
      setBeds(bedList);
      setStaff(staffList);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки госпитализаций');
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const availableBeds = beds.filter(
    (b) => b.status === 'AVAILABLE' || b.status === 'RESERVED',
  );
  const doctors = staff.filter((s) => s.role.code === 'DOCTOR');
  const nurses = staff.filter((s) => s.role.code === 'NURSE');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedBed = beds.find((b) => b.id === bedId);
    if (!selectedBed || !selectedBed.ward?.department?.id) {
      setError('Выберите доступную койку.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.createAdmission({
        patientId,
        departmentId: selectedBed.ward.department.id,
        wardId: selectedBed.wardId,
        bedId: selectedBed.id,
        attendingDoctorId: attendingDoctorId || undefined,
        attendingNurseId: attendingNurseId || undefined,
        referralNumber: referralNumber || undefined,
        referralDoctor: referralDoctor || undefined,
        diagnosisCode: diagnosisCode || undefined,
        diagnosisText: diagnosisText || undefined,
        treatmentPlan: treatmentPlan || undefined,
        bedDailyRate: Number(bedDailyRate) || 3500,
      });
      setPatientId('');
      setBedId('');
      setAttendingDoctorId('');
      setAttendingNurseId('');
      setReferralNumber('');
      setReferralDoctor('');
      setDiagnosisCode('');
      setDiagnosisText('');
      setTreatmentPlan('');
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка оформления госпитализации');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget || !toBedId) return;
    setTransferring(true);
    setError(null);
    try {
      await api.transferAdmissionBed(transferTarget.id, {
        toBedId,
        reason: transferReason || undefined,
      });
      setTransferTarget(null);
      setToBedId('');
      setTransferReason('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить перевод койки');
    } finally {
      setTransferring(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Госпитализации</h1>
          <p>Направление, поступление, план лечения и перевод пациентов между койками.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowForm((v) => !v)}
        >
          <Plus size={16} />
          <span>{showForm ? 'Скрыть форму' : 'Новая госпитализация'}</span>
        </button>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Оформить поступление</h2>
          </div>
          <form onSubmit={handleSubmit} className="card-body">
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="adm-patient">Пациент *</label>
                <select
                  id="adm-patient"
                  className="select"
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                >
                  <option value="">Выберите пациента...</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.medicalCardNo} — {formatFullName(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="adm-bed">Свободная / забронированная койка *</label>
                <select
                  id="adm-bed"
                  className="select"
                  required
                  value={bedId}
                  onChange={(e) => setBedId(e.target.value)}
                >
                  <option value="">Выберите койку...</option>
                  {availableBeds.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} ({b.ward?.name ?? 'Палата'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="adm-doctor">Лечащий врач *</label>
                <select
                  id="adm-doctor"
                  className="select"
                  required
                  value={attendingDoctorId}
                  onChange={(e) => setAttendingDoctorId(e.target.value)}
                >
                  <option value="">Выберите лечащего врача...</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}{d.position ? ` (${d.position})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="adm-nurse">Палатная медсестра *</label>
                <select
                  id="adm-nurse"
                  className="select"
                  required
                  value={attendingNurseId}
                  onChange={(e) => setAttendingNurseId(e.target.value)}
                >
                  <option value="">Выберите палатную медсестру...</option>
                  {nurses.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.fullName}{n.position ? ` (${n.position})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="adm-ref-num">Номер направления</label>
                <input
                  id="adm-ref-num"
                  className="input"
                  value={referralNumber}
                  onChange={(e) => setReferralNumber(e.target.value)}
                  placeholder="НАПР-2026-001"
                />
              </div>
              <div className="form-field">
                <label htmlFor="adm-ref-doc">Направивший врач</label>
                <input
                  id="adm-ref-doc"
                  className="input"
                  value={referralDoctor}
                  onChange={(e) => setReferralDoctor(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="adm-mkb">Код МКБ-10 (латиница)</label>
                <input
                  id="adm-mkb"
                  className="input"
                  pattern="^[A-Z]\d{2}(\.\d{1,2})?$"
                  title="Латинская буква и цифры, например J06.9 или I10"
                  value={diagnosisCode}
                  onChange={(e) => setDiagnosisCode(e.target.value.toUpperCase())}
                  placeholder="Например, J06.9"
                />
              </div>
              <div className="form-field">
                <label htmlFor="adm-rate">Ставка койко-дня (₸)</label>
                <input
                  id="adm-rate"
                  className="input"
                  type="number"
                  min={0}
                  max={10000000}
                  step="0.01"
                  value={bedDailyRate}
                  onChange={(e) => setBedDailyRate(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label htmlFor="adm-diag">Предварительный диагноз</label>
                <input
                  id="adm-diag"
                  className="input"
                  value={diagnosisText}
                  onChange={(e) => setDiagnosisText(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label htmlFor="adm-plan">План лечения</label>
                <textarea
                  id="adm-plan"
                  className="textarea"
                  rows={2}
                  value={treatmentPlan}
                  onChange={(e) => setTreatmentPlan(e.target.value)}
                  placeholder="Инфузионная терапия, наблюдение, курс процедур..."
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                Отмена
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Оформление...' : 'Госпитализировать'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          {admissions.length === 0 ? (
            <div className="empty-state">Госпитализаций пока нет.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Пациент</th>
                  <th>Палата / койка</th>
                  <th>Врач / медсестра</th>
                  <th>Диагноз</th>
                  <th>Статус</th>
                  <th>Поступление</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {admissions.map((item) => {
                  const meta = ADMISSION_STATUS_META[item.status];
                  return (
                    <tr key={item.id}>
                      <td className="tabular" style={{ fontWeight: 500 }}>
                        {item.admissionNumber}
                      </td>
                      <td>
                        {item.patient ? (
                          <Link to={`/patients/${item.patient.id}`}>
                            {formatFullName(item.patient)}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="tabular">
                        {item.ward?.code ?? '—'} / {item.bed?.code ?? '—'}
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <div>Врач: {item.attendingDoctor?.fullName ?? '—'}</div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          Медсестра: {item.attendingNurse?.fullName ?? '—'}
                        </div>
                      </td>
                      <td>
                        {item.diagnosisCode ? `${item.diagnosisCode} — ` : ''}
                        {item.diagnosisText ?? '—'}
                      </td>
                      <td>
                        <StatusBadge label={meta.label} tone={meta.tone} />
                      </td>
                      <td className="tabular">{formatDateTime(item.admittedAt)}</td>
                      <td>
                        {item.status === 'ACTIVE' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setTransferTarget(item);
                              setToBedId('');
                              setTransferReason('');
                            }}
                          >
                            <ArrowRightLeft size={13} />
                            <span>Перевод</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {transferTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-header">
              <h2 className="card-title">
                Перевод койки: {transferTarget.admissionNumber}
              </h2>
            </div>
            <form onSubmit={handleTransfer} className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Текущая койка: <strong>{transferTarget.bed?.code ?? '—'}</strong> (после перевода будет переведена в санобработку).
              </div>
              <div className="form-field">
                <label htmlFor="tr-bed">Новая свободная койка *</label>
                <select
                  id="tr-bed"
                  className="select"
                  required
                  value={toBedId}
                  onChange={(e) => setToBedId(e.target.value)}
                >
                  <option value="">Выберите койку...</option>
                  {availableBeds.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} ({b.ward?.name ?? 'Палата'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="tr-reason">Причина перевода</label>
                <input
                  id="tr-reason"
                  className="input"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="Например, перевод на инфузионную койку"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setTransferTarget(null)}>
                  Отмена
                </button>
                <button type="submit" className="btn btn-primary" disabled={transferring}>
                  {transferring ? 'Перевод...' : 'Подтвердить перевод'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

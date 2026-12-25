import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Edit3 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { PatientItem } from '../types';
import {
  ADMISSION_STATUS_META,
  GENDER_LABELS,
  PATIENT_STATUS_META,
  formatDate,
  formatDateTime,
  formatFullName,
} from '../utils/labels';

export function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAppContext();
  const [patient, setPatient] = useState<PatientItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nationalId: '',
    phone: '',
    email: '',
    address: '',
    occupation: '',
    heightCm: '',
    weightKg: '',
    bloodGroup: '',
    insuranceOrg: '',
    insuranceNo: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    allergies: '',
    chronicConditions: '',
  });

  const loadPatient = useCallback(() => {
    if (!user || !id) return;
    api
      .getPatient(id)
      .then((data) => {
        setPatient(data);
        setForm({
          nationalId: data.nationalId ?? '',
          phone: data.phone ?? '',
          email: data.email ?? '',
          address: data.address ?? '',
          occupation: data.occupation ?? '',
          heightCm: data.heightCm ? String(data.heightCm) : '',
          weightKg: data.weightKg ? String(data.weightKg) : '',
          bloodGroup: data.bloodGroup ?? '',
          insuranceOrg: data.insuranceOrg ?? '',
          insuranceNo: data.insuranceNo ?? '',
          emergencyContactName: data.emergencyContactName ?? '',
          emergencyContactPhone: data.emergencyContactPhone ?? '',
          allergies: data.allergies ?? '',
          chronicConditions: data.chronicConditions ?? '',
        });
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить карту пациента');
      });
  }, [user, id]);

  useEffect(() => {
    loadPatient();
  }, [loadPatient]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      await api.updatePatient(id, {
        nationalId: form.nationalId || undefined,
        phone: form.phone || undefined,
        email: form.email || undefined,
        address: form.address || undefined,
        occupation: form.occupation || undefined,
        heightCm: form.heightCm ? Number(form.heightCm) : undefined,
        weightKg: form.weightKg ? Number(form.weightKg) : undefined,
        bloodGroup: form.bloodGroup || undefined,
        insuranceOrg: form.insuranceOrg || undefined,
        insuranceNo: form.insuranceNo || undefined,
        emergencyContactName: form.emergencyContactName || undefined,
        emergencyContactPhone: form.emergencyContactPhone || undefined,
        allergies: form.allergies || undefined,
        chronicConditions: form.chronicConditions || undefined,
      });
      setEditing(false);
      loadPatient();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка обновления карты');
    } finally {
      setSaving(false);
    }
  };

  const bmi =
    patient?.heightCm && patient?.weightKg
      ? (Number(patient.weightKg) / Math.pow(patient.heightCm / 100, 2)).toFixed(1)
      : null;

  return (
    <>
      <div className="page-header">
        <div>
          <Link to="/patients" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, marginBottom: 6 }}>
            <ArrowLeft size={14} />
            <span>Назад к реестру пациентов</span>
          </Link>
          <h1>{patient ? formatFullName(patient) : 'Карта пациента'}</h1>
          {patient && (
            <p className="tabular">
              Медкарта: {patient.medicalCardNo} · ИИН/Док: {patient.nationalId ?? '—'} · Внешний ID МИС: {patient.externalMisId ?? 'не синхронизирован'}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {patient && (
            <>
              <StatusBadge
                label={PATIENT_STATUS_META[patient.status].label}
                tone={PATIENT_STATUS_META[patient.status].tone}
              />
              <button type="button" className="btn btn-secondary" onClick={() => setEditing((v) => !v)}>
                <Edit3 size={14} />
                <span>{editing ? 'Отмена' : 'Редактировать карту'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      {editing && patient && (
        <div className="card">
          <div className="card-header"><h2 className="card-title">Редактирование данных пациента</h2></div>
          <form onSubmit={handleSave} className="card-body">
            <div className="form-grid">
              <div className="form-field">
                <label>ИИН / Документ</label>
                <input className="input" value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Телефон</label>
                <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Email</label>
                <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Место работы</label>
                <input className="input" value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} />
              </div>
              <div className="form-field full">
                <label>Адрес</label>
                <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Рост (см)</label>
                <input className="input" type="number" min={30} max={260} value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Вес (кг)</label>
                <input className="input" type="number" step="0.1" min={1} max={400} value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Группа крови</label>
                <input className="input" value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Страховая организация</label>
                <input className="input" value={form.insuranceOrg} onChange={(e) => setForm({ ...form, insuranceOrg: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Номер полиса</label>
                <input className="input" value={form.insuranceNo} onChange={(e) => setForm({ ...form, insuranceNo: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Экстренный контакт (ФИО)</label>
                <input className="input" value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} />
              </div>
              <div className="form-field">
                <label>Телефон экстренного контакта</label>
                <input className="input" value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} />
              </div>
              <div className="form-field full">
                <label>Аллергоанамнез</label>
                <input className="input" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
              </div>
              <div className="form-field full">
                <label>Хронические заболевания</label>
                <textarea className="textarea" rows={2} value={form.chronicConditions} onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>Отмена</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Сохранение...' : 'Сохранить изменения'}</button>
            </div>
          </form>
        </div>
      )}

      {patient && (
        <>
          <div className="two-col">
            <div className="card">
              <div className="card-header"><h2 className="card-title">Демография и контакты</h2></div>
              <div className="card-body" style={{ display: 'grid', gap: 8 }}>
                <div><strong>Дата рождения:</strong> <span className="tabular">{formatDate(patient.birthDate)}</span></div>
                <div><strong>Пол:</strong> {GENDER_LABELS[patient.gender]}</div>
                <div><strong>ИИН / Документ:</strong> <span className="tabular">{patient.nationalId ?? '—'}</span></div>
                <div><strong>Телефон:</strong> <span className="tabular">{patient.phone ?? '—'}</span></div>
                <div><strong>Email:</strong> {patient.email ?? '—'}</div>
                <div><strong>Адрес:</strong> {patient.address ?? '—'}</div>
                <div><strong>Занятость:</strong> {patient.occupation ?? '—'}</div>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h2 className="card-title">Антропометрия, клиника и страхование</h2></div>
              <div className="card-body" style={{ display: 'grid', gap: 8 }}>
                <div>
                  <strong>Рост / Вес / ИМТ:</strong>{' '}
                  <span className="tabular">
                    {patient.heightCm ? `${patient.heightCm} см` : '—'} / {patient.weightKg ? `${patient.weightKg} кг` : '—'}
                    {bmi ? ` (ИМТ ${bmi})` : ''}
                  </span>
                </div>
                <div><strong>Группа крови:</strong> {patient.bloodGroup ?? 'Не указана'}</div>
                <div><strong>Аллергии:</strong> {patient.allergies ?? 'Не выявлено'}</div>
                <div><strong>Хронические состояния:</strong> {patient.chronicConditions ?? 'Не указаны'}</div>
                <div><strong>Страхование:</strong> {patient.insuranceOrg ?? '—'} {patient.insuranceNo ? `(полис ${patient.insuranceNo})` : ''}</div>
                <div>
                  <strong>Экстренный контакт:</strong>{' '}
                  {patient.emergencyContactName ?? '—'}{' '}
                  {patient.emergencyContactPhone ? `(${patient.emergencyContactPhone})` : ''}
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h2 className="card-title">История госпитализаций</h2></div>
            <div className="table-wrap">
              {(patient.admissions?.length ?? 0) === 0 ? (
                <div className="empty-state">Госпитализаций по данной карте нет.</div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Номер</th>
                      <th>Койка</th>
                      <th>Врач / медсестра</th>
                      <th>Статус</th>
                      <th>Дата</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patient.admissions?.map((adm) => (
                      <tr key={adm.id}>
                        <td className="tabular">{adm.admissionNumber}</td>
                        <td className="tabular">{adm.bed?.code ?? '—'}</td>
                        <td>{adm.attendingDoctor?.fullName ?? '—'} / {adm.attendingNurse?.fullName ?? '—'}</td>
                        <td>
                          <StatusBadge
                            label={ADMISSION_STATUS_META[adm.status].label}
                            tone={ADMISSION_STATUS_META[adm.status].tone}
                          />
                        </td>
                        <td className="tabular">{formatDateTime(adm.admittedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}

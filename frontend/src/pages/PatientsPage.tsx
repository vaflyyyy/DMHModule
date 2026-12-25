import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { Gender, PatientItem } from '../types';
import {
  GENDER_LABELS,
  PATIENT_STATUS_META,
  formatDate,
  formatFullName,
} from '../utils/labels';

export function PatientsPage() {
  const { user } = useAppContext();
  const [searchParams] = useSearchParams();
  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) {
      setSearch(q);
    }
  }, [searchParams]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [medicalCardNo, setMedicalCardNo] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [birthDate, setBirthDate] = useState('1990-01-01');
  const [gender, setGender] = useState<Gender | ''>('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [occupation, setOccupation] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [insuranceOrg, setInsuranceOrg] = useState('');
  const [insuranceNo, setInsuranceNo] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPatients = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await api.getPatients(search);
      setPatients(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить пациентов');
    } finally {
      setLoading(false);
    }
  }, [user, search]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gender) {
      setError('Пожалуйста, выберите пол пациента.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.createPatient({
        medicalCardNo,
        nationalId: nationalId || undefined,
        lastName,
        firstName,
        middleName: middleName || undefined,
        birthDate,
        gender,
        phone: phone || undefined,
        email: email || undefined,
        address: address || undefined,
        occupation: occupation || undefined,
        heightCm: heightCm ? Number(heightCm) : undefined,
        weightKg: weightKg ? Number(weightKg) : undefined,
        bloodGroup: bloodGroup || undefined,
        insuranceOrg: insuranceOrg || undefined,
        insuranceNo: insuranceNo || undefined,
        emergencyContactName: emergencyContactName || undefined,
        emergencyContactPhone: emergencyContactPhone || undefined,
        allergies: allergies || undefined,
        chronicConditions: chronicConditions || undefined,
      });
      setMedicalCardNo('');
      setNationalId('');
      setLastName('');
      setFirstName('');
      setMiddleName('');
      setBirthDate('1990-01-01');
      setGender('');
      setPhone('');
      setEmail('');
      setAddress('');
      setOccupation('');
      setHeightCm('');
      setWeightKg('');
      setBloodGroup('');
      setInsuranceOrg('');
      setInsuranceNo('');
      setEmergencyContactName('');
      setEmergencyContactPhone('');
      setAllergies('');
      setChronicConditions('');
      setShowForm(false);
      await loadPatients();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка создания пациента');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Пациенты</h1>
          <p>Реестр медицинских карт дневного стационара.</p>
        </div>
        {user && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowForm((v) => !v)}
          >
            <Plus size={16} />
            <span>{showForm ? 'Скрыть форму' : 'Новый пациент'}</span>
          </button>
        )}
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      {showForm && user && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Регистрация медицинской карты пациента</h2>
          </div>
          <form onSubmit={handleCreate} className="card-body" style={{ display: 'grid', gap: 18 }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>
                1. Паспортные и контактные данные
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="p-card">Номер медкарты *</label>
                  <input id="p-card" className="input" required value={medicalCardNo} onChange={(e) => setMedicalCardNo(e.target.value)} placeholder="DS-2026-0005" />
                </div>
                <div className="form-field">
                  <label htmlFor="p-nid">ИИН / Документ</label>
                  <input id="p-nid" className="input" value={nationalId} onChange={(e) => setNationalId(e.target.value)} placeholder="000000000000" />
                </div>
                <div className="form-field">
                  <label htmlFor="p-last">Фамилия *</label>
                  <input id="p-last" className="input" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-first">Имя *</label>
                  <input id="p-first" className="input" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-mid">Отчество</label>
                  <input id="p-mid" className="input" value={middleName} onChange={(e) => setMiddleName(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-birth">Дата рождения *</label>
                  <input id="p-birth" className="input" type="date" required value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-gender">Пол *</label>
                  <select id="p-gender" className="select" required value={gender} onChange={(e) => setGender(e.target.value as Gender | '')}>
                    <option value="">Выберите пол...</option>
                    <option value="MALE">Мужской</option>
                    <option value="FEMALE">Женский</option>
                    <option value="OTHER">Другой</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="p-phone">Телефон</label>
                  <input id="p-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 (000) 000-00-00" />
                </div>
                <div className="form-field">
                  <label htmlFor="p-email">Email</label>
                  <input id="p-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-occ">Место работы / занятость</label>
                  <input id="p-occ" className="input" value={occupation} onChange={(e) => setOccupation(e.target.value)} />
                </div>
                <div className="form-field full">
                  <label htmlFor="p-addr">Адрес проживания</label>
                  <input id="p-addr" className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>
                2. Антропометрия и клинический профиль
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="p-height">Рост (см)</label>
                  <input id="p-height" className="input" type="number" min={30} max={260} value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="175" />
                </div>
                <div className="form-field">
                  <label htmlFor="p-weight">Вес (кг)</label>
                  <input id="p-weight" className="input" type="number" step="0.1" min={1} max={400} value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="70.5" />
                </div>
                <div className="form-field">
                  <label htmlFor="p-blood">Группа крови и резус-фактор</label>
                  <input id="p-blood" className="input" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="A(II) Rh+" />
                </div>
                <div className="form-field">
                  <label htmlFor="p-allergy">Аллергоанамнез</label>
                  <input id="p-allergy" className="input" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Лекарственные/пищевые аллергии" />
                </div>
                <div className="form-field full">
                  <label htmlFor="p-chron">Хронические заболевания</label>
                  <textarea id="p-chron" className="textarea" rows={2} value={chronicConditions} onChange={(e) => setChronicConditions(e.target.value)} />
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>
                3. Страхование и экстренный контакт
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="p-ins-org">Страховая организация / ОСМС</label>
                  <input id="p-ins-org" className="input" value={insuranceOrg} onChange={(e) => setInsuranceOrg(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-ins-no">Номер полиса</label>
                  <input id="p-ins-no" className="input" value={insuranceNo} onChange={(e) => setInsuranceNo(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-ec-name">Экстренный контакт (ФИО)</label>
                  <input id="p-ec-name" className="input" value={emergencyContactName} onChange={(e) => setEmergencyContactName(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="p-ec-phone">Телефон экстренного контакта</label>
                  <input id="p-ec-phone" className="input" value={emergencyContactPhone} onChange={(e) => setEmergencyContactPhone(e.target.value)} />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                Отмена
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Сохранение...' : 'Сохранить пациента'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="toolbar" style={{ width: '100%' }}>
            <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: 420 }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="input"
                style={{ paddingLeft: 32 }}
                placeholder="Поиск по ФИО, номеру медкарты или ИИН..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Найдено: {patients.length}
            </span>
          </div>
        </div>

        <div className="table-wrap">
          {loading ? (
            <div className="empty-state">Загрузка списка пациентов...</div>
          ) : patients.length === 0 ? (
            <div className="empty-state">Пациенты не найдены.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>№ карты</th>
                  <th>ФИО</th>
                  <th>Дата рождения</th>
                  <th>Пол</th>
                  <th>Рост / Вес</th>
                  <th>Телефон</th>
                  <th>Статус</th>
                  <th>Койка</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => {
                  const statusMeta = PATIENT_STATUS_META[patient.status];
                  const activeBed = patient.admissions?.[0]?.bed?.code;
                  const anthro =
                    patient.heightCm || patient.weightKg
                      ? `${patient.heightCm ?? '—'} см / ${patient.weightKg ?? '—'} кг`
                      : '—';
                  return (
                    <tr key={patient.id}>
                      <td className="tabular" style={{ fontWeight: 500 }}>
                        <Link to={`/patients/${patient.id}`}>{patient.medicalCardNo}</Link>
                      </td>
                      <td>
                        <Link to={`/patients/${patient.id}`} style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                          {formatFullName(patient)}
                        </Link>
                      </td>
                      <td className="tabular">{formatDate(patient.birthDate)}</td>
                      <td>{GENDER_LABELS[patient.gender]}</td>
                      <td className="tabular">{anthro}</td>
                      <td className="tabular">{patient.phone ?? '—'}</td>
                      <td>
                        <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                      </td>
                      <td className="tabular">{activeBed ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

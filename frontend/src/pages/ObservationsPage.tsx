import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, SlidersHorizontal } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { AdmissionItem, ObservationItem, VitalThresholdsResponse } from '../types';
import { formatDateTime, formatFullName } from '../utils/labels';

export function ObservationsPage() {
  const { user } = useAppContext();
  const [observations, setObservations] = useState<ObservationItem[]>([]);
  const [alerts, setAlerts] = useState<ObservationItem[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionItem[]>([]);
  const [thresholdInfo, setThresholdInfo] = useState<VitalThresholdsResponse | null>(null);
  const [selectedAdmissionId, setSelectedAdmissionId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [showThresholdModal, setShowThresholdModal] = useState(false);
  const [tForm, setTForm] = useState({
    tempHigh: '38.0',
    tempLow: '35.4',
    sbpHigh: '160',
    sbpLow: '89',
    dbpHigh: '100',
    hrHigh: '115',
    hrLow: '49',
    spo2Low: '93',
  });
  const [savingThresholds, setSavingThresholds] = useState(false);

  const [admissionId, setAdmissionId] = useState('');
  const [temperature, setTemperature] = useState('36.6');
  const [systolicBp, setSystolicBp] = useState('120');
  const [diastolicBp, setDiastolicBp] = useState('80');
  const [heartRate, setHeartRate] = useState('72');
  const [spo2, setSpo2] = useState('98');
  const [diuresisMl, setDiuresisMl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canConfigureThresholds = Boolean(
    user &&
      (user.role.code === 'ADMIN' || user.role.code === 'DOCTOR') &&
      (user.role.permissions.includes('*') ||
        user.role.permissions.includes('observations:thresholds:write')),
  );

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [obsList, alertList, admList, thInfo] = await Promise.all([
        api.getObservations(selectedAdmissionId || undefined),
        api.getObservationAlerts(),
        api.getAdmissions('ACTIVE'),
        api.getVitalThresholds(),
      ]);
      setObservations(obsList);
      setAlerts(alertList);
      setAdmissions(admList);
      setThresholdInfo(thInfo);
      setTForm({
        tempHigh: String(thInfo.thresholds.tempHigh),
        tempLow: String(thInfo.thresholds.tempLow),
        sbpHigh: String(thInfo.thresholds.sbpHigh),
        sbpLow: String(thInfo.thresholds.sbpLow),
        dbpHigh: String(thInfo.thresholds.dbpHigh),
        hrHigh: String(thInfo.thresholds.hrHigh),
        hrLow: String(thInfo.thresholds.hrLow),
        spo2Low: String(thInfo.thresholds.spo2Low),
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки наблюдений');
    }
  }, [user, selectedAdmissionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createObservation({
        admissionId,
        temperature: temperature ? Number(temperature) : undefined,
        systolicBp: systolicBp ? Number(systolicBp) : undefined,
        diastolicBp: diastolicBp ? Number(diastolicBp) : undefined,
        heartRate: heartRate ? Number(heartRate) : undefined,
        spo2: spo2 ? Number(spo2) : undefined,
        diuresisMl: diuresisMl ? Number(diuresisMl) : undefined,
        notes: notes || undefined,
      });
      setNotes('');
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось записать наблюдение');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingThresholds(true);
    setError(null);
    try {
      await api.updateVitalThresholds({
        tempHigh: Number(tForm.tempHigh),
        tempLow: Number(tForm.tempLow),
        sbpHigh: Number(tForm.sbpHigh),
        sbpLow: Number(tForm.sbpLow),
        dbpHigh: Number(tForm.dbpHigh),
        hrHigh: Number(tForm.hrHigh),
        hrLow: Number(tForm.hrLow),
        spo2Low: Number(tForm.spo2Low),
      });
      setShowThresholdModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить пороги');
    } finally {
      setSavingThresholds(false);
    }
  };

  const chartPoints = [...observations].slice(0, 12).reverse();
  const svgW = 800;
  const svgH = 150;
  const padX = 24;
  const padY = 14;

  const mapPoints = (values: Array<number | null>, min: number, max: number) => {
    const valid = values
      .map((val, idx) => ({ val, idx }))
      .filter((p): p is { val: number; idx: number } => p.val !== null);
    return valid.map((p) => {
      const x =
        padX +
        (p.idx / Math.max(1, chartPoints.length - 1)) * (svgW - padX * 2);
      const clamped = Math.max(min, Math.min(max, p.val));
      const y =
        svgH -
        padY -
        ((clamped - min) / Math.max(1, max - min)) * (svgH - padY * 2);
      return { x, y, val: p.val, obs: chartPoints[p.idx] };
    });
  };

  const hrCoords = mapPoints(
    chartPoints.map((o) => o.heartRate ?? null),
    40,
    140,
  );
  const spo2Coords = mapPoints(
    chartPoints.map((o) => o.spo2 ?? null),
    85,
    100,
  );
  const hrLine = hrCoords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const spo2Line = spo2Coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Наблюдения и витальные показатели</h1>
          <p>Температура, АД, ЧСС, SpO2, диурез, графики динамики и технические оповещения об отклонениях.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ width: 220 }}
            value={selectedAdmissionId}
            onChange={(e) => setSelectedAdmissionId(e.target.value)}
          >
            <option value="">Все активные случаи</option>
            {admissions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.admissionNumber} — {formatFullName(a.patient)}
              </option>
            ))}
          </select>
          {canConfigureThresholds && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowThresholdModal(true)}
            >
              <SlidersHorizontal size={15} />
              <span>Пороги оповещений</span>
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
            <Plus size={16} />
            <span>{showForm ? 'Скрыть форму' : 'Записать показатели'}</span>
          </button>
        </div>
      </div>

      {thresholdInfo && !thresholdInfo.configured && (
        <div className="notice notice-warning">
          Индивидуальные пороги клиники не сохранены в БД — используются документированные
          значения по умолчанию. {thresholdInfo.disclaimer}
        </div>
      )}

      {alerts.length > 0 && (
        <div className="notice notice-danger" style={{ flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <AlertTriangle size={16} />
            <span>Технические оповещения об отклонениях ({alerts.length})</span>
          </div>
          <div style={{ fontSize: 12 }}>
            {thresholdInfo?.disclaimer ?? 'Автоматическое техническое оповещение. Не является медицинским диагнозом.'}
          </div>
          {alerts.slice(0, 4).map((a) => (
            <div key={a.id}>
              Койка <strong>{a.admission?.bed?.code ?? '—'}</strong> · {formatFullName(a.admission?.patient)}:{' '}
              {a.alertReasons.join('; ')} ({formatDateTime(a.recordedAt)})
            </div>
          ))}
        </div>
      )}

      {error && <div className="notice notice-danger">{error}</div>}

      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Новое измерение витальных показателей</h2>
          </div>
          <form onSubmit={handleCreate} className="card-body">
            <div className="form-grid">
              <div className="form-field full">
                <label htmlFor="obs-adm">Пациент (активная госпитализация) *</label>
                <select
                  id="obs-adm"
                  className="select"
                  required
                  value={admissionId}
                  onChange={(e) => setAdmissionId(e.target.value)}
                >
                  <option value="">Выберите пациента...</option>
                  {admissions.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.admissionNumber} — {formatFullName(a.patient)} (койка {a.bed?.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="obs-temp">Температура (°C)</label>
                <input id="obs-temp" className="input" type="number" step="0.1" value={temperature} onChange={(e) => setTemperature(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="obs-hr">Пульс ЧСС (уд/мин)</label>
                <input id="obs-hr" className="input" type="number" value={heartRate} onChange={(e) => setHeartRate(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="obs-sbp">Систолическое АД (мм рт. ст.)</label>
                <input id="obs-sbp" className="input" type="number" value={systolicBp} onChange={(e) => setSystolicBp(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="obs-dbp">Диастолическое АД (мм рт. ст.)</label>
                <input id="obs-dbp" className="input" type="number" value={diastolicBp} onChange={(e) => setDiastolicBp(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="obs-spo2">Сатурация SpO2 (%)</label>
                <input id="obs-spo2" className="input" type="number" min={40} max={100} value={spo2} onChange={(e) => setSpo2(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="obs-diu">Диурез (мл)</label>
                <input id="obs-diu" className="input" type="number" min={0} value={diuresisMl} onChange={(e) => setDiuresisMl(e.target.value)} />
              </div>
              <div className="form-field full">
                <label htmlFor="obs-notes">Примечание врача / медсестры</label>
                <input id="obs-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                Отмена
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Сохранение...' : 'Сохранить измерение'}
              </button>
            </div>
          </form>
        </div>
      )}

      {chartPoints.length >= 2 && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Динамика показателей (ЧСС и SpO2)</h2>
            <div style={{ display: 'flex', gap: 16, fontSize: 12.5 }}>
              <span style={{ color: '#0f766e', fontWeight: 600 }}>● ЧСС (40–140 уд/мин)</span>
              <span style={{ color: '#0284c7', fontWeight: 600 }}>● SpO2 (85–100%)</span>
            </div>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 8 }}>
            <div
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: 8,
                background: 'var(--bg-subtle)',
                padding: '10px 12px 6px',
              }}
            >
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                preserveAspectRatio="none"
                style={{ width: '100%', height: 160, display: 'block' }}
              >
                {[0.2, 0.5, 0.8].map((ratio) => {
                  const gy = padY + ratio * (svgH - padY * 2);
                  return (
                    <line
                      key={ratio}
                      x1={padX}
                      y1={gy}
                      x2={svgW - padX}
                      y2={gy}
                      stroke="#cbd5e1"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  );
                })}
                {hrCoords.length >= 2 && (
                  <polyline fill="none" stroke="#0f766e" strokeWidth="2.5" points={hrLine} />
                )}
                {spo2Coords.length >= 2 && (
                  <polyline fill="none" stroke="#0284c7" strokeWidth="2.5" points={spo2Line} />
                )}
                {hrCoords.map((p, idx) => (
                  <circle key={`hr-${idx}`} cx={p.x} cy={p.y} r="4.5" fill="#0f766e" stroke="#fff" strokeWidth="1.5">
                    <title>{`${formatFullName(p.obs.admission?.patient)} · ЧСС: ${p.val} уд/мин (${formatDateTime(p.obs.recordedAt)})`}</title>
                  </circle>
                ))}
                {spo2Coords.map((p, idx) => (
                  <circle key={`sp-${idx}`} cx={p.x} cy={p.y} r="4.5" fill="#0284c7" stroke="#fff" strokeWidth="1.5">
                    <title>{`${formatFullName(p.obs.admission?.patient)} · SpO2: ${p.val}% (${formatDateTime(p.obs.recordedAt)})`}</title>
                  </circle>
                ))}
              </svg>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '6px 8px 2px',
                  fontSize: 11,
                  color: 'var(--text-muted)',
                }}
              >
                {chartPoints.map((pt) => (
                  <span key={pt.id} className="tabular">
                    {new Date(pt.recordedAt).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          {observations.length === 0 ? (
            <div className="empty-state">Записей наблюдений пока нет.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Пациент / койка</th>
                  <th>t (°C)</th>
                  <th>АД</th>
                  <th>ЧСС</th>
                  <th>SpO2</th>
                  <th>Диурез</th>
                  <th>Статус</th>
                </tr>
              </thead>
              <tbody>
                {observations.map((obs) => (
                  <tr key={obs.id}>
                    <td className="tabular">{formatDateTime(obs.recordedAt)}</td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{formatFullName(obs.admission?.patient)}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Койка {obs.admission?.bed?.code ?? '—'}
                      </div>
                    </td>
                    <td className="tabular">{obs.temperature ?? '—'}</td>
                    <td className="tabular">
                      {obs.systolicBp && obs.diastolicBp ? `${obs.systolicBp}/${obs.diastolicBp}` : '—'}
                    </td>
                    <td className="tabular">{obs.heartRate ?? '—'}</td>
                    <td className="tabular">{obs.spo2 ? `${obs.spo2}%` : '—'}</td>
                    <td className="tabular">{obs.diuresisMl ? `${obs.diuresisMl} мл` : '—'}</td>
                    <td>
                      {obs.hasAlert ? (
                        <StatusBadge label={obs.alertReasons[0] ?? 'Отклонение'} tone="danger" />
                      ) : (
                        <StatusBadge label="В норме" tone="success" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showThresholdModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 560 }}>
            <div className="card-header">
              <h2 className="card-title">Пороги технических оповещений</h2>
            </div>
            <form onSubmit={handleSaveThresholds} className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="notice notice-info">
                Пороги задают только триггеры технических предупреждений и не являются
                медицинским диагнозом. Все изменения записываются в журнал аудита.
              </div>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="th-thigh">Макс. температура (°C)</label>
                  <input id="th-thigh" className="input" type="number" step="0.1" value={tForm.tempHigh} onChange={(e) => setTForm({ ...tForm, tempHigh: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="th-tlow">Мин. температура (°C)</label>
                  <input id="th-tlow" className="input" type="number" step="0.1" value={tForm.tempLow} onChange={(e) => setTForm({ ...tForm, tempLow: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="th-sbph">Макс. САД (мм рт. ст.)</label>
                  <input id="th-sbph" className="input" type="number" value={tForm.sbpHigh} onChange={(e) => setTForm({ ...tForm, sbpHigh: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="th-sbpl">Мин. САД (мм рт. ст.)</label>
                  <input id="th-sbpl" className="input" type="number" value={tForm.sbpLow} onChange={(e) => setTForm({ ...tForm, sbpLow: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="th-dbph">Макс. ДАД (мм рт. ст.)</label>
                  <input id="th-dbph" className="input" type="number" value={tForm.dbpHigh} onChange={(e) => setTForm({ ...tForm, dbpHigh: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="th-spo2">Мин. SpO2 (%)</label>
                  <input id="th-spo2" className="input" type="number" value={tForm.spo2Low} onChange={(e) => setTForm({ ...tForm, spo2Low: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="th-hrh">Макс. ЧСС (уд/мин)</label>
                  <input id="th-hrh" className="input" type="number" value={tForm.hrHigh} onChange={(e) => setTForm({ ...tForm, hrHigh: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="th-hrl">Мин. ЧСС (уд/мин)</label>
                  <input id="th-hrl" className="input" type="number" value={tForm.hrLow} onChange={(e) => setTForm({ ...tForm, hrLow: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowThresholdModal(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingThresholds}>
                  {savingThresholds ? 'Сохранение...' : 'Сохранить пороги'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

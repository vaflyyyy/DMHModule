import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  ClipboardList,
  RefreshCw,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type {
  AdmissionItem,
  MissedPrescriptionAlert,
  ObservationItem,
  ReportsOverview,
} from '../types';
import { ADMISSION_STATUS_META, formatDateTime, formatFullName, formatMoney } from '../utils/labels';

function getInitials(patient?: { lastName?: string; firstName?: string }): string {
  if (!patient) return 'ПЦ';
  return `${patient.lastName?.[0] ?? ''}${patient.firstName?.[0] ?? ''}`.toUpperCase() || 'ПЦ';
}

export function DashboardPage() {
  const { user, health, healthError, refreshHealth } = useAppContext();
  const [overview, setOverview] = useState<ReportsOverview | null>(null);
  const [activeAdmissions, setActiveAdmissions] = useState<AdmissionItem[]>([]);
  const [missedAlerts, setMissedAlerts] = useState<MissedPrescriptionAlert[]>([]);
  const [vitalAlerts, setVitalAlerts] = useState<ObservationItem[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      api.getAdmissions('ACTIVE'),
      api.getPrescriptionAlerts().catch(() => []),
      api.getObservationAlerts().catch(() => []),
      api.getReportsOverview().catch(() => null),
    ])
      .then(([admissions, rxAlerts, obsAlerts, rep]) => {
        if (cancelled) return;
        setActiveAdmissions(admissions);
        setMissedAlerts(rxAlerts);
        setVitalAlerts(obsAlerts);
        setOverview(rep);
        setDataError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setDataError(err instanceof Error ? err.message : 'Ошибка загрузки сводки');
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const db = health?.dependencies.database;
  const dch = health?.dependencies.dchIntegration;
  const totalBeds = overview?.beds.totalBeds ?? 0;
  const occupiedBeds = overview?.beds.occupiedBeds ?? 0;
  const occupancyRate = overview?.beds.occupancyRate ?? 0;
  const totalAlerts = missedAlerts.length + vitalAlerts.length;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Добро пожаловать, {user?.fullName ?? 'специалист'}</h1>
          <p>Оперативная сводка дневного стационара на сегодня.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void refreshHealth()}>
          <RefreshCw size={15} />
          <span>Обновить данные</span>
        </button>
      </div>

      {healthError && (
        <div className="notice notice-danger">
          <strong>Backend недоступен:</strong> {healthError}
        </div>
      )}

      {dataError && <div className="notice notice-warning">{dataError}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <div>
              <span className="kpi-label">В стационаре сейчас</span>
              <div className="kpi-value">{activeAdmissions.length}</div>
            </div>
            <div className="kpi-icon-box">
              <Users size={19} />
            </div>
          </div>
          <span className="kpi-meta">Активные госпитализации</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <div>
              <span className="kpi-label">Загрузка коек</span>
              <div className="kpi-value">{overview ? `${occupancyRate}%` : '—'}</div>
            </div>
            <div className="kpi-icon-box teal">
              <BedDouble size={19} />
            </div>
          </div>
          <div className="progress-track">
            <div
              className={`progress-fill ${occupancyRate >= 85 ? 'high' : occupancyRate >= 60 ? 'medium' : 'teal'}`}
              style={{ width: `${occupancyRate}%` }}
            />
          </div>
          <span className="kpi-meta">
            {overview ? `${occupiedBeds} из ${totalBeds} коек занято` : 'Загрузка...'}
          </span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <div>
              <span className="kpi-label">Исполнение назначений</span>
              <div className="kpi-value">
                {overview ? `${overview.clinical.prescriptionExecutionRate}%` : '—'}
              </div>
            </div>
            <div className="kpi-icon-box amber">
              <ClipboardList size={19} />
            </div>
          </div>
          <span className="kpi-meta">
            {overview
              ? `${overview.clinical.doneExecutions} из ${overview.clinical.totalExecutions} плановых слотов (14 дн.)`
              : 'За 14 дней'}
          </span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <div>
              <span className="kpi-label">Клинические тревоги</span>
              <div className="kpi-value">{totalAlerts}</div>
            </div>
            <div className={`kpi-icon-box ${totalAlerts > 0 ? 'rose' : 'teal'}`}>
              <Activity size={19} />
            </div>
          </div>
          <span className="kpi-meta">
            Просрочено сегодня: {missedAlerts.length} · Отклонения: {vitalAlerts.length}
          </span>
        </div>
      </div>

      <div className="dashboard-split">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Сводка стационара и контур системы</h2>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Показатели за текущий период и состояние модулей
              </div>
            </div>
            <StatusBadge
              label={health?.status === 'ok' ? 'API и БД в норме' : 'Требует внимания'}
              tone={health?.status === 'ok' ? 'success' : 'warning'}
            />
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            <div className="sub-metric-grid">
              <div className="sub-metric-box">
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Выручка за период</span>
                <strong className="tabular" style={{ fontSize: 20 }}>
                  {overview ? formatMoney(overview.financial.totalRevenue) : '—'}
                </strong>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Счетов: {overview?.financial.invoicesCount ?? 0}
                </span>
              </div>
              <div className="sub-metric-box">
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Среднее пребывание</span>
                <strong className="tabular" style={{ fontSize: 20 }}>
                  {overview ? `${overview.clinical.averageLengthOfStayDays} дн.` : '—'}
                </strong>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Оборот койки: {overview?.beds.bedTurnover ?? 0}
                </span>
              </div>
              <div className="sub-metric-box">
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Выписано за период</span>
                <strong className="tabular" style={{ fontSize: 20 }}>
                  {overview?.clinical.dischargedCount ?? 0}
                </strong>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Всего случаев: {overview?.clinical.totalAdmissions ?? 0}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
              <span>
                PostgreSQL:{' '}
                <strong>
                  {db?.status === 'connected' ? `подключена (${db.latencyMs ?? 0} мс)` : 'отключена'}
                </strong>
              </span>
              <span>
                DCH MIS API:{' '}
                <strong>
                  {dch?.status === 'connected' ? 'подключена' : 'ожидание спецификации'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Клинические оповещения</h2>
            <StatusBadge
              label={totalAlerts > 0 ? `Требуют внимания: ${totalAlerts}` : 'Отклонений нет'}
              tone={totalAlerts > 0 ? 'danger' : 'success'}
            />
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 10 }}>
            {totalAlerts === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Просроченных назначений и критических отклонений витальных показателей нет.
              </div>
            ) : (
              <>
                {missedAlerts.slice(0, 3).map((a) => (
                  <div
                    key={`${a.prescriptionId}-${a.scheduledTime}`}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid #fde68a',
                      background: '#fffbeb',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#92400e' }}>
                        <AlertTriangle size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                        {a.prescriptionName}
                      </div>
                      <div style={{ fontSize: 12, color: '#78350f' }}>
                        Койка {a.bedCode} · {a.patientName} (просрочено {a.overdueMinutes} мин)
                      </div>
                    </div>
                    <Link to="/prescriptions" style={{ fontSize: 12, fontWeight: 600 }}>
                      Открыть
                    </Link>
                  </div>
                ))}
                {vitalAlerts.slice(0, 3).map((v) => (
                  <div
                    key={v.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid #fecdd3',
                      background: '#fff1f2',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#9f1239' }}>
                        {v.alertReasons[0] ?? 'Отклонение показателей'}
                      </div>
                      <div style={{ fontSize: 12, color: '#881337' }}>
                        Койка {v.admission?.bed?.code ?? '—'} · {formatFullName(v.admission?.patient)}
                      </div>
                    </div>
                    <Link to="/observations" style={{ fontSize: 12, fontWeight: 600 }}>
                      Открыть
                    </Link>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="dashboard-split">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Текущие госпитализации</h2>
            <Link to="/admissions" style={{ fontSize: 13, fontWeight: 500 }}>
              Все случаи →
            </Link>
          </div>
          <div className="table-wrap">
            {activeAdmissions.length === 0 ? (
              <div className="empty-state">Активных госпитализаций нет.</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Пациент</th>
                    <th>№ случая</th>
                    <th>Койка</th>
                    <th>Статус</th>
                    <th>Поступление</th>
                  </tr>
                </thead>
                <tbody>
                  {activeAdmissions.slice(0, 6).map((item) => {
                    const meta = ADMISSION_STATUS_META[item.status];
                    return (
                      <tr key={item.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div className="avatar-circle">{getInitials(item.patient)}</div>
                            <div>
                              <div style={{ fontWeight: 500 }}>
                                {item.patient ? (
                                  <Link to={`/patients/${item.patient.id}`}>
                                    {formatFullName(item.patient)}
                                  </Link>
                                ) : (
                                  '—'
                                )}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {item.patient?.medicalCardNo ?? '—'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="tabular">{item.admissionNumber}</td>
                        <td className="tabular">{item.bed?.code ?? '—'}</td>
                        <td>
                          <StatusBadge label={meta.label} tone={meta.tone} />
                        </td>
                        <td className="tabular">{formatDateTime(item.admittedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Загрузка по отделениям</h2>
            <Link to="/beds" style={{ fontSize: 13, fontWeight: 500 }}>
              Койки →
            </Link>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            {(overview?.byDepartment ?? []).length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Данные по отделениям загружаются...
              </div>
            ) : (
              (overview?.byDepartment ?? []).map((dept) => (
                <div key={dept.departmentId} style={{ display: 'grid', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ fontWeight: 500 }}>{dept.name}</span>
                    <span className="tabular" style={{ fontWeight: 600 }}>
                      {dept.occupiedBeds}/{dept.totalBeds}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${dept.occupancyRate >= 85 ? 'high' : dept.occupancyRate >= 50 ? 'medium' : 'teal'}`}
                      style={{ width: `${dept.occupancyRate}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}

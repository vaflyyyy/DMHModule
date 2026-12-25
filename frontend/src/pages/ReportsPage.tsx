import { useCallback, useEffect, useState } from 'react';
import { Filter, Printer } from 'lucide-react';
import { api } from '../api/client';
import { useAppContext } from '../context/AppContext';
import type { DepartmentItem, ReportsOverview } from '../types';
import { formatMoney } from '../utils/labels';

function formatIsoDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReportsPage() {
  const { user } = useAppContext();
  const [from, setFrom] = useState(() =>
    formatIsoDateInput(new Date(Date.now() - 13 * 86_400_000)),
  );
  const [to, setTo] = useState(() => formatIsoDateInput(new Date()));
  const [departmentId, setDepartmentId] = useState('');
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [data, setData] = useState<ReportsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.getReportsOverview({
        from,
        to,
        departmentId: departmentId || undefined,
      });
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка формирования отчёта');
    } finally {
      setLoading(false);
    }
  }, [user, from, to, departmentId]);

  useEffect(() => {
    if (!user) return;
    api
      .getDepartments()
      .then(setDepartments)
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const maxAdmissions = Math.max(
    1,
    ...(data?.admissionsByDay.map((d) => d.admissionsCount) ?? [1]),
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Отчёты и аналитика</h1>
          <p>
            Загрузка по дням и отделениям, оборот коек, ALOS, исполнение назначений и
            финансовые показатели по данным PostgreSQL.
          </p>
        </div>
        <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()}>
          <Printer size={15} />
          <span>Печать</span>
        </button>
      </div>

      <div className="notice notice-warning no-print">
        Финансовые показатели рассчитаны по <strong>демонстрационным тарифам (₸)</strong> и
        не являются утверждённым прайсом МИС Digital Clinic Hub.
      </div>

      <div className="card no-print">
        <div className="card-body">
          <div className="toolbar" style={{ gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label htmlFor="rep-from" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>С:</label>
                <input
                  id="rep-from"
                  className="input"
                  style={{ width: 150 }}
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label htmlFor="rep-to" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>По:</label>
                <input
                  id="rep-to"
                  className="input"
                  style={{ width: 150 }}
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
              <select
                className="select"
                style={{ width: 240 }}
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                aria-label="Фильтр по отделению"
              >
                <option value="">Все отделения</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={loading}
              onClick={() => void loadReport()}
            >
              <Filter size={15} />
              <span>{loading ? 'Обновление...' : 'Применить'}</span>
            </button>
          </div>
        </div>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Загрузка коек</span>
          <span className="kpi-value">{data ? `${data.beds.occupancyRate}%` : '—'}</span>
          <span className="kpi-meta">
            {data ? `${data.beds.occupiedBeds} из ${data.beds.totalBeds} занято · оборот ${data.beds.bedTurnover}` : '—'}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Среднее пребывание (ALOS)</span>
          <span className="kpi-value">{data ? `${data.clinical.averageLengthOfStayDays} дн.` : '—'}</span>
          <span className="kpi-meta">Выписано за период: {data?.clinical.dischargedCount ?? '—'}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Исполнение назначений</span>
          <span className="kpi-value">{data ? `${data.clinical.prescriptionExecutionRate}%` : '—'}</span>
          <span className="kpi-meta">
            {data ? `${data.clinical.doneExecutions} из ${data.clinical.totalExecutions} плановых слотов` : '—'}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Выручка за период</span>
          <span className="kpi-value">{data ? formatMoney(data.financial.totalRevenue) : '—'}</span>
          <span className="kpi-meta">
            Средний счёт: {data ? formatMoney(data.financial.averageRevenuePerCase) : '—'}
          </span>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Загрузка по отделениям</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Отделение</th>
                  <th>Всего коек</th>
                  <th>Занято</th>
                  <th>Свободно</th>
                  <th>Загрузка</th>
                </tr>
              </thead>
              <tbody>
                {(data?.byDepartment ?? []).map((dept) => (
                  <tr key={dept.departmentId}>
                    <td>{dept.name}</td>
                    <td className="tabular">{dept.totalBeds}</td>
                    <td className="tabular">{dept.occupiedBeds}</td>
                    <td className="tabular">{dept.availableBeds}</td>
                    <td className="tabular" style={{ fontWeight: 600 }}>{dept.occupancyRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Структура выручки и затрат</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Статья</th>
                  <th>Сумма</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Койко-дни</td>
                  <td className="tabular">{data ? formatMoney(data.financial.bedDayRevenue) : '—'}</td>
                </tr>
                <tr>
                  <td>Услуги</td>
                  <td className="tabular">{data ? formatMoney(data.financial.servicesRevenue) : '—'}</td>
                </tr>
                <tr>
                  <td>Процедуры</td>
                  <td className="tabular">{data ? formatMoney(data.financial.proceduresRevenue) : '—'}</td>
                </tr>
                <tr>
                  <td>Все списания по журналу (включая услуги и процедуры)</td>
                  <td className="tabular">{data ? formatMoney(data.financial.writeOffsTotal ?? data.financial.materialsRevenue) : '—'}</td>
                </tr>
                <tr>
                  <td>Препараты и расходники (в активных счетах)</td>
                  <td className="tabular">{data ? formatMoney(data.financial.materialsRevenue) : '—'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Поступления по дням ({from} — {to})</h2>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 120, overflowX: 'auto' }}>
            {(data?.admissionsByDay ?? []).map((d) => {
              const heightPct = Math.round((d.admissionsCount / maxAdmissions) * 100);
              return (
                <div
                  key={d.date}
                  style={{
                    flex: '1 0 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    height: '100%',
                    justifyContent: 'flex-end',
                  }}
                  title={`${d.date}: ${d.admissionsCount}`}
                >
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{d.admissionsCount}</span>
                  <div
                    className="report-chart-bar"
                    style={{
                      width: '100%',
                      maxWidth: 28,
                      height: `${Math.max(4, heightPct)}%`,
                      background: 'var(--accent)',
                      borderRadius: '4px 4px 0 0',
                    }}
                  />
                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{d.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

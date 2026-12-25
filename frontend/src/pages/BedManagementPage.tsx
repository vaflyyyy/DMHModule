import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { BedItem, BedStatus, DepartmentItem, WardItem } from '../types';
import { BED_STATUS_META, BED_TYPE_LABELS, formatFullName } from '../utils/labels';

const ALL_STATUSES: BedStatus[] = [
  'AVAILABLE',
  'OCCUPIED',
  'RESERVED',
  'CLEANING',
  'MAINTENANCE',
];

export function BedManagementPage() {
  const { user } = useAppContext();
  const [beds, setBeds] = useState<BedItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [wards, setWards] = useState<WardItem[]>([]);
  const [filter, setFilter] = useState<BedStatus | 'ALL'>('ALL');
  const [groupByWard, setGroupByWard] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'dept' | 'ward' | 'bed' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptFloor, setDeptFloor] = useState('');

  const [wardDeptId, setWardDeptId] = useState('');
  const [wardCode, setWardCode] = useState('');
  const [wardName, setWardName] = useState('');
  const [wardCapacity, setWardCapacity] = useState('4');

  const [bedWardId, setBedWardId] = useState('');
  const [bedCode, setBedCode] = useState('');
  const [bedType, setBedType] = useState<BedItem['bedType']>('STANDARD');

  const isAdmin = user?.role.code === 'ADMIN';

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [bedList, deptList, wardList] = await Promise.all([
        api.getBeds(),
        api.getDepartments(),
        api.getWards(),
      ]);
      setBeds(bedList);
      setDepartments(deptList);
      setWards(wardList);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки коечного фонда');
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStatusChange = async (bedId: string, nextStatus: BedStatus) => {
    setUpdatingId(bedId);
    setError(null);
    try {
      await api.updateBedStatus(bedId, nextStatus);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось изменить статус койки');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createDepartment({
        code: deptCode,
        name: deptName,
        floor: deptFloor ? Number(deptFloor) : undefined,
      });
      setDeptCode('');
      setDeptName('');
      setDeptFloor('');
      setModalMode(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка создания отделения');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateWard = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createWard({
        departmentId: wardDeptId,
        code: wardCode,
        name: wardName,
        capacity: Number(wardCapacity) || 4,
      });
      setWardCode('');
      setWardName('');
      setModalMode(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка создания палаты');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBed = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createBed({
        wardId: bedWardId,
        code: bedCode,
        bedType,
      });
      setBedCode('');
      setModalMode(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка создания койки');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = filter === 'ALL' ? beds : beds.filter((b) => b.status === filter);
  const occupiedCount = beds.filter((b) => b.status === 'OCCUPIED').length;
  const availableCount = beds.filter((b) => b.status === 'AVAILABLE').length;
  const occupancyPct = beds.length > 0 ? Math.round((occupiedCount / beds.length) * 100) : 0;

  const groupedWards = filtered.reduce<Record<string, { title: string; beds: BedItem[] }>>(
    (acc, bed) => {
      const key = bed.ward?.id ?? 'unassigned';
      const deptNamePrefix = bed.ward?.department?.name ? `${bed.ward.department.name} · ` : '';
      const title = `${deptNamePrefix}${bed.ward?.name ?? 'Без палаты'}`;
      if (!acc[key]) {
        acc[key] = { title, beds: [] };
      }
      acc[key].beds.push(bed);
      return acc;
    },
    {},
  );

  const renderBedTile = (bed: BedItem) => {
    const meta = BED_STATUS_META[bed.status];
    const currentPatient = bed.admissions?.[0]?.patient;
    return (
      <div key={bed.id} className={`bed-tile status-${bed.status}`}>
        <div className="bed-tile-top">
          <span className="bed-code">{bed.code}</span>
          <StatusBadge label={meta.label} tone={meta.tone} />
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
          {BED_TYPE_LABELS[bed.bedType] ?? bed.bedType}
        </div>
        <div style={{ fontSize: 13, minHeight: 20 }}>
          {currentPatient ? (
            <span style={{ fontWeight: 500 }}>{formatFullName(currentPatient)}</span>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>Без активного пациента</span>
          )}
        </div>
        <select
          className="select"
          disabled={updatingId === bed.id}
          value={bed.status}
          onChange={(e) => void handleStatusChange(bed.id, e.target.value as BedStatus)}
          aria-label={`Статус койки ${bed.code}`}
        >
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {BED_STATUS_META[st].label}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Коечный фонд</h1>
          <p>
            Схема размещения по палатам, профили коек и текущая загрузка ({occupiedCount}/{beds.length}, {occupancyPct}%).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {isAdmin && (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setModalMode('dept')}>
                <Plus size={14} />
                <span>Отделение</span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setModalMode('ward')}>
                <Plus size={14} />
                <span>Палата</span>
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setModalMode('bed')}>
                <Plus size={14} />
                <span>Койка</span>
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setGroupByWard((v) => !v)}
          >
            {groupByWard ? 'Сплошная сетка' : 'Схема по палатам'}
          </button>
          <select
            className="select"
            style={{ width: 200 }}
            value={filter}
            onChange={(e) => setFilter(e.target.value as BedStatus | 'ALL')}
          >
            <option value="ALL">Все статусы ({beds.length})</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {BED_STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Всего коек</span>
          <span className="kpi-value">{beds.length}</span>
          <span className="kpi-meta">Отделений: {departments.length} · Палат: {wards.length}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Свободно</span>
          <span className="kpi-value">{availableCount}</span>
          <span className="kpi-meta">Готовы к размещению</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Занято</span>
          <span className="kpi-value">{occupiedCount}</span>
          <span className="kpi-meta">Текущая загрузка: {occupancyPct}%</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Санобработка / ремонт</span>
          <span className="kpi-value">
            {beds.filter((b) => b.status === 'CLEANING' || b.status === 'MAINTENANCE').length}
          </span>
          <span className="kpi-meta">Временно не размещаются</span>
        </div>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      {filtered.length === 0 ? (
        <div className="card">
          <div className="empty-state">Койки по выбранному фильтру не найдены.</div>
        </div>
      ) : groupByWard ? (
        Object.entries(groupedWards).map(([wardId, group]) => (
          <div key={wardId} className="card">
            <div className="card-header">
              <h2 className="card-title">{group.title}</h2>
              <StatusBadge label={`Коек: ${group.beds.length}`} tone="neutral" />
            </div>
            <div className="card-body">
              <div className="bed-grid">{group.beds.map(renderBedTile)}</div>
            </div>
          </div>
        ))
      ) : (
        <div className="bed-grid">{filtered.map(renderBedTile)}</div>
      )}

      {modalMode === 'dept' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-header"><h2 className="card-title">Новое отделение</h2></div>
            <form onSubmit={handleCreateDept} className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="form-field">
                <label htmlFor="d-code">Код отделения *</label>
                <input id="d-code" className="input" required value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="DS-CARDIO" />
              </div>
              <div className="form-field">
                <label htmlFor="d-name">Название *</label>
                <input id="d-name" className="input" required value={deptName} onChange={(e) => setDeptName(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="d-floor">Этаж</label>
                <input id="d-floor" className="input" type="number" min={0} value={deptFloor} onChange={(e) => setDeptFloor(e.target.value)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalMode(null)}>Отмена</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>Создать</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalMode === 'ward' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-header"><h2 className="card-title">Новая палата</h2></div>
            <form onSubmit={handleCreateWard} className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="form-field">
                <label htmlFor="w-dept">Отделение *</label>
                <select id="w-dept" className="select" required value={wardDeptId} onChange={(e) => setWardDeptId(e.target.value)}>
                  <option value="">Выберите отделение...</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="w-code">Номер / код палаты *</label>
                <input id="w-code" className="input" required value={wardCode} onChange={(e) => setWardCode(e.target.value)} placeholder="304" />
              </div>
              <div className="form-field">
                <label htmlFor="w-name">Название *</label>
                <input id="w-name" className="input" required value={wardName} onChange={(e) => setWardName(e.target.value)} placeholder="Палата 304" />
              </div>
              <div className="form-field">
                <label htmlFor="w-cap">Вместимость</label>
                <input id="w-cap" className="input" type="number" min={1} max={50} value={wardCapacity} onChange={(e) => setWardCapacity(e.target.value)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalMode(null)}>Отмена</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>Создать</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalMode === 'bed' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-header"><h2 className="card-title">Новая койка</h2></div>
            <form onSubmit={handleCreateBed} className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="form-field">
                <label htmlFor="b-ward">Палата *</label>
                <select id="b-ward" className="select" required value={bedWardId} onChange={(e) => setBedWardId(e.target.value)}>
                  <option value="">Выберите палату...</option>
                  {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="b-code">Код койки *</label>
                <input id="b-code" className="input" required value={bedCode} onChange={(e) => setBedCode(e.target.value)} placeholder="301-5" />
              </div>
              <div className="form-field">
                <label htmlFor="b-type">Профиль койки</label>
                <select id="b-type" className="select" value={bedType} onChange={(e) => setBedType(e.target.value as BedItem['bedType'])}>
                  <option value="STANDARD">Стандартная</option>
                  <option value="INFUSION">Инфузионная</option>
                  <option value="OBSERVATION">Наблюдения</option>
                  <option value="INTENSIVE">Интенсивная</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalMode(null)}>Отмена</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>Создать</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

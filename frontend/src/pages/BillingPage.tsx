import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, CheckCircle2, Plus } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type {
  AdmissionItem,
  InvoiceItem,
  MaterialWriteOffItem,
  ServiceCatalogItem,
} from '../types';
import {
  CATALOG_CATEGORY_LABELS,
  INVOICE_STATUS_META,
  formatDateTime,
  formatFullName,
  formatMoney,
} from '../utils/labels';

export function BillingPage() {
  const { user } = useAppContext();
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([]);
  const [writeOffs, setWriteOffs] = useState<MaterialWriteOffItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [admissionId, setAdmissionId] = useState('');
  const [catalogItemId, setCatalogItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [calcAdmissionId, setCalcAdmissionId] = useState('');
  const [calculating, setCalculating] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [cat, wo, inv, adm] = await Promise.all([
        api.getBillingCatalog(),
        api.getWriteOffs(),
        api.getInvoices(),
        api.getAdmissions(),
      ]);
      setCatalog(cat);
      setWriteOffs(wo);
      setInvoices(inv);
      setAdmissions(adm);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки биллинга');
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleWriteOff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createWriteOff({
        admissionId,
        catalogItemId,
        quantity: Number(quantity) || 1,
        notes: notes || undefined,
      });
      setQuantity('1');
      setNotes('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка списания');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCalculateInvoice = async () => {
    if (!calcAdmissionId) return;
    setCalculating(true);
    setError(null);
    try {
      await api.calculateInvoice(calcAdmissionId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка расчёта счёта');
    } finally {
      setCalculating(false);
    }
  };

  const handleMarkPaid = async (id: string) => {
    setError(null);
    try {
      await api.updateInvoiceStatus(id, 'PAID');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка обновления статуса счёта');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Материалы и биллинг</h1>
          <p>
            Списание препаратов, расходников, услуг и процедур с расчётом койко-дня и
            формированием итогового счёта.
          </p>
        </div>
        <StatusBadge label="Синхронизация с внешним DCH: ожидание API" tone="neutral" />
      </div>

      <div className="notice notice-warning">
        Используются <strong>демонстрационные тарифы (₸)</strong>. Окончательный
        прайс-лист и тарифы койко-дня подлежат согласованию с ТОО «Digital Clinic Hub».
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Списание препарата / расходника / услуги</h2>
          </div>
          <form onSubmit={handleWriteOff} className="card-body" style={{ display: 'grid', gap: 12 }}>
            <div className="form-field">
              <label htmlFor="wo-adm">Госпитализация *</label>
              <select
                id="wo-adm"
                className="select"
                required
                value={admissionId}
                onChange={(e) => setAdmissionId(e.target.value)}
              >
                <option value="">Выберите случай...</option>
                {admissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.admissionNumber} — {formatFullName(a.patient)}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="wo-cat">Позиция каталога *</label>
              <select
                id="wo-cat"
                className="select"
                required
                value={catalogItemId}
                onChange={(e) => setCatalogItemId(e.target.value)}
              >
                <option value="">Выберите позицию...</option>
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{CATALOG_CATEGORY_LABELS[c.category]}] {c.name} — {formatMoney(c.unitPrice)} / {c.unit}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="wo-qty">Количество *</label>
                <input
                  id="wo-qty"
                  className="input"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="wo-notes">Примечание</label>
                <input id="wo-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={15} />
              <span>{submitting ? 'Списание...' : 'Списать на случай'}</span>
            </button>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Сформировать итоговый счёт</h2>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Автоматически рассчитывает количество койко-дней (по ставке случая),
              процедуры, услуги и фактические списания материалов/лекарств.
            </div>
            <div className="form-field">
              <label htmlFor="inv-adm">Случай госпитализации</label>
              <select
                id="inv-adm"
                className="select"
                value={calcAdmissionId}
                onChange={(e) => setCalcAdmissionId(e.target.value)}
              >
                <option value="">Выберите случай...</option>
                {admissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.admissionNumber} — {formatFullName(a.patient)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!calcAdmissionId || calculating}
              onClick={() => void handleCalculateInvoice()}
            >
              <Calculator size={15} />
              <span>{calculating ? 'Расчёт...' : 'Рассчитать и выставить счёт'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Выставленные счета ({invoices.length})</h2>
        </div>
        <div className="table-wrap">
          {invoices.length === 0 ? (
            <div className="empty-state">Счета ещё не формировались.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>№ счёта</th>
                  <th>Пациент / случай</th>
                  <th>Койко-дни</th>
                  <th>Услуги / процедуры</th>
                  <th>Материалы</th>
                  <th>Итого</th>
                  <th>Статус</th>
                  <th>Действие</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const meta = INVOICE_STATUS_META[inv.status];
                  const servProc = Number(inv.servicesAmount) + Number(inv.proceduresAmount);
                  return (
                    <tr key={inv.id}>
                      <td className="tabular" style={{ fontWeight: 600 }}>{inv.invoiceNumber}</td>
                      <td>
                        <div>{formatFullName(inv.admission?.patient)}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {inv.admission?.admissionNumber}
                        </div>
                      </td>
                      <td className="tabular">
                        {inv.bedDaysCount} дн. ({formatMoney(inv.bedDayAmount)})
                      </td>
                      <td className="tabular">{formatMoney(servProc)}</td>
                      <td className="tabular">{formatMoney(inv.materialsAmount)}</td>
                      <td className="tabular" style={{ fontWeight: 600 }}>{formatMoney(inv.totalAmount)}</td>
                      <td><StatusBadge label={meta.label} tone={meta.tone} /></td>
                      <td>
                        {inv.status === 'ISSUED' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => void handleMarkPaid(inv.id)}
                          >
                            <CheckCircle2 size={13} />
                            <span>Оплачен</span>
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

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            Журнал фактических списаний ({writeOffs.length})
          </h2>
          <span className="tabular" style={{ fontSize: 13, fontWeight: 600 }}>
            Итого списано: {formatMoney(writeOffs.reduce((acc, w) => acc + Number(w.totalPrice), 0))}
          </span>
        </div>
        <div className="table-wrap">
          {writeOffs.length === 0 ? (
            <div className="empty-state">Списаний пока нет.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Случай</th>
                  <th>Наименование</th>
                  <th>Категория</th>
                  <th>Кол-во</th>
                  <th>Сумма</th>
                </tr>
              </thead>
              <tbody>
                {writeOffs.slice(0, 20).map((wo) => (
                  <tr key={wo.id}>
                    <td className="tabular">{formatDateTime(wo.writtenOffAt)}</td>
                    <td className="tabular">{wo.admission?.admissionNumber ?? '—'}</td>
                    <td>{wo.itemName}</td>
                    <td>{CATALOG_CATEGORY_LABELS[wo.category]}</td>
                    <td className="tabular">{wo.quantity} {wo.unit}</td>
                    <td className="tabular">{formatMoney(wo.totalPrice)}</td>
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

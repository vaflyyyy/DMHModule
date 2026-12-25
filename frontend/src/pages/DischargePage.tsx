import { useCallback, useEffect, useState } from 'react';
import { FileDown } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { AdmissionItem, DischargeTemplateItem } from '../types';
import { ADMISSION_STATUS_META, formatDateTime, formatFullName } from '../utils/labels';

export function DischargePage() {
  const { user } = useAppContext();
  const [queue, setQueue] = useState<AdmissionItem[]>([]);
  const [discharged, setDischarged] = useState<AdmissionItem[]>([]);
  const [templates, setTemplates] = useState<DischargeTemplateItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState('');
  const [summary, setSummary] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [activeList, dischargedList, tplList] = await Promise.all([
        api.getDischargeQueue(),
        api.getAdmissions('DISCHARGED'),
        api.getDischargeTemplates(),
      ]);
      setQueue(activeList);
      setDischarged(dischargedList);
      setTemplates(tplList);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки данных выписки');
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) {
      setSummary(tpl.summaryTemplate);
      setRecommendations(tpl.recommendationsTemplate);
    }
  };

  const handleDischarge = async () => {
    if (!selectedId) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.completeDischarge(
        selectedId,
        summary || undefined,
        recommendations || undefined,
      );
      setSelectedId(null);
      setTemplateId('');
      setSummary('');
      setRecommendations('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить выписку');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (item: AdmissionItem) => {
    setError(null);
    try {
      await api.downloadDischargePdf(item.id, `epicrisis-${item.admissionNumber}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка скачивания PDF');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Выписка и эпикриз (PDF)</h1>
          <p>
            Шаблоны выписных эпикризов, рекомендации, выгрузка PDF и закрытие случая
            (койка автоматически переводится в «Санобработка»).
          </p>
        </div>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Активные пациенты к выписке ({queue.length})</h2>
        </div>
        <div className="table-wrap">
          {queue.length === 0 ? (
            <div className="empty-state">Нет активных госпитализаций.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Пациент</th>
                  <th>Палата / койка</th>
                  <th>Поступление</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((item) => (
                  <tr key={item.id}>
                    <td className="tabular">{item.admissionNumber}</td>
                    <td>{formatFullName(item.patient)}</td>
                    <td className="tabular">
                      {item.ward?.code ?? '—'} / {item.bed?.code ?? '—'}
                    </td>
                    <td className="tabular">{formatDateTime(item.admittedAt)}</td>
                    <td>
                      <StatusBadge label="В стационаре" tone="info" />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setSelectedId(item.id)}
                        >
                          Оформить выписку
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void handleDownloadPdf(item)}
                        >
                          <FileDown size={13} />
                          <span>PDF</span>
                        </button>
                      </div>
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
          <h2 className="card-title">Выписанные случаи ({discharged.length})</h2>
        </div>
        <div className="table-wrap">
          {discharged.length === 0 ? (
            <div className="empty-state">Выписанных случаев пока нет.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Пациент</th>
                  <th>Дата выписки</th>
                  <th>Статус</th>
                  <th>Эпикриз</th>
                </tr>
              </thead>
              <tbody>
                {discharged.map((item) => (
                  <tr key={item.id}>
                    <td className="tabular">{item.admissionNumber}</td>
                    <td>{formatFullName(item.patient)}</td>
                    <td className="tabular">{formatDateTime(item.dischargedAt)}</td>
                    <td>
                      <StatusBadge
                        label={ADMISSION_STATUS_META[item.status].label}
                        tone={ADMISSION_STATUS_META[item.status].tone}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => void handleDownloadPdf(item)}
                      >
                        <FileDown size={13} />
                        <span>Скачать PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {selectedId && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 620 }}>
            <div className="card-header">
              <h2 className="card-title">Выписной эпикриз и закрытие случая</h2>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="form-field">
                <label htmlFor="dis-tpl">Шаблон эпикриза</label>
                <select
                  id="dis-tpl"
                  className="select"
                  value={templateId}
                  onChange={(e) => applyTemplate(e.target.value)}
                >
                  <option value="">Заполнить вручную...</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} {t.diagnosisCode ? `(${t.diagnosisCode})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="dis-summary">Итоговый эпикриз</label>
                <textarea
                  id="dis-summary"
                  className="textarea"
                  rows={4}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Состояние при выписке, проведённое лечение, динамика..."
                />
              </div>
              <div className="form-field">
                <label htmlFor="dis-rec">Рекомендации пациенту</label>
                <textarea
                  id="dis-rec"
                  className="textarea"
                  rows={3}
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  placeholder="Режим, препараты, контрольная явка..."
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelectedId(null)}
                >
                  Отмена
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={submitting}
                  onClick={() => void handleDischarge()}
                >
                  {submitting ? 'Выписка...' : 'Закрыть случай и выписать'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

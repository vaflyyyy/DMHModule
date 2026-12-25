import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';
import type { RoleItem, UserItem } from '../types';
import { formatDateTime } from '../utils/labels';

export function UsersPage() {
  const { user } = useAppContext();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [position, setPosition] = useState('');
  const [roleId, setRoleId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [resetTarget, setResetTarget] = useState<UserItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<UserItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [userList, roleList] = await Promise.all([api.getUsers(), api.getRoles()]);
      setUsers(userList);
      setRoles(roleList);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Нет доступа или ошибка загрузки пользователей');
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const created = await api.createUser({
        email,
        fullName,
        password,
        roleId,
        phone: phone || undefined,
        position: position || undefined,
      });
      setEmail('');
      setFullName('');
      setPassword('');
      setPhone('');
      setPosition('');
      setShowForm(false);
      setSuccessMsg(`Аккаунт ${created.email} успешно создан.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка создания пользователя');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (item: UserItem) => {
    setError(null);
    setSuccessMsg(null);
    try {
      await api.updateUserStatus(item.id, !item.isActive);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось изменить статус');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.resetUserPassword(resetTarget.id, newPassword);
      setSuccessMsg(`Пароль для ${resetTarget.email} обновлён.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось обновить пароль');
    } finally {
      setResetting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.deleteUser(deleteTarget.id);
      setSuccessMsg(`Учётная запись ${deleteTarget.email} удалена.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить учётную запись');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Панель управляющего: пользователи и роли</h1>
          <p>
            Создание аккаунтов сотрудников, назначение ролей RBAC, сброс паролей и
            блокировка доступа.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
          <Plus size={16} />
          <span>{showForm ? 'Скрыть форму' : 'Создать аккаунт'}</span>
        </button>
      </div>

      {error && <div className="notice notice-danger">{error}</div>}
      {successMsg && <div className="notice notice-info">{successMsg}</div>}

      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Новый аккаунт сотрудника</h2>
          </div>
          <form onSubmit={handleCreate} className="card-body">
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="u-name">ФИО *</label>
                <input id="u-name" className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="u-email">Служебный Email *</label>
                <input id="u-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="u-pass">Временный пароль (мин. 8 символов) *</label>
                <input id="u-pass" className="input" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="form-field">
                <label htmlFor="u-role">Роль в системе *</label>
                <select id="u-role" className="select" required value={roleId} onChange={(e) => setRoleId(e.target.value)}>
                  <option value="">Выберите роль...</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="u-phone">Телефон</label>
                <input id="u-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 (000) 000-00-00" />
              </div>
              <div className="form-field">
                <label htmlFor="u-pos">Должность</label>
                <input id="u-pos" className="input" value={position} onChange={(e) => setPosition(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                Отмена
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Создание...' : 'Создать аккаунт'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Учётные записи ({users.length})</h2>
        </div>
        <div className="table-wrap">
          {users.length === 0 ? (
            <div className="empty-state">Список пользователей пуст.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>ФИО</th>
                  <th>Email</th>
                  <th>Роль</th>
                  <th>Должность</th>
                  <th>Статус</th>
                  <th>Последний вход</th>
                  <th>Управление</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 500 }}>{item.fullName}</td>
                    <td>{item.email}</td>
                    <td><StatusBadge label={item.role.name} tone="teal" /></td>
                    <td>{item.position ?? '—'}</td>
                    <td>
                      <StatusBadge
                        label={item.isActive ? 'Активен' : 'Заблокирован'}
                        tone={item.isActive ? 'success' : 'danger'}
                      />
                    </td>
                    <td className="tabular">{formatDateTime(item.lastLoginAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setResetTarget(item);
                            setNewPassword('');
                          }}
                          title="Сбросить пароль"
                        >
                          <KeyRound size={13} />
                          <span>Пароль</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void toggleStatus(item)}
                        >
                          {item.isActive ? 'Отключить' : 'Активировать'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                          disabled={item.id === user?.id}
                          title={
                            item.id === user?.id
                              ? 'Нельзя удалить свою учётную запись'
                              : 'Удалить учётную запись'
                          }
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 size={13} />
                          <span>Удалить</span>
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
          <h2 className="card-title">Матрица ролей и прав (RBAC)</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Код</th>
                <th>Роль</th>
                <th>Описание</th>
                <th>Пользователей</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r.id}>
                  <td className="tabular" style={{ fontWeight: 600 }}>{r.code}</td>
                  <td>{r.name}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{r.description ?? '—'}</td>
                  <td className="tabular">{r._count?.users ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {resetTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-header">
              <h2 className="card-title">Сброс пароля: {resetTarget.fullName}</h2>
            </div>
            <form onSubmit={handleResetPassword} className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="form-field">
                <label htmlFor="reset-pass">Новый пароль (мин. 8 символов)</label>
                <input
                  id="reset-pass"
                  className="input"
                  type="password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setResetTarget(null)}
                >
                  Отмена
                </button>
                <button type="submit" className="btn btn-primary" disabled={resetting}>
                  {resetting ? 'Сохранение...' : 'Сохранить пароль'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-header">
              <h2 className="card-title">Удалить учётную запись?</h2>
            </div>
            <div className="card-body" style={{ display: 'grid', gap: 12 }}>
              <div className="notice notice-warning">
                Вы действительно хотите удалить аккаунт{' '}
                <strong>{deleteTarget.fullName}</strong> ({deleteTarget.email})?
                История медицинских записей и журнал аудита сохранятся.
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setDeleteTarget(null)}
                >
                  Отмена
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: 'var(--danger)' }}
                  disabled={deleting}
                  onClick={() => void handleDeleteUser()}
                >
                  {deleting ? 'Удаление...' : 'Удалить аккаунт'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

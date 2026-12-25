import React, { useState } from 'react';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useAppContext } from '../context/AppContext';

export function LoginPage() {
  const { login, health, healthError } = useAppContext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dbStatus = health?.dependencies.database.status;
  const systemBadge = healthError
    ? { label: 'API недоступен', tone: 'danger' as const }
    : dbStatus === 'connected'
      ? { label: 'Система готова к работе', tone: 'success' as const }
      : { label: 'БД не подключена', tone: 'warning' as const };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить вход.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-mark" style={{ width: 40, height: 40, fontSize: 15 }}>
              DCH
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                DCH Дневной стационар
              </h1>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Digital Clinic Hub · Закрытый контур МИС
              </div>
            </div>
          </div>
          <StatusBadge label={systemBadge.label} tone={systemBadge.tone} />
        </div>

        <form onSubmit={handleSubmit} className="login-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', fontSize: 13 }}>
            <Lock size={15} />
            <span>Вход только для авторизованных сотрудников</span>
          </div>

          {healthError && (
            <div className="notice notice-danger">
              Сервер API недоступен ({healthError}). Проверьте запуск backend.
            </div>
          )}

          {error && <div className="notice notice-danger">{error}</div>}

          <div className="form-field">
            <label htmlFor="auth-email">Служебный Email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              autoComplete="username"
              placeholder="name@dch.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="auth-password">Пароль</label>
            <input
              id="auth-password"
              className="input"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Введите пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '10px 14px' }}
            disabled={submitting}
          >
            <LogIn size={16} />
            <span>{submitting ? 'Проверка учётных данных...' : 'Войти в систему'}</span>
          </button>
        </form>

        <div className="login-footer">
          <ShieldCheck size={15} style={{ flexShrink: 0, color: 'var(--accent)' }} />
          <span>
            Учётные записи создаёт и настраивает управляющий (администратор) в панели
            управления пользователями.
          </span>
        </div>
      </div>
    </div>
  );
}

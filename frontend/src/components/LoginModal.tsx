import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function LoginModal({ onClose }: { onClose: () => void }) {
  const { login } = useAppContext();
  const [email, setEmail] = useState('doctor.demo@dch.local');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Вход в систему">
      <div className="modal-card">
        <div className="card-header">
          <h2 className="card-title">Вход в DCH Дневной стационар</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Закрыть">
            <X size={15} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="card-body" style={{ display: 'grid', gap: 14 }}>
          <div className="notice notice-info">
            Используйте учётную запись, созданную в PostgreSQL (например, через{' '}
            <code>npm run prisma:seed</code>).
          </div>
          {error && <div className="notice notice-danger">{error}</div>}
          <div className="form-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label htmlFor="login-password">Пароль</label>
            <input
              id="login-password"
              className="input"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введите пароль"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Проверка...' : 'Войти'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

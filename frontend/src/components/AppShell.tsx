import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BedDouble,
  ClipboardList,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { StatusBadge } from './StatusBadge';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  permission?: string;
}

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Основное меню',
    items: [
      { to: '/', label: 'Дашборд', icon: LayoutDashboard, end: true },
      { to: '/patients', label: 'Пациенты', icon: Users, permission: 'patients:read' },
      { to: '/beds', label: 'Коечный фонд', icon: BedDouble, permission: 'beds:read' },
      { to: '/admissions', label: 'Госпитализации', icon: UserCheck, permission: 'admissions:read' },
      { to: '/discharge', label: 'Выписка', icon: FileCheck2, permission: 'admissions:read' },
    ],
  },
  {
    label: 'Клинический блок',
    items: [
      { to: '/prescriptions', label: 'Назначения', icon: ClipboardList, permission: 'prescriptions:read' },
      { to: '/observations', label: 'Наблюдения', icon: Activity, permission: 'observations:read' },
      { to: '/shifts', label: 'Передача смен', icon: Stethoscope, permission: 'beds:read' },
      { to: '/billing', label: 'Биллинг', icon: CreditCard, permission: 'billing:read' },
      { to: '/reports', label: 'Отчёты', icon: BarChart3, permission: 'reports:read' },
    ],
  },
  {
    label: 'Управление',
    items: [
      { to: '/users', label: 'Пользователи и роли', icon: Stethoscope, permission: 'users:read' },
      { to: '/audit', label: 'Журнал аудита', icon: ShieldCheck, permission: 'audit:read' },
    ],
  },
];

function getInitials(fullName?: string): string {
  if (!fullName) return 'DC';
  const parts = fullName.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function AppShell() {
  const { user, health, healthError, logout } = useAppContext();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [now, setNow] = useState(() => new Date());
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const permissions = user?.role.permissions ?? [];
  const hasPermission = (perm?: string) => {
    if (!perm) return true;
    return permissions.includes('*') || permissions.includes(perm);
  };

  const canCreatePatient = hasPermission('patients:write');

  const dbStatus = health?.dependencies.database.status;
  const apiStatusLabel = healthError
    ? 'API недоступен'
    : dbStatus === 'connected'
      ? 'Система активна'
      : 'БД не подключена';

  const apiTone = healthError
    ? 'danger'
    : dbStatus === 'connected'
      ? 'success'
      : 'warning';

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;
    navigate(`/patients?search=${encodeURIComponent(quickSearch.trim())}`);
  };

  return (
    <div className="app-layout">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">DCH</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="brand-title">DCH Стационар</div>
            <div className="brand-subtitle">Digital Clinic Hub</div>
          </div>
          <button
            type="button"
            className="menu-toggle"
            onClick={() => setSidebarOpen(false)}
            aria-label="Закрыть меню"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Основная навигация">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => hasPermission(item.permission));
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.label}>
                <div className="nav-section-label">{group.label}</div>
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <Icon size={17} strokeWidth={1.8} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div className="sidebar-user-card">
              <div className="avatar-circle">{getInitials(user.fullName)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {user.fullName}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {user.role.name}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '5px 7px' }}
                onClick={logout}
                title="Выйти из системы"
                aria-label="Выйти из системы"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left" style={{ flex: 1, maxWidth: 480 }}>
            <button
              type="button"
              className="menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Открыть меню"
            >
              <Menu size={18} />
            </button>
            <form onSubmit={handleQuickSearch} style={{ position: 'relative', width: '100%' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="input"
                style={{ paddingLeft: 34, background: 'var(--bg-subtle)' }}
                placeholder="Быстрый поиск пациента (ФИО, карта, ИИН)..."
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
              />
            </form>
          </div>

          <div className="topbar-right">
            <StatusBadge label={apiStatusLabel} tone={apiTone} />
            {canCreatePatient && location.pathname !== '/patients' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => navigate('/patients')}
              >
                <Plus size={14} />
                <span>Новый пациент</span>
              </button>
            )}
            <div style={{ textAlign: 'right', lineHeight: 1.2, paddingLeft: 6, borderLeft: '1px solid var(--border)' }}>
              <div className="tabular" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                {now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
              </div>
              <div className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {now.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' })}
              </div>
            </div>
          </div>
        </header>

        <main className="workspace">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

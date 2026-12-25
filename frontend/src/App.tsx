import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AppProvider, useAppContext } from './context/AppContext';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { BedManagementPage } from './pages/BedManagementPage';
import { BillingPage } from './pages/BillingPage';
import { DashboardPage } from './pages/DashboardPage';
import { DischargePage } from './pages/DischargePage';
import { LoginPage } from './pages/LoginPage';
import { NurseShiftsPage } from './pages/NurseShiftsPage';
import { ObservationsPage } from './pages/ObservationsPage';
import { PatientProfilePage } from './pages/PatientProfilePage';
import { PatientsPage } from './pages/PatientsPage';
import { PrescriptionsPage } from './pages/PrescriptionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';

function AppRoutes() {
  const { user, authLoading } = useAppContext();

  if (authLoading) {
    return (
      <div className="login-screen">
        <div className="card" style={{ padding: '20px 28px', color: 'var(--text-secondary)' }}>
          Проверка сессии...
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/patients" element={<PatientsPage />} />
        <Route path="/patients/:id" element={<PatientProfilePage />} />
        <Route path="/beds" element={<BedManagementPage />} />
        <Route path="/admissions" element={<AdmissionsPage />} />
        <Route path="/prescriptions" element={<PrescriptionsPage />} />
        <Route path="/observations" element={<ObservationsPage />} />
        <Route path="/shifts" element={<NurseShiftsPage />} />
        <Route path="/discharge" element={<DischargePage />} />
        <Route path="/billing" element={<BillingPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/audit" element={<AuditLogPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;

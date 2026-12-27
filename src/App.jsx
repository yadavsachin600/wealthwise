import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

import Login      from './pages/Login';
import Dashboard   from './pages/Dashboard';
import Assets      from './pages/Assets';
import Accounts    from './pages/Accounts';
import Income      from './pages/Income';
import Investments from './pages/Investments';
import Goals       from './pages/Goals';
import Insurance   from './pages/Insurance';
import Liabilities from './pages/Liabilities';
import MigrateData from './pages/MigrateData';

function AuthGuard({ children }) {
  const { session } = useAuth();
  if (session === undefined) return null; // still loading
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={
            <AuthGuard>
              <AppProvider>
                <AppShell />
              </AppProvider>
            </AuthGuard>
          }>
            <Route index              element={<ErrorBoundary><Dashboard /></ErrorBoundary>}   />
            <Route path="assets"      element={<ErrorBoundary><Assets /></ErrorBoundary>}      />
            <Route path="accounts"    element={<ErrorBoundary><Accounts /></ErrorBoundary>}    />
            <Route path="income"      element={<ErrorBoundary><Income /></ErrorBoundary>}      />
            <Route path="investments" element={<ErrorBoundary><Investments /></ErrorBoundary>} />
            <Route path="goals"       element={<ErrorBoundary><Goals /></ErrorBoundary>}       />
            <Route path="insurance"   element={<ErrorBoundary><Insurance /></ErrorBoundary>}   />
            <Route path="liabilities" element={<ErrorBoundary><Liabilities /></ErrorBoundary>} />
            <Route path="migrate"     element={<ErrorBoundary><MigrateData /></ErrorBoundary>} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

import Dashboard   from './pages/Dashboard';
import Assets      from './pages/Assets';
import Accounts    from './pages/Accounts';
import Income      from './pages/Income';
import Investments from './pages/Investments';
import Goals       from './pages/Goals';
import Insurance   from './pages/Insurance';
import Liabilities   from './pages/Liabilities';
import Institutions  from './pages/Institutions';

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route element={<AppShell />}>
            <Route index              element={<ErrorBoundary><Dashboard /></ErrorBoundary>}   />
            <Route path="assets"      element={<ErrorBoundary><Assets /></ErrorBoundary>}      />
            <Route path="accounts"    element={<ErrorBoundary><Accounts /></ErrorBoundary>}    />
            <Route path="income"      element={<ErrorBoundary><Income /></ErrorBoundary>}      />
            <Route path="investments" element={<ErrorBoundary><Investments /></ErrorBoundary>} />
            <Route path="goals"       element={<ErrorBoundary><Goals /></ErrorBoundary>}       />
            <Route path="insurance"   element={<ErrorBoundary><Insurance /></ErrorBoundary>}   />
            <Route path="liabilities"  element={<ErrorBoundary><Liabilities /></ErrorBoundary>}  />
            <Route path="institutions" element={<ErrorBoundary><Institutions /></ErrorBoundary>} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}

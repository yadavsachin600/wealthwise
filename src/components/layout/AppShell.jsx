import { useState, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu, Pencil, Download, Upload } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { CurrencyToggle } from '../ui/CurrencyToggle';
import { Toast } from '../ui/Toast';
import { ExchangeRateModal } from '../shared/ExchangeRateModal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../hooks/useToast';
import { FONT, C, NAV } from '../../utils/constants';
import { exportDB, importDB } from '../../utils/dataPortability';

import { createContext, useContext } from 'react';
export const ToastCtx = createContext(null);
export const useToastCtx = () => useContext(ToastCtx);

export function AppShell() {
  const [collapsed,    setCollapsed]    = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const { displayCurrency, setDisplayCurrency, exchangeRate } = useApp();
  const toast    = useToast();
  const location = useLocation();
  const importRef = useRef();

  const activeLabel = NAV.find(n =>
    n.path === '/' ? location.pathname === '/' : location.pathname.startsWith(n.path)
  )?.label ?? '';

  const handleExport = async () => {
    try {
      await exportDB();
      toast.push('Backup downloaded successfully');
    } catch (e) {
      toast.push(`Export failed: ${e.message}`, 'error');
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      await importDB(file);
      toast.push('Data restored from backup — reloading…');
      setTimeout(() => window.location.reload(), 800);
    } catch (err) {
      toast.push(`Import failed: ${err.message}`, 'error');
    }
  };

  return (
    <ToastCtx.Provider value={toast}>
      <div style={{ fontFamily: FONT, background: C.bg, minHeight: '100vh', display: 'flex' }}>
        <style>{`@keyframes slideIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }`}</style>

        <Sidebar collapsed={collapsed} />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          {/* Topbar */}
          <header style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: '0 24px', height: 50, display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button onClick={() => setCollapsed(c => !c)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textSoft, padding: '4px 5px', borderRadius: 5, display: 'flex' }}><Menu size={18} /></button>
              <span style={{ fontFamily: FONT, fontSize: 14, fontWeight: 500, color: C.text }}>{activeLabel}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {/* Exchange rate pill */}
              <button
                onClick={() => setShowRateModal(true)}
                title="Update exchange rate"
                style={{ fontFamily: FONT, fontSize: 12, fontWeight: 500, color: C.primary, background: C.primaryLight, border: 'none', borderRadius: 6, padding: '3px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
              >
                $ = ₹{exchangeRate.toFixed(1)} <Pencil size={11} />
              </button>

              <div style={{ width: 1, height: 18, background: C.border }} />

              {/* Export */}
              <button
                onClick={handleExport}
                title="Export data as JSON"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textSoft, padding: '4px 6px', borderRadius: 5, fontFamily: FONT, display: 'flex' }}
              ><Download size={16} /></button>

              {/* Import */}
              <button
                onClick={() => importRef.current?.click()}
                title="Import data from JSON"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textSoft, padding: '4px 6px', borderRadius: 5, fontFamily: FONT, display: 'flex' }}
              ><Upload size={16} /></button>
              <input ref={importRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImportFile} />

              <div style={{ width: 1, height: 18, background: C.border }} />

              <CurrencyToggle cur={displayCurrency} setCur={setDisplayCurrency} />

              <div style={{ width: 1, height: 18, background: C.border }} />
              <span style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>
                {new Date().toLocaleString('en-IN', { month: 'short', year: 'numeric' })}
              </span>
            </div>
          </header>

          {/* Page content */}
          <main style={{ flex: 1, padding: '22px 26px', width: '100%' }}>
            <Outlet />
          </main>
        </div>

        <Toast toasts={toast.toasts} />

        {showRateModal && (
          <ExchangeRateModal
            currentRate={exchangeRate}
            onSave={() => toast.push('Exchange rate updated')}
            onClose={() => setShowRateModal(false)}
          />
        )}
      </div>
    </ToastCtx.Provider>
  );
}

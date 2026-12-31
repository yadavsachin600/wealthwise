import { useState, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu, Pencil, Download, Upload, RefreshCw } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Sidebar } from './Sidebar';
import { CurrencyToggle } from '../ui/CurrencyToggle';
import { Toast } from '../ui/Toast';
import { ExchangeRateModal } from '../shared/ExchangeRateModal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../hooks/useToast';
import { NAV } from '../../utils/constants';
import { exportDB, importDB } from '../../utils/dataPortability';
import { db } from '../../db/db';
import styles from './AppShell.module.css';

function relativeDate(isoString) {
  if (!isoString) return null;
  const diff = Math.floor((Date.now() - new Date(isoString)) / 86400000);
  if (diff === 0) return 'Updated today';
  if (diff === 1) return 'Updated yesterday';
  if (diff < 7)  return `Updated ${diff} days ago`;
  return `Updated ${new Date(isoString).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

import { createContext, useContext } from 'react';
export const ToastCtx = createContext(null);
export const useToastCtx = () => useContext(ToastCtx);

export function AppShell() {
  const [collapsed,     setCollapsed]    = useState(false);
  const [showRateModal, setShowRateModal] = useState(false);
  const { displayCurrency, setDisplayCurrency, exchangeRate, walletId } = useApp();
  const toast    = useToast();
  const location = useLocation();
  const importRef = useRef();

  const lastLog = useLiveQuery(
    () => db.updateLog.where('wallet_id').equals(walletId ?? '').toArray()
      .then(rows => rows.length ? rows.reduce((a, b) => (a.created_at > b.created_at ? a : b)) : undefined),
    [walletId]
  );
  const lastUpdatedLabel = relativeDate(lastLog?.created_at);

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
      <div className={styles.shell}>
        <style>{`@keyframes slideIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }`}</style>

        <Sidebar collapsed={collapsed} />

        <div className={styles.main}>
          <header className={styles.topbar}>
            <div className={styles.topbarLeft}>
              <button onClick={() => setCollapsed(c => !c)} className={styles.menuBtn}><Menu size={18} /></button>
              <span className={styles.activeLabel}>{activeLabel}</span>
            </div>

            <div className={styles.topbarRight}>
              <button onClick={() => setShowRateModal(true)} title="Update exchange rate" className={styles.rateBtn}>
                $ = ₹{exchangeRate.toFixed(1)} <Pencil size={11} />
              </button>

              <div className={styles.divider} />

              <button onClick={handleExport} title="Export data as JSON" className={styles.iconBtn}><Download size={16} /></button>
              <button onClick={() => importRef.current?.click()} title="Import data from JSON" className={styles.iconBtn}><Upload size={16} /></button>
              <input ref={importRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImportFile} />

              <div className={styles.divider} />

              <CurrencyToggle cur={displayCurrency} setCur={setDisplayCurrency} />

              <div className={styles.divider} />
              {lastUpdatedLabel && (
                <>
                  <span style={{ fontFamily: 'Geist, sans-serif', fontSize: 12, color: 'var(--text-soft)' }}>
                    {lastUpdatedLabel}
                  </span>
                  <div className={styles.divider} />
                </>
              )}
              <span className={styles.monthLabel}>
                {new Date().toLocaleString('en-IN', { month: 'short', year: 'numeric' })}
              </span>

              {location.pathname === '/' && (
                <>
                  <div className={styles.divider} />
                  <button
                    onClick={() => window.dispatchEvent(new CustomEvent('ww:quickUpdate'))}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#171717', color: '#fff', border: 'none', borderRadius: 7, padding: '6px 13px', fontFamily: 'Geist, sans-serif', fontSize: 13, fontWeight: 500, cursor: 'pointer', letterSpacing: 0.1 }}
                    title="Quick Update"
                  >
                    <RefreshCw size={14} />
                    Quick Update
                  </button>
                </>
              )}
            </div>
          </header>

          <main className={styles.content}>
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

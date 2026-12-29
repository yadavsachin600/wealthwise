import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Briefcase, Wallet, HandCoins, TrendingUp, Target, ShieldCheck, Landmark, Building2 } from 'lucide-react';
import { FONT, C, NAV } from '../../utils/constants';
import { useApp } from '../../context/AppContext';

const NAV_ICONS = { Home, Briefcase, Wallet, HandCoins, TrendingUp, Target, ShieldCheck, Landmark, Building2 };

function initials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export function Sidebar({ collapsed }) {
  const navigate        = useNavigate();
  const location        = useLocation();
  const { currentUser } = useApp();

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <aside style={{
      width: collapsed ? 56 : 220, minWidth: collapsed ? 56 : 220,
      background: C.surface, borderRight: `1px solid ${C.border}`,
      display: 'flex', flexDirection: 'column', position: 'sticky', top: 0,
      height: '100vh', transition: 'width 0.2s ease, min-width 0.2s ease',
      overflow: 'hidden', zIndex: 20,
    }}>
      {/* Logo */}
      <div style={{ padding: collapsed ? '16px 0' : '16px', borderBottom: `1px solid ${C.borderLight}`, display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 9 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, flexShrink: 0, background: `linear-gradient(135deg,${C.primary},#60A5FA)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, color: '#fff', fontWeight: 700 }}>W</div>
        {!collapsed && (
          <div>
            <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 14, color: C.text }}>WealthWise</div>
            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Personal Finance</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '10px 6px', overflowY: 'auto' }}>
        {NAV.map(n => {
          const active = isActive(n.path);
          const Icon = NAV_ICONS[n.icon];
          return (
            <button
              key={n.id}
              onClick={() => navigate(n.path)}
              title={collapsed ? n.label : ''}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start',
                gap: 9, width: '100%', padding: collapsed ? '9px 0' : '8px 10px',
                borderRadius: 8, background: active ? C.primaryLight : 'transparent',
                border: 'none', cursor: 'pointer', color: active ? C.primary : C.textMid,
                fontWeight: active ? 600 : 400, fontFamily: FONT, fontSize: 13, marginBottom: 1,
                transition: 'background 0.12s',
              }}
            >
              <Icon size={17} style={{ flexShrink: 0 }} />
              {!collapsed && <span style={{ whiteSpace: 'nowrap' }}>{n.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* User footer */}
      <div style={{ padding: collapsed ? '12px 0' : '12px 14px', borderTop: `1px solid ${C.borderLight}`, display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'flex-start', gap: 9 }}>
        <div style={{
          width: 28, height: 28, borderRadius: 99, flexShrink: 0,
          background: currentUser?.avatar_color
            ? `linear-gradient(135deg,${currentUser.avatar_color},${C.indigo})`
            : `linear-gradient(135deg,${C.primary},${C.indigo})`,
          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, fontWeight: 700,
        }}>
          {initials(currentUser?.display_name)}
        </div>
        {!collapsed && (
          <div>
            <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 500, color: C.text }}>
              {currentUser?.display_name ?? '…'}
            </div>
            <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>Family Wallet</div>
          </div>
        )}
      </div>
    </aside>
  );
}

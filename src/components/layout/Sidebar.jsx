import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Briefcase, Wallet, HandCoins, TrendingUp, Target, ShieldCheck, Landmark, Building2 } from 'lucide-react';
import { C, NAV } from '../../utils/constants';
import { useApp } from '../../context/AppContext';
import styles from './Sidebar.module.css';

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
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : styles.expanded}`}>
      {/* Logo */}
      <div className={`${styles.logo} ${collapsed ? styles.logoCollapsed : styles.logoExpanded}`}>
        <div className={styles.logoIcon}>W</div>
        {!collapsed && (
          <div>
            <div className={styles.logoName}>WealthWise</div>
            <div className={styles.logoSub}>Personal Finance</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className={styles.nav}>
        {NAV.map(n => {
          const active = isActive(n.path);
          const Icon = NAV_ICONS[n.icon];
          const isAdminSection = n.id === 'institutions';
          return (
            <div key={n.id}>
              {isAdminSection && <hr className={styles.sectionDivider} />}
              <button
                onClick={() => navigate(n.path)}
                title={collapsed ? n.label : ''}
                className={`${styles.navBtn} ${collapsed ? styles.navBtnCollapsed : styles.navBtnExpanded} ${active ? styles.navBtnActive : ''}`}
              >
                <Icon size={17} style={{ flexShrink: 0 }} />
                {!collapsed && <span style={{ whiteSpace: 'nowrap' }}>{n.label}</span>}
              </button>
            </div>
          );
        })}
      </nav>

      {/* User footer */}
      <div className={`${styles.footer} ${collapsed ? styles.footerCollapsed : styles.footerExpanded}`}>
        <div
          className={styles.avatar}
          style={{
            background: currentUser?.avatar_color
              ? `linear-gradient(135deg,${currentUser.avatar_color},${C.indigo})`
              : `linear-gradient(135deg,${C.primary},${C.indigo})`,
          }}
        >
          {initials(currentUser?.display_name)}
        </div>
        {!collapsed && (
          <div>
            <div className={styles.userName}>{currentUser?.display_name ?? '…'}</div>
            <div className={styles.userSub}>Family Wallet</div>
          </div>
        )}
      </div>
    </aside>
  );
}

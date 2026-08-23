import { FONT, C } from '../../utils/constants';

const VARIANTS = {
  primary: { background: C.primary, color: '#fff', border: 'none' },
  ghost:   { background: 'transparent', color: C.textMid, border: `1px solid ${C.border}` },
  danger:  { background: C.danger, color: '#fff', border: 'none' },
};

export function Button({ label, onClick, variant = 'primary', small, type = 'button' }) {
  return (
    <button
      type={type}
      onClick={onClick}
      style={{
        fontFamily: FONT, ...VARIANTS[variant], borderRadius: 8,
        padding: small ? '5px 12px' : '7px 16px',
        fontSize: small ? 12 : 14, fontWeight: 500, cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );
}

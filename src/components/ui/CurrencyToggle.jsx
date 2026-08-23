import { FONT, C } from '../../utils/constants';

export function CurrencyToggle({ cur, setCur }) {
  return (
    <div style={{ display: 'flex', gap: 3, background: C.surfaceAlt, borderRadius: 8, padding: 3 }}>
      {['INR', 'USD'].map(c => (
        <button
          key={c}
          onClick={() => setCur(c)}
          style={{
            fontFamily: FONT, padding: '4px 12px', borderRadius: 6, border: 'none',
            background: cur === c ? C.surface : 'transparent',
            color: cur === c ? C.primary : C.textSoft,
            fontSize: 12, fontWeight: 500, cursor: 'pointer',
            boxShadow: cur === c ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
            transition: 'all 0.15s',
          }}
        >
          {c === 'INR' ? '₹ INR' : '$ USD'}
        </button>
      ))}
    </div>
  );
}

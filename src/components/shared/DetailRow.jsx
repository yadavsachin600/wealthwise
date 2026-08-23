import { FONT, C } from '../../utils/constants';

export function DetailRow({ label, value, sub, color }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '10px 0', borderBottom: `1px solid ${C.borderLight}` }}>
      <span style={{ fontFamily: FONT, fontSize: 13, color: C.textMid }}>{label}</span>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontFamily: FONT, fontSize: 14, fontWeight: 500, color: color || C.text }}>{value}</div>
        {sub && <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft }}>{sub}</div>}
      </div>
    </div>
  );
}

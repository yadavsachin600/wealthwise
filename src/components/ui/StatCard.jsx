import { FONT } from '../../utils/constants';
import { Card } from './Card';

export function StatCard({ label, value, sub, color, bg }) {
  return (
    <Card style={{ background: bg, border: 'none', padding: '14px 16px' }}>
      <div style={{ fontFamily: FONT, fontSize: 22, fontWeight: 600, color, letterSpacing: -0.5 }}>{value}</div>
      <div style={{ fontFamily: FONT, fontSize: 12, color, opacity: 0.8, marginTop: 3 }}>{label}</div>
      {sub && <div style={{ fontFamily: FONT, fontSize: 12, color, opacity: 0.55, marginTop: 1 }}>{sub}</div>}
    </Card>
  );
}

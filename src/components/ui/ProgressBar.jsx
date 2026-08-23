import { C } from '../../utils/constants';

export function ProgressBar({ pct, color = C.primary, height = 6 }) {
  return (
    <div style={{ background: C.surfaceAlt, borderRadius: 99, height, overflow: 'hidden' }}>
      <div style={{
        width: `${Math.min(pct, 100)}%`, height: '100%', background: color,
        borderRadius: 99, transition: 'width 0.5s ease',
      }} />
    </div>
  );
}

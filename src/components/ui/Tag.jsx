import { FONT, C } from '../../utils/constants';

export function Tag({ label, color = C.primary }) {
  return (
    <span style={{
      fontFamily: FONT, fontSize: 12, fontWeight: 500, color,
      background: color + '18', borderRadius: 5, padding: '2px 7px', whiteSpace: 'nowrap',
    }}>
      {label}
    </span>
  );
}

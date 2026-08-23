import { FONT, C } from '../../utils/constants';
import { Button } from '../ui/Button';

export function SectionHeader({ title, sub, btnLabel, onBtn }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
      <div>
        <h2 style={{ fontFamily: FONT, margin: 0, fontSize: 18, fontWeight: 600, color: C.text, letterSpacing: -0.3 }}>{title}</h2>
        {sub && <p style={{ fontFamily: FONT, margin: '3px 0 0', fontSize: 14, color: C.textSoft }}>{sub}</p>}
      </div>
      {btnLabel && <Button label={btnLabel} onClick={onBtn} />}
    </div>
  );
}

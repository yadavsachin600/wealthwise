import { FONT, C } from '../../utils/constants';
import { Button } from './Button';

export function Confirm({ message, onConfirm, onCancel }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: C.overlay, zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: C.surface, borderRadius: 14, padding: '24px 28px', maxWidth: 380, width: '100%', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
        <div style={{ fontFamily: FONT, fontSize: 15, fontWeight: 600, color: C.text, marginBottom: 8 }}>Are you sure?</div>
        <div style={{ fontFamily: FONT, fontSize: 14, color: C.textMid, marginBottom: 20 }}>{message}</div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Button label="Cancel" onClick={onCancel} variant="ghost" small />
          <Button label="Delete" onClick={onConfirm} variant="danger" small />
        </div>
      </div>
    </div>
  );
}

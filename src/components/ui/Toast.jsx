import { XCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { FONT, C } from '../../utils/constants';

export function Toast({ toasts }) {
  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {toasts.map(t => (
        <div
          key={t.id}
          style={{
            fontFamily: FONT,
            background: t.type === 'error' ? C.danger : C.text,
            color: '#fff', borderRadius: 10, padding: '11px 18px', fontSize: 14, fontWeight: 500,
            boxShadow: '0 4px 16px rgba(0,0,0,0.18)', display: 'flex', alignItems: 'center', gap: 8,
            animation: 'slideIn 0.2s ease',
          }}
        >
          {t.type === 'error' ? <XCircle size={16} /> : t.type === 'warn' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          {t.message}
        </div>
      ))}
    </div>
  );
}

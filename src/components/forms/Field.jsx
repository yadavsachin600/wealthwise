import { FONT, C } from '../../utils/constants';
import { Button } from '../ui/Button';

const inputStyle = {
  fontFamily: FONT, fontSize: 14, color: C.text, border: `1px solid ${C.border}`,
  borderRadius: 8, padding: '8px 12px', width: '100%', outline: 'none',
  background: C.surface, boxSizing: 'border-box',
};

export function Field({ label, children, hint }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontFamily: FONT, fontSize: 12, fontWeight: 500, color: C.textMid, display: 'block', marginBottom: 5 }}>{label}</label>
      {children}
      {hint && <div style={{ fontFamily: FONT, fontSize: 12, color: C.textSoft, marginTop: 3 }}>{hint}</div>}
    </div>
  );
}

export function Input(props) {
  return <input style={inputStyle} {...props} />;
}

export function Select({ children, ...props }) {
  return <select style={{ ...inputStyle, cursor: 'pointer' }} {...props}>{children}</select>;
}

export function Textarea(props) {
  return <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 72 }} {...props} />;
}

export function Row2({ children }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>{children}</div>;
}

export function FormActions({ onCancel, onDelete, submitLabel = 'Save', disabled }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, paddingTop: 16, borderTop: `1px solid ${C.border}` }}>
      <div>{onDelete && <Button label="Delete" onClick={onDelete} variant="danger" small />}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button label="Cancel" onClick={onCancel} variant="ghost" small />
        <Button label={submitLabel} type="submit" variant="primary" small disabled={disabled} />
      </div>
    </div>
  );
}

export function TH({ children, w }) {
  return (
    <th style={{ fontFamily: FONT, textAlign: 'left', padding: '0 10px 8px', fontSize: 12, color: C.textSoft, fontWeight: 500, letterSpacing: 0.3, textTransform: 'uppercase', whiteSpace: 'nowrap', width: w }}>
      {children}
    </th>
  );
}

export function TD({ children, style = {} }) {
  return (
    <td style={{ fontFamily: FONT, padding: '10px 10px', fontSize: 14, color: C.text, borderBottom: `1px solid ${C.borderLight}`, ...style }}>
      {children}
    </td>
  );
}

import { XCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import styles from './Toast.module.css';

export function Toast({ toasts }) {
  return (
    <div className={styles.container}>
      {toasts.map(t => (
        <div
          key={t.id}
          className={`${styles.toast} ${t.type === 'error' ? styles.error : t.type === 'warn' ? styles.warn : styles.default}`}
        >
          {t.type === 'error' ? <XCircle size={16} /> : t.type === 'warn' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          {t.message}
        </div>
      ))}
    </div>
  );
}

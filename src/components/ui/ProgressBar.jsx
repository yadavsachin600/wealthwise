import { C } from '../../utils/constants';
import styles from './ProgressBar.module.css';

export function ProgressBar({ pct, color = C.primary, height = 6 }) {
  return (
    <div className={styles.track} style={{ height }}>
      <div className={styles.fill} style={{ width: `${Math.min(pct, 100)}%`, background: color }} />
    </div>
  );
}

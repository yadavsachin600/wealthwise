import { C } from '../../utils/constants';
import styles from './Tag.module.css';

export function Tag({ label, color = C.primary }) {
  return (
    <span className={styles.tag} style={{ color, background: color + '18' }}>
      {label}
    </span>
  );
}

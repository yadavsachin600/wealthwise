import { Button } from '../ui/Button';
import styles from './SectionHeader.module.css';

export function SectionHeader({ title, sub, btnLabel, onBtn }) {
  return (
    <div className={styles.header}>
      <div>
        <h2 className={styles.title}>{title}</h2>
        {sub && <p className={styles.sub}>{sub}</p>}
      </div>
      {btnLabel && <Button label={btnLabel} onClick={onBtn} />}
    </div>
  );
}

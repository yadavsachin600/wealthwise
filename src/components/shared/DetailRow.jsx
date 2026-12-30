import styles from './DetailRow.module.css';

export function DetailRow({ label, value, sub, color }) {
  return (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      <div className={styles.valueWrap}>
        <div className={styles.value} style={color ? { color } : undefined}>{value}</div>
        {sub && <div className={styles.sub}>{sub}</div>}
      </div>
    </div>
  );
}

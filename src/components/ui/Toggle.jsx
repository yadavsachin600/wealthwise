import styles from './Toggle.module.css';

export function Toggle({ label, hint, checked, onChange }) {
  return (
    <div className={styles.wrapper}>
      <div>
        <div className={styles.labelText}>{label}</div>
        {hint && <div className={styles.hint}>{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={styles.track}
      >
        <span className={styles.thumb} />
      </button>
    </div>
  );
}

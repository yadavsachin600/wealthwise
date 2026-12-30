import styles from './Button.module.css';

export function Button({ label, onClick, variant = 'primary', small, type = 'button' }) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`${styles.btn} ${styles[variant]} ${small ? styles.small : styles.regular}`}
    >
      {label}
    </button>
  );
}

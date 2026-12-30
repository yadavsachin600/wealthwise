import { Button } from './Button';
import styles from './Confirm.module.css';

export function Confirm({ message, onConfirm, onCancel }) {
  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <div className={styles.heading}>Are you sure?</div>
        <div className={styles.message}>{message}</div>
        <div className={styles.actions}>
          <Button label="Cancel" onClick={onCancel} variant="ghost" small />
          <Button label="Delete" onClick={onConfirm} variant="danger" small />
        </div>
      </div>
    </div>
  );
}

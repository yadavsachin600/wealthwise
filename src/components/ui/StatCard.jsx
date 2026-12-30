import { Card } from './Card';
import styles from './StatCard.module.css';

export function StatCard({ label, value, sub }) {
  return (
    <Card style={{ padding: '16px 20px' }}>
      <div className={styles.label}>{label}</div>
      <div className={styles.value}>{value}</div>
      {sub && <div className={styles.sub}>{sub}</div>}
    </Card>
  );
}

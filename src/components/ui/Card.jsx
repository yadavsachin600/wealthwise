import styles from './Card.module.css';

export function Card({ children, style = {}, onClick, draggable, onDragStart, onDragOver, onDrop, onDragEnd }) {
  return (
    <div
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`${styles.card}${onClick ? ` ${styles.clickable}` : ''}`}
      style={style}
    >
      {children}
    </div>
  );
}

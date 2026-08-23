import { C } from '../../utils/constants';

export function Card({ children, style = {}, onClick, draggable, onDragStart, onDragOver, onDrop, onDragEnd }) {
  return (
    <div
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      style={{
        background: C.surface, borderRadius: 12, border: `1px solid ${C.border}`,
        padding: '16px 18px', cursor: onClick ? 'pointer' : undefined,
        transition: onClick ? 'box-shadow 0.15s' : undefined, ...style,
      }}
      onMouseEnter={e => { if (onClick) e.currentTarget.style.boxShadow = '0 2px 12px rgba(0,0,0,0.08)'; }}
      onMouseLeave={e => { if (onClick) e.currentTarget.style.boxShadow = 'none'; }}
    >
      {children}
    </div>
  );
}

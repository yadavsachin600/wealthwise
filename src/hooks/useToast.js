import { useState } from 'react';
import { uid } from '../utils/uid';

export function useToast() {
  const [toasts, setToasts] = useState([]);

  const push = (message, type = 'success') => {
    const id = uid();
    setToasts(t => [...t, { id, message, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3000);
  };

  return { toasts, push };
}

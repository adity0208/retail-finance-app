import { useState, useCallback } from 'react';

/**
 * useToast — lightweight non-blocking notification system.
 * Replaces all browser alert() / confirm() dialogs in the POS UI.
 *
 * @returns {{ toasts: Array, showToast: function }}
 *
 * Usage:
 *   const { toasts, showToast } = useToast();
 *   showToast('Sale complete!', 'success');   // type: success | error | warn | info
 */
export function useToast() {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random(); // unique even if called in the same ms
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  return { toasts, showToast };
}

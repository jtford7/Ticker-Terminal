import { useEffect, useRef, useState } from 'react';

// Tracks whether `value` just ticked up or down, and a `tickId` that bumps
// on every change. Pass `tickId` as the flashed element's React `key` --
// forcing a fresh DOM node makes its CSS flash animation restart cleanly on
// every tick without any manual add/remove-class bookkeeping.
export function useFlashOnChange(value) {
  const prevRef = useRef(value);
  const [state, setState] = useState({ direction: null, tickId: 0 });

  useEffect(() => {
    if (value == null || prevRef.current == null || value === prevRef.current) {
      prevRef.current = value;
      return;
    }
    const direction = value > prevRef.current ? 'up' : 'down';
    prevRef.current = value;
    setState((s) => ({ direction, tickId: s.tickId + 1 }));
  }, [value]);

  return state;
}

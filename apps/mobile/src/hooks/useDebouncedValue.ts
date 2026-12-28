import { useEffect, useState } from 'react';

/** The value after it has stayed the same for `delay` milliseconds, so typing does not send a request per letter. */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

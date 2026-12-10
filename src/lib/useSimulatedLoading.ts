import { useEffect, useState } from 'react';

let hasLoadedOnce = false;

/**
 * Mimics a first network fetch so loading states can be designed and reviewed.
 * Only runs once per session; swap for real data fetching later.
 */
export function useSimulatedLoading(ms = 700): boolean {
  const [loading, setLoading] = useState(!hasLoadedOnce);
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => {
      hasLoadedOnce = true;
      setLoading(false);
    }, ms);
    return () => clearTimeout(t);
  }, [loading, ms]);
  return loading;
}

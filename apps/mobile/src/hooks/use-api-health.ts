import { useEffect, useState } from 'react';
import type { ApiHealth } from '../api/check-api-health';

export type ApiHealthState = ApiHealth | 'checking';

/** Runs the health check once per `checkHealth` and ignores answers after unmount. */
export function useApiHealth(checkHealth: () => Promise<ApiHealth>): ApiHealthState {
  const [health, setHealth] = useState<ApiHealthState>('checking');

  useEffect(() => {
    let mounted = true;
    void checkHealth().then((result) => {
      if (mounted) setHealth(result);
    });
    return () => {
      mounted = false;
    };
  }, [checkHealth]);

  return health;
}

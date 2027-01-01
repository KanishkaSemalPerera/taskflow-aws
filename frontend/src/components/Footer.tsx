import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { ApiInfo } from '../types';

/** Shows which API instance answered. Refresh to see the load balancer pick another one. */
export function Footer() {
  const [info, setInfo] = useState<ApiInfo | null>(null);

  const refresh = () => api.getInfo().then(setInfo, () => setInfo(null));

  useEffect(() => {
    api.getInfo().then(setInfo, () => setInfo(null));
  }, []);

  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-6 text-sm text-slate-600 dark:text-slate-300">
      {info ? (
        <>
          <span>Version: {info.version}</span>
          <span>Environment: {info.environment}</span>
          <span>Host: {info.hostname}</span>
        </>
      ) : (
        <span>API info unavailable</span>
      )}
      <button type="button" className="btn btn-quiet" onClick={refresh}>
        Refresh info
      </button>
    </footer>
  );
}

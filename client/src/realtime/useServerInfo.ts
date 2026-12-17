import { useEffect, useState } from 'react';
import type { ServerInfo } from '../../../shared/events';

/** Busca as informações do servidor (versão e endereços da rede local). */
export function useServerInfo(): ServerInfo | null {
  const [info, setInfo] = useState<ServerInfo | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/info', { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<ServerInfo>) : null))
      .then(setInfo)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  return info;
}

import { httpClient, type NotaApi } from './client';
import { mockStore } from './mockStore';
import type { ConnectionMode } from './types';

let activeMode: ConnectionMode = 'live';
const listeners = new Set<(mode: ConnectionMode) => void>();

export function getConnectionMode(): ConnectionMode {
  return activeMode;
}

export function setConnectionMode(mode: ConnectionMode) {
  if (activeMode !== mode) {
    activeMode = mode;
    listeners.forEach((fn) => fn(mode));
  }
}

export function onConnectionModeChange(fn: (mode: ConnectionMode) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getApi(): NotaApi {
  return activeMode === 'live' ? httpClient : mockStore;
}

/**
 * Backend'e demo girişi ile bağlanmayı dener.
 * Sunucu çalışmıyorsa kullanıcı deneyimi bozulmadan otomatik olarak mock moda geçer.
 */
export async function bootstrapSession(): Promise<{
  mode: ConnectionMode;
  userId: number;
  name: string;
}> {
  try {
    const login = await httpClient.demoLogin();
    setConnectionMode('live');
    return { mode: 'live', userId: login.userId, name: login.name };
  } catch {
    setConnectionMode('mock');
    const login = await mockStore.demoLogin();
    return { mode: 'mock', userId: login.userId, name: login.name };
  }
}

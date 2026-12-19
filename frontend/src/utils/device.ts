import { uuid } from './uuid';
import type { PaperDisplaySettings, ToolSettings } from '../api/types';

const DEVICE_ID_KEY = 'nota:deviceId';
const TOOL_SETTINGS_KEY = 'nota:toolSettings';
const PAPER_SETTINGS_KEY = 'nota:paperSettings';
const SESSION_USER_KEY = 'nota:sessionUser';

export interface StoredSessionUser {
  displayName: string;
  loggedInAt: string;
}

export function loadSessionUser(): StoredSessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSessionUser>;
    if (!parsed.displayName || typeof parsed.displayName !== 'string') return null;
    return {
      displayName: parsed.displayName,
      loggedInAt: parsed.loggedInAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveSessionUser(displayName: string): StoredSessionUser {
  const session: StoredSessionUser = {
    displayName: displayName.trim() || 'Guest',
    loggedInAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(SESSION_USER_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
  return session;
}

export function clearSessionUser(): void {
  try {
    localStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // ignore storage errors
  }
}

export const DEFAULT_TOOL_SETTINGS: ToolSettings = {
  tool: 'PEN',
  color: '#09090B',
  width: 2.5,
  highlighterColor: '#7C5CFF',
  highlighterWidth: 16,
  fontSize: 22,
};

export const DEFAULT_PAPER_SETTINGS: PaperDisplaySettings = {
  defaultBackground: 'LINED',
  showLineNumbers: true,
  guideOpacity: 0.16,
  pdfOpacity: 1,
  pdfInvert: false,
};

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id = `web-${uuid().slice(0, 8)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `web-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function loadToolSettings(): ToolSettings {
  try {
    const raw = localStorage.getItem(TOOL_SETTINGS_KEY);
    if (!raw) return DEFAULT_TOOL_SETTINGS;
    return { ...DEFAULT_TOOL_SETTINGS, ...(JSON.parse(raw) as Partial<ToolSettings>) };
  } catch {
    return DEFAULT_TOOL_SETTINGS;
  }
}

export function saveToolSettings(settings: ToolSettings): void {
  try {
    localStorage.setItem(TOOL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadPaperSettings(): PaperDisplaySettings {
  try {
    const raw = localStorage.getItem(PAPER_SETTINGS_KEY);
    if (!raw) return DEFAULT_PAPER_SETTINGS;
    return { ...DEFAULT_PAPER_SETTINGS, ...(JSON.parse(raw) as Partial<PaperDisplaySettings>) };
  } catch {
    return DEFAULT_PAPER_SETTINGS;
  }
}

export function savePaperSettings(settings: PaperDisplaySettings): void {
  try {
    localStorage.setItem(PAPER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day === 1) return 'Yesterday';
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

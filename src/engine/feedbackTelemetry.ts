/**
 * OMARVIO Zero-Server Local Usage Stats & Direct Support Helper
 * Runs 100% on-device with zero remote telemetry servers, zero KV bindings,
 * zero user profiling, and zero third-party analytics.
 */

import { OMARVIO_APP_VERSION } from './version';

export interface LiveServerStats {
  visitorsToday: number;
  homeOpens: number;
  apkDownloads: number;
  totalFeedback: number;
  dateKey: string;
}

export type TelemetryEventType = 'visitor' | 'home_open' | 'apk_download';

const LOCAL_STATS_KEY = 'omarvio_local_telemetry_v1';

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function readLocalStats(): LiveServerStats {
  const dateKey = todayDateKey();
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { visitorsToday: 1, homeOpens: 0, apkDownloads: 0, totalFeedback: 0, dateKey };
  }
  try {
    const raw = localStorage.getItem(LOCAL_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LiveServerStats>;
      if (parsed && parsed.dateKey === dateKey) {
        return {
          visitorsToday: Math.max(1, Number(parsed.visitorsToday || 1)),
          homeOpens: Math.max(0, Number(parsed.homeOpens || 0)),
          apkDownloads: Math.max(0, Number(parsed.apkDownloads || 0)),
          totalFeedback: Math.max(0, Number(parsed.totalFeedback || 0)),
          dateKey,
        };
      }
    }
  } catch {}
  return { visitorsToday: 1, homeOpens: 0, apkDownloads: 0, totalFeedback: 0, dateKey };
}

function writeLocalStats(stats: LiveServerStats): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(stats));
  } catch {}
}

export async function fetchLiveServerStats(): Promise<LiveServerStats | null> {
  return readLocalStats();
}

export async function recordTelemetryEvent(
  eventType: TelemetryEventType,
  _targetId?: string
): Promise<boolean> {
  try {
    const stats = readLocalStats();
    if (eventType === 'home_open') stats.homeOpens += 1;
    else if (eventType === 'apk_download') stats.apkDownloads += 1;
    writeLocalStats(stats);
    return true;
  } catch {
    return false;
  }
}

export async function submitFeedbackToServer(payload: {
  category: string;
  rating: number;
  message: string;
  contact?: string;
  platform?: string;
  appVersion?: string;
}): Promise<{ ok: boolean; error?: string; mode: 'local-mailto' }> {
  const message = String(payload.message || '').trim().slice(0, 1500);
  if (!message) {
    return { ok: false, error: 'Feedback message is empty', mode: 'local-mailto' };
  }
  const stats = readLocalStats();
  stats.totalFeedback += 1;
  writeLocalStats(stats);

  // Store only on user's own device (Zero-Server); UI opens direct GitHub Issues / Mailto
  const _appVer = String(payload.appVersion || OMARVIO_APP_VERSION).slice(0, 24);
  void _appVer;
  return { ok: true, mode: 'local-mailto' };
}

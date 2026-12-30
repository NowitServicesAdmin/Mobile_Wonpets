import { API_URL } from './env';

/** Served by the backend: GET /api/app-version. Change it there, no new app build needed. */
export type PlatformConfig = { minimumVersion: string; latestVersion: string; storeUrl: string };
export type RemoteConfig = {
  maintenance: { enabled: boolean; message: string };
  ios: PlatformConfig;
  android: PlatformConfig;
  google: { webClientId: string };
};

let last: RemoteConfig | null = null;

/** HTTP status of a GET (0 when nothing answered within 8 seconds) and its body. */
export async function request(url: string): Promise<{ status: number; body: any }> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8000);
  try {
    const res = await fetch(url, { signal: abort.signal, cache: 'no-store' });
    const body = res.ok ? await res.json().catch(() => null) : null;
    return { status: res.status, body };
  } catch {
    return { status: 0, body: null };
  } finally {
    clearTimeout(timer);
  }
}

/** `config` is the newest one received, so a failed call keeps the previous values. */
export async function fetchAppConfig(): Promise<{ status: number; config: RemoteConfig | null }> {
  const { status, body } = await request(`${API_URL}/app-version`);
  if (body?.maintenance && body?.ios && body?.android && body?.google) last = body as RemoteConfig;
  return { status, config: last };
}

export async function getGoogleWebClientId(): Promise<string> {
  const config = last ?? (await fetchAppConfig()).config;
  if (!config) throw new Error('Could not reach the server. Please try again.');
  if (!config.google.webClientId) throw new Error('Google sign-in is not configured yet.');
  return config.google.webClientId;
}

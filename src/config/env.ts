import { Platform } from 'react-native';
import { WEB_URL as APP_WEB_URL } from '../constants/applinks';

const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:5000/api' : 'http://localhost:5000/api';

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_URL = (configuredUrl || fallback).replace(/\/+$/, '');

console.log('[API CONFIG]', {
  platform: Platform.OS,
  envUrl: process.env.EXPO_PUBLIC_API_URL,
  finalApiUrl: API_URL,
});
/** Origin of the backend (for relative image paths such as /uploads/x.png). */
export const API_ORIGIN = API_URL.replace(/\/api$/, '');

/** OPTIONAL. The Settings > Language switcher works without it (same free Google Translate the web widget uses). Set a Cloud Translation v2 key only if you want the official, billed API. */
export const TRANSLATE_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_TRANSLATE_API_KEY?.trim() || '';

/** Self-hosted Jitsi server used for video consultations (same one the web app uses). */
export const JITSI_DOMAIN = (process.env.EXPO_PUBLIC_JITSI_DOMAIN?.trim() || 'meet.nowitservices.com').replace(/^https?:\/\//, '').replace(/\/+$/, '');
/** Room name is shared with the web app, so the vet (web) and the owner (mobile) land in the same call. */
export const jitsiRoomFor = (appointmentId: string) => `wonpet-${appointmentId}`;

/** Deployed web app, used for the pet QR profile links. Set WEB_URL in applinks.ts. */
export const WEB_URL = APP_WEB_URL.trim().replace(/\/+$/, '');
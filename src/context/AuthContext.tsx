import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiUser, Session, authService } from '../services/auth.service';
import { setUnauthorizedHandler, tokenStore } from '../services/api';
import { AppRole, fromApiRole, mapUser, toApiGender } from '../services/mappers';
import { forgetRemembered } from '../hooks/useRememberedState';
import { settingsService } from '../services/settings.service';
import { detectRegion, resetRegion, setRates, setRegion } from '../utils/region';

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  gender: 'male' | 'female' | 'other';
  role: AppRole;
  /** Saved as the account "address" on the backend. */
  location: string;
  profileImage?: string;
  createdAt?: string;
  isSubscribed?: boolean;
  subscriptionPlan?: string;
  /** region settings - prices are shown in `currency` (stored in INR) */
  country?: string;
  timeZone?: string;
  currency?: string;
  regionSource?: 'auto' | 'manual';
};
type SessionResult = { ok: true } | { ok: false; message: string };
type Ctx = {
  loading: boolean;
  onboarded: boolean;
  user: User | null;
  finishOnboarding: () => Promise<void>;
  /** Call with the token + user returned by verify-otp / register / google login. */
  startSession: (s: Session) => Promise<SessionResult>;
  updateProfile: (patch: { name: string; gender?: User['gender']; location?: string; imageUri?: string; /** added once, only while the account has none (same rule as the web) */ email?: string; phone?: string }) => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Save country / time zone / currency (Settings > Profile). `manual: false` switches back to automatic detection. */
  saveRegion: (r: { country: string; timeZone: string; currency: string } | null, manual: boolean) => Promise<void>;
  signOut: () => Promise<void>;
};

const KEY_ONB = 'wonpet:onboarded';
const KEY_USER = 'wonpet:user';
const AuthContext = createContext<Ctx>({} as Ctx);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [onboarded, setOnboarded] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const autoRegionSent = useRef(false); // one automatic region update per session

  const persist = async (u: User | null) => {
    // prices and money everywhere follow the signed-in user's region
    if (u) setRegion({ country: u.country, timeZone: u.timeZone, currency: u.currency });
    else resetRegion();
    setUser(u);
    if (u) await AsyncStorage.setItem(KEY_USER, JSON.stringify(u));
    else await AsyncStorage.removeItem(KEY_USER);
  };

  const signOut = useCallback(async () => {
    autoRegionSent.current = false;
    await tokenStore.clear();
    forgetRemembered(); // remembered Store / Resell filters belong to the signed-out user
    // Logging out returns to the landing (onboarding) screens, not straight to Sign in / Sign up.
    await AsyncStorage.removeItem(KEY_ONB);
    setOnboarded(false);
    await persist(null);
  }, []);

  useEffect(() => {
    // any request answered with 401 (expired / revoked token) ends the session
    setUnauthorizedHandler(() => {
      persist(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    (async () => {
      const [o, u, token] = await Promise.all([AsyncStorage.getItem(KEY_ONB), AsyncStorage.getItem(KEY_USER), tokenStore.load()]);
      setOnboarded(o === '1');
      // a cached user without a token is useless
      if (u && token) setUser(JSON.parse(u));
      else if (u) await AsyncStorage.removeItem(KEY_USER);
      setTimeout(() => setLoading(false), 1400); // keep splash visible briefly

      // refresh the profile in the background; a 401 here signs the user out through the handler above
      if (token) {
        try {
          await persist(mapUser(await authService.getProfile()));
        } catch {
          /* offline - keep the cached profile */
        }
      }
    })();
  }, []);

  // exchange rates for showing INR prices in the user's currency (public route; the server caches them for 12 hours)
  useEffect(() => {
    settingsService.currencyRates().then(setRates).catch(() => { /* keep INR */ });
  }, []);

  // like the web, keep the region in step with where the user is (from the phone's time zone);
  // the server ignores this once the user picked their own values in Settings
  useEffect(() => {
    if (!user || autoRegionSent.current || user.regionSource === 'manual') return;
    autoRegionSent.current = true;
    const detected = detectRegion();
    if (!detected || (detected.country === user.country && detected.timeZone === user.timeZone && detected.currency === user.currency)) return;
    settingsService.saveRegion({ ...detected, source: 'auto' })
      .then(({ applied, region }) => { if (applied && region && userRef.current) persist({ ...userRef.current, ...region }); })
      .catch(() => { /* try again next start */ });
  }, [user]);

  const saveRegion: Ctx['saveRegion'] = async (r, manual) => {
    const payload = manual && r ? { ...r, source: 'manual' as const } : { ...(detectRegion() || {}), source: 'auto' as const, reset: true };
    const { region } = await settingsService.saveRegion(payload);
    if (region && userRef.current) await persist({ ...userRef.current, ...region });
  };

  const finishOnboarding = async () => {
    await AsyncStorage.setItem(KEY_ONB, '1');
    setOnboarded(true);
  };

  const startSession: Ctx['startSession'] = async ({ token, user: api }: Session) => {
    // pet owners, doctors and store managers have an app; admins use the web portal
    const role = fromApiRole(api.role);
    if (role !== 'user' && role !== 'doctor' && role !== 'store_manager') {
      return { ok: false, message: 'This app is for pet owners, doctors and store managers. Please use the WON PET web portal for this account.' };
    }
    await tokenStore.set(token);
    await persist(mapUser(api as ApiUser));
    return { ok: true };
  };

  const refreshUser = async () => {
    try {
      await persist(mapUser(await authService.getProfile()));
    } catch {
      /* ignore */
    }
  };

  const updateProfile: Ctx['updateProfile'] = async (patch) => {
    const cur = userRef.current;
    const updated = await authService.updateProfile({
      name: patch.name,
      gender: patch.gender ? toApiGender(patch.gender) : undefined,
      address: patch.location,
      imageUri: patch.imageUri,
      email: patch.email,
      phone: patch.phone,
    });
    await persist({ ...(cur as User), ...mapUser(updated) });
  };

  return (
    <AuthContext.Provider value={{ loading, onboarded, user, finishOnboarding, startSession, updateProfile, refreshUser, saveRegion, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
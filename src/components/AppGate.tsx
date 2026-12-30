import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Text, View } from 'react-native';
import { AppModal } from './AppFrame';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './ui';
import { colors } from '../theme';
import { APP_VERSION } from '../config/version';
import { fetchAppConfig, request, RemoteConfig } from '../config/appStatus';
import { updateKind } from '../utils/version';

type Connection = 'ok' | 'offline' | 'maintenance';

async function checkConnection(): Promise<{ connection: Connection; config: RemoteConfig | null }> {
  const { status, config } = await fetchAppConfig();
  // any other answer (even 404 or 429) means our server is up
  if (status && ![502, 503, 504].includes(status)) {
    return { connection: config?.maintenance.enabled ? 'maintenance' : 'ok', config };
  }
  if (status) return { connection: 'maintenance', config };
  // our server is silent: ask a neutral address whether the internet works at all
  const internet = (await request('https://clients3.google.com/generate_204')).status;
  return { connection: internet ? 'maintenance' : 'offline', config };
}

/** Full-screen blocker for no internet, maintenance and app updates. The app stays mounted underneath. */
export default function AppGate() {
  const [connection, setConnection] = useState<Connection>('ok');
  const [config, setConfig] = useState<RemoteConfig | null>(null);
  const [checking, setChecking] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const busy = useRef(false);

  const check = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    let next = await checkConnection();
    // one retry, so a single dropped request does not block the app
    if (next.connection !== 'ok') next = await checkConnection();
    setConnection(next.connection);
    setConfig(next.config);
    setChecking(false);
    busy.current = false;
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => sub.remove();
  }, [check]);

  // poll faster while blocked so the app comes back by itself
  useEffect(() => {
    const id = setInterval(() => { if (AppState.currentState === 'active') check(); }, connection === 'ok' ? 30000 : 8000);
    return () => clearInterval(id);
  }, [check, connection]);

  const store = Platform.OS === 'ios' ? config?.ios : config?.android;
  const update = store ? updateKind(APP_VERSION, store.minimumVersion, store.latestVersion) : null;
  const screen = connection !== 'ok' ? connection : update === 'force' || (update === 'optional' && !skipped) ? update : null;
  if (!screen) return null;

  const content = {
    offline: { icon: 'cloud-offline-outline', title: 'No Internet Connection', body: 'Check your Wi-Fi or mobile data. We will reconnect automatically.' },
    maintenance: { icon: 'construct-outline', title: 'Under Maintenance', body: config?.maintenance.message || 'We are making Won Pet Pro better. Please check back in a little while.' },
    force: { icon: 'cloud-download-outline', title: 'Update Required', body: 'This version is no longer supported. Update the app to continue.' },
    optional: { icon: 'sparkles-outline', title: 'Update Available', body: 'A newer version of the app is ready with improvements and fixes.' },
  } as const;
  const { icon, title, body } = content[screen];
  const isUpdate = screen === 'force' || screen === 'optional';

  return (
    // no-op onRequestClose: the Android back button must not dismiss the blocker
    <AppModal visible animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View className="flex-1 items-center justify-center px-8" style={{ backgroundColor: colors.bg }}>
        <View className="w-28 h-28 rounded-full items-center justify-center" style={{ backgroundColor: colors.primarySoft }}>
          <Ionicons name={icon} size={56} color={colors.primary} />
        </View>
        <Text className="mt-6 text-2xl font-bold text-center" style={{ color: colors.text }}>{title}</Text>
        <Text className="mt-2 text-base text-center" style={{ color: colors.muted }}>{body}</Text>
        {isUpdate && (
          <Text noTranslate className="mt-3 text-sm" style={{ color: colors.muted }}>
            {`v${APP_VERSION} → v${store?.latestVersion}`}
          </Text>
        )}
        <View className="w-full mt-8 gap-3">
          {isUpdate ? (
            <Button title="Update Now" onPress={() => { Linking.openURL(store?.storeUrl ?? '').catch(() => {}); }} />
          ) : (
            <Button title={checking ? 'Checking…' : 'Try Again'} onPress={check} disabled={checking} />
          )}
          {screen === 'optional' && <Button title="Later" variant="outline" onPress={() => setSkipped(true)} />}
        </View>
      </View>
    </AppModal>
  );
}
import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { settingsService, type ProfileCompletion } from '../services/settings.service';

/** Profile completion from the backend (same numbers as the web). Re-checked every time the screen comes into focus,
 *  so it updates right after the user saves something in their profile and comes back. */
export function useProfileCompletion() {
  const [data, setData] = useState<ProfileCompletion | null>(null);

  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      setData(await settingsService.completion());
    } catch {
      // keep whatever we last had; the locked screen offers a retry when there is nothing yet
      setFailed(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  return { data, failed, refresh };
}
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { Button, T, cn } from '../ui';
import CustomDropdown from '../CustomDropdown';
import { WonPetsAlert } from '../WonPetsAlert';
import { errorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_REGION, countryOptions, currencyOptions, defaultsForCountry, formatMoney, hasRate, timeZoneOptions } from '../../utils/region';

/** Settings > Profile > Region, time & currency. Same fields and rules as the web Profile section. */
export default function RegionSection() {
  const { user, saveRegion } = useAuth();
  const saved = {
    country: user?.country || DEFAULT_REGION.country,
    timeZone: user?.timeZone || DEFAULT_REGION.timeZone,
    currency: user?.currency || DEFAULT_REGION.currency,
  };
  const [country, setCountry] = useState(saved.country);
  const [timeZone, setTimeZone] = useState(saved.timeZone);
  const [currency, setCurrency] = useState(saved.currency);
  const [saving, setSaving] = useState(false);

  // a saved change (or the automatic update) refreshes the form
  useEffect(() => {
    setCountry(saved.country);
    setTimeZone(saved.timeZone);
    setCurrency(saved.currency);
  }, [saved.country, saved.timeZone, saved.currency]);

  const countries = useMemo(() => countryOptions(), []);
  const currencies = useMemo(() => currencyOptions(), []);
  const zones = useMemo(() => timeZoneOptions(timeZone), [timeZone]);
  const isManual = user?.regionSource === 'manual';
  const changed = country !== saved.country || timeZone !== saved.timeZone || currency !== saved.currency;

  const pickCountry = (c: string) => {
    setCountry(c);
    const next = defaultsForCountry(c);
    setCurrency(next.currency);
    setTimeZone(next.timeZone);
  };

  const save = async () => {
    if (!changed || saving) return;
    try {
      setSaving(true);
      await saveRegion({ country, timeZone, currency }, true);
      await WonPetsAlert.success('Region Updated', 'Your country, time zone and currency have been saved.');
    } catch (e) {
      WonPetsAlert.error('Update Failed', errorMessage(e, 'Could not save your region.'));
    } finally {
      setSaving(false);
    }
  };

  const useAutomatic = async () => {
    if (saving) return;
    try {
      setSaving(true);
      await saveRegion(null, false);
      await WonPetsAlert.success('Automatic Region On', 'Your region now follows your location.');
    } catch (e) {
      WonPetsAlert.error('Update Failed', errorMessage(e, 'Could not switch to automatic region.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-1.5 self-start bg-cream border border-line rounded-full px-3 py-1">
        <Ionicons name={isManual ? 'hand-left-outline' : 'locate-outline'} size={12} color={colors.muted} />
        <Text className="text-xs font-semibold text-muted">{isManual ? 'Set by you' : 'Detected from your location'}</Text>
      </View>

      <View className="gap-1.5">
        <Text className="text-sm font-semibold text-ink pl-1">Country</Text>
        <CustomDropdown title="Country" value={country} onChange={pickCountry} options={countries} placeholder="Select country" />
      </View>
      <View className="gap-1.5">
        <Text className="text-sm font-semibold text-ink pl-1">Time zone</Text>
        <CustomDropdown title="Time zone" value={timeZone} onChange={setTimeZone} options={zones} placeholder="Select time zone" />
      </View>
      <View className="gap-1.5">
        <Text className="text-sm font-semibold text-ink pl-1">Currency</Text>
        <CustomDropdown title="Currency" value={currency} onChange={setCurrency} options={currencies} placeholder="Select currency" />
        {!hasRate(currency) && <Text className="text-xs text-primary pl-1">No exchange rate for {currency} right now, so prices will show in ₹.</Text>}
      </View>

      <View className="rounded-2xl bg-cream border border-line p-3 flex-row gap-2">
        <Ionicons name="information-circle-outline" size={16} color={colors.muted} />
        <Text className={cn(T.body, 'flex-1 text-xs')}>
          Prices are listed in ₹ and shown in your currency using current exchange rates; payments are still charged in ₹. For example ₹1,000 shows as {formatMoney(1000, currency)}.
        </Text>
      </View>

      <View className="flex-row items-center gap-3">
        {isManual && (
          <Pressable onPress={useAutomatic} disabled={saving} accessibilityRole="button" className={cn('flex-1 items-center justify-center rounded-2xl py-3 border border-line bg-white active:bg-cream', saving && 'opacity-50')}>
            <Text className="text-[14px] font-bold text-ink">Use my location</Text>
          </Pressable>
        )}
        <View className="flex-1">
          <Button disabled={!changed || saving} title={saving ? 'Saving…' : 'Save Region'} onPress={save} />
        </View>
      </View>
    </View>
  );
}

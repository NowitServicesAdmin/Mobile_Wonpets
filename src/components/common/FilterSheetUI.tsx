import React, { createContext, useContext, useRef, useState } from 'react';
import { KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { AppModal } from '../AppFrame';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme';
import { cn } from '../ui';
import { formatMoney } from '../../utils/region';

/* The building blocks shared by the Store and Resell filter sheets. */

const lift = { elevation: 2, shadowColor: '#9A3412', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } };
const glow = { elevation: 5, shadowColor: '#EA580C', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } };

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Lets the slider stop the sheet from scrolling while a handle is being dragged. */
const ScrollLock = createContext<(locked: boolean) => void>(() => {});

export function FilterSheetShell({ visible, count, onClose, onReset, onApply, children }: {
  visible: boolean; count: number; onClose: () => void; onReset: () => void; onApply: () => void; children: React.ReactNode;
}) {
  const [locked, setLocked] = useState(false);
  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/45">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close filters" />
        <View className="bg-cream rounded-t-[28px] max-h-[90%]">
          <View className="items-center pt-2.5"><View className="w-11 h-1.5 rounded-full bg-orange-200" /></View>
          <View className="flex-row items-center gap-3 px-4 pt-2 pb-2.5 border-b border-orange-100">
            <View className="w-9 h-9 rounded-xl bg-primary items-center justify-center"><Ionicons name="options" size={17} color="#fff" /></View>
            <View className="flex-1">
              <Text className="text-[17px] font-black text-ink">Filter & sort</Text>
              <Text className={cn('text-[12px] font-semibold', count ? 'text-primary' : 'text-muted')}>{count ? `${count} applied` : 'Showing everything'}</Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" className="w-8 h-8 rounded-full bg-white border border-line items-center justify-center">
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView scrollEnabled={!locked} contentContainerClassName="px-3.5 py-3 gap-2" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <ScrollLock.Provider value={setLocked}>{children}</ScrollLock.Provider>
          </ScrollView>

          <View className="flex-row gap-3 px-3.5 pt-2.5 pb-5 bg-white border-t border-line">
            <Pressable onPress={onReset} accessibilityRole="button" className="flex-1 py-2.5 rounded-xl border border-orange-200 bg-orange-50 items-center active:opacity-80">
              <Text className="font-bold text-primary text-[14px]">Reset</Text>
            </Pressable>
            <Pressable onPress={onApply} accessibilityRole="button" style={[glow, { flex: 2 }]} className="py-2.5 rounded-xl bg-primary flex-row gap-2 items-center justify-center active:opacity-80">
              <Ionicons name="checkmark-circle" size={18} color="#fff" />
              <Text className="font-extrabold text-white text-[14px]">Apply filters</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </AppModal>
  );
}

/** A collapsible section. While closed, `hint` shows what is picked. */
export function FilterCard({ icon, title, hint, defaultOpen = false, children }: { icon: IconName; title: string; hint?: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View className="bg-white rounded-2xl border border-orange-100">
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityLabel={hint ? `${title}, ${hint}` : title} accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-2.5 px-3 py-2.5">
        <View className="w-7 h-7 rounded-lg bg-primary-soft items-center justify-center"><Ionicons name={icon} size={14} color={colors.primary} /></View>
        <Text className="text-[13.5px] font-extrabold text-ink">{title}</Text>
        <Text className="flex-1 text-right text-[11.5px] font-semibold text-primary" numberOfLines={1}>{hint}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </Pressable>
      {open && <View className="gap-2.5 px-3 pb-3 pt-0.5">{children}</View>}
    </View>
  );
}

/** One choice. `count` 0 dims it (choosing it would show nothing); `wide` makes a two-column tile. */
export function FilterPill({ label, active, onPress, count, wide }: { label: string; active: boolean; onPress: () => void; count?: number; wide?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{ width: wide ? '48.5%' : undefined, minHeight: 32, opacity: !active && count === 0 ? 0.4 : 1 }}
      className={cn('px-3 py-1 rounded-full border flex-row gap-1 items-center justify-center', active ? 'bg-primary border-primary' : 'bg-cream border-line')}
    >
      {active && <Ionicons name="checkmark" size={12} color="#fff" />}
      <Text className={cn('shrink text-[12px] font-bold text-center', active ? 'text-white' : 'text-ink')}>{label}</Text>
      {count !== undefined && <Text className={cn('text-[11px] font-semibold', active ? 'text-white' : 'text-muted')}>{count}</Text>}
    </Pressable>
  );
}

export function FilterToggle({ title, hint, value, onChange }: { title: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-1">
        <Text className="text-[12.5px] font-bold text-ink">{title}</Text>
        <Text className="text-[11px] text-muted">{hint}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={title} trackColor={{ true: colors.primary, false: '#E5DDD3' }} thumbColor="#fff" />
    </View>
  );
}

const THUMB = 24;

const PriceBox = ({ label, value, fallback, onChange }: { label: string; value: number; fallback: number; onChange: (n: number) => void }) => (
  <View className="flex-1 bg-cream border border-line rounded-xl px-3 pt-1">
    <Text className="text-[11px] font-bold text-muted">{label}</Text>
    <View className="flex-row items-center">
      <Text className="text-primary text-[13px] font-black mr-1">₹</Text>
      <TextInput className="flex-1 py-1 text-[13.5px] font-bold text-ink" placeholder={String(fallback)} placeholderTextColor={colors.muted} keyboardType="number-pad"
        accessibilityLabel={`${label} price`} value={value > 0 ? String(value) : ''} maxLength={7} onChangeText={(v) => onChange(Number(v.replace(/\D/g, '')) || 0)} />
    </View>
  </View>
);

/** Two-handle slider running from the cheapest to the costliest item listed. 0 = no limit on that side. */
export function PriceRange({ min, max, prices, onChange }: { min: number; max: number; prices: number[]; onChange: (min: number, max: number) => void }) {
  const lock = useContext(ScrollLock);
  const [width, setWidth] = useState(0);
  const track = Math.max(width - THUMB, 1);
  const floor = prices.length ? Math.floor(prices.reduce((a, b) => Math.min(a, b))) : 0;
  const ceil = prices.length ? Math.ceil(prices.reduce((a, b) => Math.max(a, b))) : 0;
  const span = Math.max(ceil - floor, 1);
  const at = (price: number) => Math.min(1, Math.max(0, (price - floor) / span));
  const lo = min > 0 ? at(min) : 0;
  const hi = max > 0 ? at(max) : 1;

  // the pan responder is created once, so it reads the latest values from here
  const live = useRef({ min, max, lo, hi, track, floor, ceil, span, onChange });
  live.current = { min, max, lo, hi, track, floor, ceil, span, onChange };
  const drag = useRef<{ start: number; thumb: 'min' | 'max' | null }>({ start: 0, thumb: null });

  const move = (thumb: 'min' | 'max', ratio: number) => {
    const v = live.current;
    const step = v.span > 5000 ? 100 : v.span > 1000 ? 10 : 1;
    const r = Math.min(1, Math.max(0, ratio));
    const price = Math.min(v.ceil, Math.max(v.floor, Math.round((v.floor + r * v.span) / step) * step));
    // a handle resting on its own end of the track means "no limit"
    if (thumb === 'min') v.onChange(r === 0 || price <= v.floor ? 0 : Math.min(price, v.max || v.ceil), v.max);
    else v.onChange(v.min, r === 1 || price >= v.ceil ? 0 : Math.max(price, v.min || v.floor));
  };

  /** Moves the grabbed handle to `px`; when both sit on one spot the drag direction picks. */
  const dragTo = (px: number, dx: number) => {
    const v = live.current;
    if (!drag.current.thumb) {
      const a = Math.abs(px - dx - v.lo * v.track);
      const b = Math.abs(px - dx - v.hi * v.track);
      drag.current.thumb = a < b ? 'min' : b < a ? 'max' : dx < 0 ? 'min' : 'max';
    }
    move(drag.current.thumb, px / v.track);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => { drag.current = { start: e.nativeEvent.locationX - THUMB / 2, thumb: null }; lock(true); },
      onPanResponderMove: (_e, g) => { if (Math.abs(g.dx) > 3) dragTo(drag.current.start + g.dx, g.dx); },
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dx) <= 3 && Math.abs(g.dy) <= 3) dragTo(drag.current.start, 0); // a tap jumps the nearer handle
        lock(false);
      },
      onPanResponderTerminate: () => lock(false),
    }),
  ).current;

  if (!prices.length) return <Text className="text-[13px] text-muted">No prices to filter yet.</Text>;

  return (
    <View className="gap-3">
      <Text className="text-[16px] font-black text-ink">{formatMoney(min || floor)} – {formatMoney(max || ceil)}</Text>
      {ceil > floor && (
        <View>
          <View {...pan.panHandlers} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: 34 }}>
            {/* the children ignore touches so that locationX is always measured from the slider itself */}
            <View pointerEvents="none" style={{ flex: 1 }}>
              <View className="absolute rounded-full bg-orange-100" style={{ left: THUMB / 2, right: THUMB / 2, top: 14, height: 5 }} />
              <View className="absolute rounded-full bg-primary" style={{ left: THUMB / 2 + lo * track, width: Math.max((hi - lo) * track, 0), top: 14, height: 5 }} />
              {([['min', lo], ['max', hi]] as const).map(([thumb, r]) => (
                <View
                  key={thumb}
                  accessible
                  accessibilityRole="adjustable"
                  accessibilityLabel={thumb === 'min' ? 'Lowest price' : 'Highest price'}
                  accessibilityValue={{ text: formatMoney(thumb === 'min' ? min || floor : max || ceil) }}
                  accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                  onAccessibilityAction={(e) => move(thumb, r + (e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))}
                  className="absolute bg-white border-primary"
                  style={[glow, { left: r * track, top: 4.5, width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 6 }]}
                />
              ))}
            </View>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-[11px] font-semibold text-muted">Lowest {formatMoney(floor)}</Text>
            <Text className="text-[11px] font-semibold text-muted">Highest {formatMoney(ceil)}</Text>
          </View>
        </View>
      )}
      <View className="flex-row gap-3">
        <PriceBox label="Minimum" value={min} fallback={floor} onChange={(v) => onChange(v, max)} />
        <PriceBox label="Maximum" value={max} fallback={ceil} onChange={(v) => onChange(min, v)} />
      </View>
    </View>
  );
}
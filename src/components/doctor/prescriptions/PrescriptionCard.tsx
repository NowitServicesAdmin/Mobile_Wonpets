import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type Medicine = {
  name: string; dosage?: string; frequency?: string; duration?: string; notes?: string;
  startDate?: string; reminderTimes?: string[];
};
export type Prescription = {
  _id: string; prescriptionId?: string; appointmentId?: string;
  pet?: string; breed?: string; owner?: string; phone?: string;
  diagnosis?: string; symptoms?: string; instructions?: string;
  medicines?: Medicine[]; followUpDate?: string; status?: string; createdAt?: string;
};

export const fmtDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

export function StatusBadge({ status }: { status?: string }) {
  const followUp = status === 'Follow Up';
  return (
    <View className={`rounded-full px-2.5 py-1 ${followUp ? 'bg-purple-100' : 'bg-orange-100'}`}>
      <Text className={`text-[11px] font-bold ${followUp ? 'text-purple-600' : 'text-orange-600'}`}>{status ?? 'Completed'}</Text>
    </View>
  );
}

export default function PrescriptionCard({ item, onView, onEdit, onDelete }: {
  item: Prescription; onView: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const meds = item.medicines?.length ?? 0;
  return (
    <View className="bg-white rounded-2xl border border-orange-100 overflow-hidden">
      <Pressable onPress={onView} accessibilityRole="button" className="p-3.5 gap-2 active:bg-orange-50">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-2">
            <Text className="text-[16px] font-extrabold text-slate-900" numberOfLines={1}>{item.pet ?? 'Patient'}</Text>
            <Text className="text-[12px] text-gray-500" numberOfLines={1}>
              {item.owner ?? ''}{item.breed ? ` · ${item.breed}` : ''}
            </Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        <View className="bg-orange-50 rounded-xl px-3 py-2">
          <Text className="text-[11px] text-gray-500">Diagnosis</Text>
          <Text className="text-[13px] font-semibold text-slate-800" numberOfLines={2}>{item.diagnosis || '-'}</Text>
        </View>

        <View className="flex-row items-center gap-4">
          <View className="flex-row items-center gap-1">
            <Ionicons name="medkit-outline" size={14} color="#9333EA" />
            <Text className="text-[12px] text-slate-700">{meds} medicine{meds === 1 ? '' : 's'}</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Ionicons name="calendar-outline" size={14} color="#F97316" />
            <Text className="text-[12px] text-slate-700">{fmtDate(item.createdAt)}</Text>
          </View>
          {!!item.followUpDate && (
            <View className="flex-row items-center gap-1">
              <Ionicons name="time-outline" size={14} color="#2563EB" />
              <Text className="text-[12px] text-slate-700">{fmtDate(item.followUpDate)}</Text>
            </View>
          )}
        </View>
      </Pressable>

      <View className="flex-row gap-2 px-3.5 py-2.5 border-t border-orange-100 bg-orange-50/40">
        <Pressable onPress={onView} className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2 bg-primary-soft active:opacity-80">
          <Ionicons name="eye-outline" size={15} color="#F97316" /><Text className="text-[13px] font-bold text-primary">View</Text>
        </Pressable>
        <Pressable onPress={onEdit} className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2 bg-primary active:opacity-80">
          <Ionicons name="create-outline" size={15} color="#fff" /><Text className="text-[13px] font-bold text-white">Edit</Text>
        </Pressable>
        <Pressable onPress={onDelete} accessibilityLabel="Delete prescription" className="w-10 items-center justify-center rounded-xl bg-red-soft active:opacity-80">
          <Ionicons name="trash-outline" size={16} color="#DC2626" />
        </Pressable>
      </View>
    </View>
  );
}
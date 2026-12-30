import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AppModal } from '../../AppFrame';
import { Ionicons } from '@expo/vector-icons';
import { fmtDate, Prescription, StatusBadge } from './PrescriptionCard';

const Row = ({ k, v }: { k: string; v?: React.ReactNode }) => (
  <View className="flex-row justify-between gap-3">
    <Text className="text-[13px] text-gray-500">{k}</Text>
    <Text className="text-[13px] font-semibold text-slate-800 flex-shrink text-right">{v || '-'}</Text>
  </View>
);

const Section = ({ icon, color, title, children }: { icon: any; color: string; title: string; children: React.ReactNode }) => (
  <View className="bg-white border border-orange-100 rounded-xl p-3.5 gap-2.5">
    <View className="flex-row items-center gap-2.5">
      <Ionicons name={icon} size={17} color={color} />
      <Text className="font-bold text-slate-800">{title}</Text>
    </View>
    {children}
  </View>
);

export default function PrescriptionDetailSheet({ visible, prescription: p, onClose, onEdit }: {
  visible: boolean; prescription: Prescription | null; onClose: () => void; onEdit: (p: Prescription) => void;
}) {
  if (!p) return null;
  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40">
        <View className="bg-[#FFF9F4] rounded-t-3xl max-h-[90%]">
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-orange-200">
            <View>
              <Text className="text-lg font-bold text-slate-900">Prescription Details</Text>
              <Text className="text-xs text-gray-500">View complete prescription information</Text>
            </View>
            <Pressable onPress={onClose} accessibilityLabel="Close" className="w-9 h-9 rounded-lg bg-white border border-orange-200 items-center justify-center">
              <Ionicons name="close" size={20} color="#475569" />
            </Pressable>
          </View>

          <ScrollView contentContainerClassName="p-4 gap-3" showsVerticalScrollIndicator={false}>
            <View className="bg-orange-500 rounded-xl p-3.5">
              <Text className="text-white text-lg font-bold">{p.pet}</Text>
              {!!p.breed && <Text className="text-orange-100">{p.breed}</Text>}
              <Text className="text-orange-100 text-sm mt-2">{p.owner}</Text>
            </View>

            <Section icon="document-text-outline" color="#F97316" title="Prescription Information">
              <Row k="Prescription ID" v={p.prescriptionId} />
              <Row k="Status" v={<StatusBadge status={p.status} />} />
              <Row k="Created On" v={fmtDate(p.createdAt)} />
              <Row k="Follow Up" v={fmtDate(p.followUpDate)} />
            </Section>

            <Section icon="person-outline" color="#2563EB" title="Owner Information">
              <Row k="Owner" v={p.owner} />
              <Row k="Phone" v={p.phone} />
            </Section>

            <Section icon="clipboard-outline" color="#F97316" title="Diagnosis">
              <View className="bg-orange-50 rounded-lg p-3"><Text className="text-slate-700 leading-5">{p.diagnosis || '-'}</Text></View>
            </Section>

            <Section icon="pulse-outline" color="#EF4444" title="Symptoms">
              <View className="bg-red-50 rounded-lg p-3"><Text className="text-slate-700 leading-5">{p.symptoms || 'No symptoms recorded.'}</Text></View>
            </Section>

            <Section icon="medkit-outline" color="#9333EA" title={`Medicines (${p.medicines?.length ?? 0})`}>
              {p.medicines?.length ? p.medicines.map((m, i) => (
                <View key={i} className="rounded-lg border border-orange-100 bg-orange-50 p-3 gap-2">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[15px] font-bold text-slate-800 flex-1" numberOfLines={1}>{m.name}</Text>
                    <View className="bg-purple-100 rounded-full px-2.5 py-1"><Text className="text-[11px] font-semibold text-purple-600">Medicine {i + 1}</Text></View>
                  </View>
                  <Row k="Dosage" v={m.dosage} />
                  <Row k="Frequency" v={m.frequency} />
                  <Row k="Duration" v={m.duration} />
                  {!!m.reminderTimes?.length && <Row k="Reminders" v={m.reminderTimes.join(', ')} />}
                  {!!m.notes && <Row k="Notes" v={m.notes} />}
                </View>
              )) : <Text className="text-center text-gray-500 py-4">No medicines added.</Text>}
            </Section>

            <Section icon="checkmark-done-outline" color="#16A34A" title="Instructions">
              <View className="bg-green-50 rounded-lg p-3"><Text className="text-slate-700 leading-5">{p.instructions || 'No additional instructions provided.'}</Text></View>
            </Section>
          </ScrollView>

          <View className="p-3.5 border-t border-orange-200">
            <Pressable onPress={() => onEdit(p)} className="py-3 rounded-xl bg-primary items-center active:opacity-80">
              <Text className="text-white font-bold">Edit Prescription</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </AppModal>
  );
}
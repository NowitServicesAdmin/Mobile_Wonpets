import React, { useState } from 'react';
import { Image, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { colors } from '../../../theme';
import { Button, Card, Chip, T } from '../../ui';
import InfoGrid from '../../common/InfoField';
import VaccinationSheet from '../VaccinationSheet';
import HistoryList from '../HistoryList';
import { WonPetsAlert, toast } from '../../WonPetsAlert';
import { errorMessage } from '../../../services/api';
import { doctorService } from '../../../services/doctor.service';
import type { HistoryEntry, MedicalRecordView, RecordAttachment, VaccinationView } from '../../../services/doctor.mappers';
import { EXAM_FILE_TYPES, examFilesError } from '../../../utils/doctorDashboard';
import { formatIsoDate } from '../../../utils/petAge';

/** Web "Vaccination" tab. */
export function VaccinationTab({ petId, items, editable, onChanged }: { petId: string; items: VaccinationView[]; editable: boolean; onChanged: () => void }) {
  const [sheet, setSheet] = useState<{ open: boolean; item: VaccinationView | null }>({ open: false, item: null });
  return (
    <View className="gap-3.5">
      <View className="flex-row items-center justify-between">
        <Text className={T.h2}>Vaccinations</Text>
        {editable && !!petId && <Button title="Add Vaccination" className="py-2 px-4" onPress={() => setSheet({ open: true, item: null })} />}
      </View>
      {items.length ? items.map((v) => (
        <Card key={v.id} className="gap-1">
          <View className="flex-row items-center justify-between gap-2">
            <Text className={T.h3 + ' flex-1'}>{v.name}{v.doseNumber ? ` · Dose ${v.doseNumber}` : ''}</Text>
            {!!v.status && <Chip label={v.status} tone={v.status === 'Completed' ? 'green' : 'yellow'} />}
            {editable && (
              <Pressable onPress={() => setSheet({ open: true, item: v })} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Edit ${v.name}`}>
                <Ionicons name="create-outline" size={18} color={colors.primary} />
              </Pressable>
            )}
          </View>
          <Text className={T.small}>Given on {formatIsoDate(v.date)}{v.nextDue ? ` · Next due ${formatIsoDate(v.nextDue)}` : ''}</Text>
        </Card>
      )) : <Card><Text className={T.body + ' text-center'}>No vaccinations recorded for this pet.</Text></Card>}
      {!!petId && <VaccinationSheet visible={sheet.open} vaccination={sheet.item} petId={petId} onClose={() => setSheet({ open: false, item: null })} onSaved={onChanged} />}
    </View>
  );
}

/** Web "Medical Record" tab: record summary, owner files, doctor files. */
export function RecordTab({ appointmentId, record, visitType, date, ownerFiles, editable, onChanged, onHistory }: {
  appointmentId: string; record: MedicalRecordView | null; visitType: string; date: string; ownerFiles: string[];
  editable: boolean; onChanged: () => void; onHistory: () => void;
}) {
  const [files, setFiles] = useState<RecordAttachment[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const docFiles = files ?? record?.attachments ?? [];

  const addFiles = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: EXAM_FILE_TYPES, multiple: true, copyToCacheDirectory: true });
    if (res.canceled) return;
    const picked = res.assets.map((d) => ({ uri: d.uri, name: d.name, type: d.mimeType || 'application/octet-stream', size: d.size }));
    const err = examFilesError(docFiles.length, picked);
    if (err) return toast.error(err);
    setUploading(true);
    try { setFiles(await doctorService.uploadAttachments(appointmentId, picked)); toast.success(picked.length > 1 ? 'Files uploaded' : 'File uploaded'); onChanged(); }
    catch (e) { toast.error(errorMessage(e)); } finally { setUploading(false); }
  };
  const removeFile = async (f: RecordAttachment) => {
    if (!(await WonPetsAlert.delete('Remove file?', `${f.fileName} will be removed from this visit.`, { confirmText: 'Yes, remove' })).isConfirmed) return;
    try { setFiles(await doctorService.deleteAttachment(appointmentId, f.id)); toast.success('Attachment removed'); onChanged(); }
    catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <View className="gap-3.5">
      <Card>
        <InfoGrid items={[['Record ID', record?.recordNo || '-'], ['Visit type', record?.visitType || visitType], ['Diagnosis', record?.diagnosis || '-'], ['Visit date', date]]} />
      </Card>
      <Card className="gap-2.5">
        <Text className={T.h3}>Files shared by the owner</Text>
        {ownerFiles.length ? ownerFiles.map((u, i) => (
          <Pressable key={u + i} onPress={() => Linking.openURL(u)} accessibilityRole="link" className="flex-row items-center gap-2 py-1 active:opacity-70">
            <Ionicons name="document-attach-outline" size={18} color={colors.primary} />
            <Text className="flex-1 text-[13px] font-bold text-primary" numberOfLines={1}>{u.split('/').pop()}</Text>
          </Pressable>
        )) : <Text className={T.small}>No files uploaded.</Text>}
      </Card>
      <Card className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className={T.h3}>Added by the doctor</Text>
          {editable && <Button title={uploading ? 'Uploading…' : 'Add files'} variant="outline" className="py-2 px-4" disabled={uploading} onPress={addFiles} />}
        </View>
        {docFiles.length ? docFiles.map((f) => (
          <View key={f.id} className="flex-row items-center gap-3 rounded-2xl border border-line p-2.5">
            <Pressable onPress={() => Linking.openURL(f.fileUrl)} accessibilityRole="link" className="flex-1 flex-row items-center gap-3 active:opacity-70">
              {f.kind === 'image' ? <Image source={{ uri: f.fileUrl }} style={{ width: 40, height: 40, borderRadius: 10 }} /> : <Ionicons name="document-text-outline" size={24} color={colors.primary} />}
              <Text className="flex-1 text-[13px] font-bold text-ink" numberOfLines={1}>{f.fileName}</Text>
            </Pressable>
            {editable && (
              <Pressable onPress={() => removeFile(f)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${f.fileName}`}>
                <Ionicons name="trash-outline" size={17} color={colors.red} />
              </Pressable>
            )}
          </View>
        )) : <Text className={T.small}>No images or files added.</Text>}
      </Card>
      <Button title="Full medical history" variant="outline" onPress={onHistory} />
    </View>
  );
}

/** Web "History" tab: previous diagnoses, treatments and prescriptions. */
export function HistoryTab({ items, loading, error }: { items: HistoryEntry[]; loading: boolean; error?: string | null }) {
  return (
    <View className="gap-3.5">
      <View>
        <Text className={T.h2}>Medical History</Text>
        <Text className={T.small}>Previous diagnoses, treatments and clinical records.</Text>
      </View>
      {loading ? <Text className={T.body}>Loading history…</Text>
        : error ? <Text className={T.body}>{error}</Text>
          : !items.length ? <Card><Text className={T.body + ' text-center'}>No previous records.</Text></Card>
            : <HistoryList items={items} />}
    </View>
  );
}
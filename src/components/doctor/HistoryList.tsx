import React from 'react';
import RecordAccordion from '../common/RecordAccordion';
import type { HistoryEntry } from '../../services/doctor.mappers';
import { plainText } from '../../utils/consultation';
import { formatIsoDate } from '../../utils/petAge';

/** A patient's past records as open / close cards. */
export default function HistoryList({ items }: { items: HistoryEntry[] }) {
  return (
    <>
      {items.map((h) => (
        <RecordAccordion key={h.id} title={h.diagnosis || `${h.visitType || 'General'} Checkup`} subtitle={`Seen by ${h.doctor || 'Doctor'}`} date={h.date}
          rows={[
            ['Diagnosis', h.diagnosis], ['Symptoms', h.symptoms], ['Treatment', h.treatment], ['Notes', plainText(h.notes)],
            ['Prescription', h.prescription], ['Follow up', h.followUpDate ? formatIsoDate(h.followUpDate) : 'Not Required'],
          ]} />
      ))}
    </>
  );
}
/** Pure helpers for the doctor dashboard (web pages/doctor/DoctorDashboard.jsx). */

/** "vs. previous month" etc. under the earnings numbers. */
export const compareLabel = (key?: string) =>
  key === 'week' ? 'vs. previous week'
    : key === 'year' ? 'vs. previous year'
      : key === '3months' ? 'vs. previous 3 months'
        : key === 'custom' ? 'vs. previous period'
          : 'vs. previous month';

// One thought per day, rotating automatically (same list as the web).
export const DAILY_THOUGHTS = [
  'Every calm exam begins with a calm clinician. Slow your breathing before you open the door.',
  'A thorough history solves more cases than the most expensive test.',
  'Owners forget the dosage long before they forget how you made them feel.',
  'Steady preventive care saves more lives than dramatic rescues.',
  'Write discharge notes as if the worried owner is reading them at 2 a.m.',
  'Pain is the fifth vital sign. Ask about it in every patient, every visit.',
  'A rested vet catches what a tired one misses. Protect your breaks.',
];

export const dailyThought = (now: Date = new Date()) => {
  const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
  return DAILY_THOUGHTS[dayOfYear % DAILY_THOUGHTS.length];
};

/** Which "Next Consultation" card to show: all of today's visits done, one coming up, or nothing at all. */
export function consultationState(today: { status: string }[], hasNext: boolean): 'completed' | 'upcoming' | 'none' {
  const completed = today.filter((s) => s.status === 'Completed').length;
  const pending = today.filter((s) => s.status !== 'Completed' && s.status !== 'Cancelled').length;
  return completed > 0 && pending === 0 ? 'completed' : hasNext ? 'upcoming' : 'none';
}

/* -------------------------------------------- examination files (doctor attachments) ---- */
// Same limits as the backend (middleware/examinationUpload.js, petMedicalController.js).
export const EXAM_FILE_LIMITS = { perVisit: 10, perUpload: 5, imageBytes: 5 * 1024 * 1024, fileBytes: 10 * 1024 * 1024 };
export const EXAM_FILE_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain', 'text/csv',
];

/** '' when the picked files can be uploaded next to the `existing` ones, otherwise the message to show. */
export function examFilesError(existing: number, picked: { name: string; size?: number; type?: string }[]) {
  if (!picked.length) return '';
  if (picked.length > EXAM_FILE_LIMITS.perUpload) return `You can upload up to ${EXAM_FILE_LIMITS.perUpload} files at a time.`;
  if (existing + picked.length > EXAM_FILE_LIMITS.perVisit) return `A visit can have up to ${EXAM_FILE_LIMITS.perVisit} attachments.`;
  for (const f of picked) {
    const isImage = (f.type || '').startsWith('image/');
    if (f.type && !EXAM_FILE_TYPES.includes(f.type)) return 'Only JPG, PNG, WEBP, PDF, DOC, DOCX, XLS, XLSX, TXT and CSV files are allowed.';
    if (isImage && (f.size ?? 0) > EXAM_FILE_LIMITS.imageBytes) return `${f.name} is too large. Images must be 5 MB or smaller.`;
    if (!isImage && (f.size ?? 0) > EXAM_FILE_LIMITS.fileBytes) return `${f.name} is too large. Files must be 10 MB or smaller.`;
  }
  return '';
}

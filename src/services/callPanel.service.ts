import * as apiMod from './api';

const api: any = (apiMod as any).default ?? (apiMod as any).api;

// works whether api.get() returns the axios response or already the body
const unwrap = (r: any) => (r && typeof r === 'object' && 'data' in r && 'status' in r ? r.data : r);

export const callPanelApi = {
  // doctorScheduleService
  appointment: (id: string) => api.get(`/doctor-appointments/${id}`).then(unwrap),
  generateAiNote: (id: string) => api.get(`/doctor-appointments/${id}/ai-note`).then(unwrap),
  saveNotes: (id: string, body: { aiNote: string }) => api.patch(`/doctor-appointments/${id}/notes`, body).then(unwrap),

  // doctorDBService
  history: (petId: string) => api.get(`/doctor-patients/${petId}/medical-history`).then(unwrap),

  // PrescriptionService
  getPrescription: (apptId: string) => api.get(`/doctor-prescriptions/appointment/${apptId}`).then(unwrap),
  createPrescription: (body: any) => api.post('/doctor-prescriptions', body).then(unwrap),
  updatePrescription: (id: string, body: any) => api.put(`/doctor-prescriptions/${id}`, body).then(unwrap),

  // doctorMedicalRecordService
  getRecord: (apptId: string) => api.get(`/medical-records/appointment/${apptId}`).then(unwrap),
  createRecord: (body: any) => api.post('/medical-records', body).then(unwrap),
  updateRecord: (id: string, body: any) => api.put(`/medical-records/${id}`, body).then(unwrap),
  complete: (id: string) => api.patch(`/doctor-appointments/${id}/complete`).then(unwrap),
};
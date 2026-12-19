import * as apiMod from './api';

const api: any = (apiMod as any).default ?? (apiMod as any).api;

// works whether api.get() returns the axios response or already the body
const unwrap = (r: any): any => (r && typeof r === 'object' && 'data' in r && 'status' in r ? r.data : r);

const call = (p: Promise<any>): Promise<any> => p.then(unwrap);

export const callPanelApi = {
  // doctorScheduleService
  appointment: (id: string) => call(api.get(`/doctor-appointments/${id}`)),
  generateAiNote: (id: string) => call(api.get(`/doctor-appointments/${id}/ai-note`)),
  saveNotes: (id: string, body: { aiNote: string }) => call(api.patch(`/doctor-appointments/${id}/notes`, body)),

  // doctorDBService
  history: (petId: string) => call(api.get(`/doctor-patients/${petId}/medical-history`)),

  // PrescriptionService
  getPrescription: (apptId: string) => call(api.get(`/doctor-prescriptions/appointment/${apptId}`)),
  createPrescription: (body: any) => call(api.post('/doctor-prescriptions', body)),
  updatePrescription: (id: string, body: any) => call(api.put(`/doctor-prescriptions/${id}`, body)),

  // doctorMedicalRecordService
  getRecord: (apptId: string) => call(api.get(`/medical-records/appointment/${apptId}`)),
  createRecord: (body: any) => call(api.post('/medical-records', body)),
  updateRecord: (id: string, body: any) => call(api.put(`/medical-records/${id}`, body)),
  complete: (id: string) => call(api.patch(`/doctor-appointments/${id}/complete`)),
};
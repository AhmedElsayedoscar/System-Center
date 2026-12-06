const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'حدث خطأ في الاتصال بالخادم');
  }
  return data;
}

export const api = {
  getDashboard: () => request('/dashboard'),

  getStages: () => request('/stages'),
  createStage: (name) => request('/stages', { method: 'POST', body: JSON.stringify({ name }) }),
  deleteStage: (id) => request(`/stages/${id}`, { method: 'DELETE' }),

  getGroups: () => request('/groups'),
  createGroup: (body) => request('/groups', { method: 'POST', body: JSON.stringify(body) }),
  updateGroup: (id, body) => request(`/groups/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteGroup: (id) => request(`/groups/${id}`, { method: 'DELETE' }),

  getStudents: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/students${qs ? `?${qs}` : ''}`);
  },
  getNextBarcode: () => request('/students/next-barcode'),
  createStudent: (body) => request('/students', { method: 'POST', body: JSON.stringify(body) }),
  updateStudent: (id, body) => request(`/students/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteStudent: (id) => request(`/students/${id}`, { method: 'DELETE' }),
  getStudentReport: (id) => request(`/students/${id}/report`),

  getSessions: () => request('/sessions'),
  createSession: (body) => request('/sessions', { method: 'POST', body: JSON.stringify(body) }),
  updateSessionFee: (id, session_fee, applyToExisting = false) =>
    request(`/sessions/${id}/fee`, { method: 'PATCH', body: JSON.stringify({ session_fee, applyToExisting }) }),
  toggleSessionClose: (id) => request(`/sessions/${id}/toggle-close`, { method: 'PATCH' }),
  deleteSession: (id) => request(`/sessions/${id}`, { method: 'DELETE' }),
  getSessionAttendance: (id) => request(`/sessions/${id}/attendance`),
  scanAttendance: (body) => request('/attendance/scan', { method: 'POST', body: JSON.stringify(body) }),
  deleteAttendance: (id) => request(`/attendance/${id}`, { method: 'DELETE' }),

  getDailyClosing: (date = '') => request(`/daily-closing${date ? `?date=${encodeURIComponent(date)}` : ''}`),

  getExams: () => request('/exams'),
  createExam: (body) => request('/exams', { method: 'POST', body: JSON.stringify(body) }),
  deleteExam: (id) => request(`/exams/${id}`, { method: 'DELETE' }),
  getExamResults: (id) => request(`/exams/${id}/results`),
  saveExamResult: (id, body) => request(`/exams/${id}/results`, { method: 'POST', body: JSON.stringify(body) }),

  getEvaluations: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/evaluations${qs ? `?${qs}` : ''}`);
  },
  saveEvaluation: (body) => request('/evaluations', { method: 'POST', body: JSON.stringify(body) }),

  getBackups: () => request('/backup/list'),
  createBackup: () => request('/backup/create', { method: 'POST' }),
  restoreBackup: (body) => request('/backup/restore', { method: 'POST', body: JSON.stringify(body) }),
};

import api from './axios';

export const authApi = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  refresh: () => api.post('/auth/refresh'),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  invite: (data) => api.post('/auth/invite', data),
};

export const userApi = {
  getAll: (params) => api.get('/users', { params }),
  getById: (id) => api.get(`/users/${id}`),
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  changePassword: (data) => api.put('/users/profile/password', data),
  uploadAvatar: (formData) =>
    api.put('/users/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getNotificationPreferences: () => api.get('/users/profile/notification-preferences'),
  update: (id, data) => api.put(`/users/${id}`, data),
  resetPassword: (id, data) => api.put(`/users/${id}/password`, data),
  deactivate: (id) => api.delete(`/users/${id}`),
  getAvatarUrl: (id) => `${import.meta.env.VITE_API_URL || '/api'}/users/${id}/avatar`,
};

export const boardApi = {
  getAll: (params?) => api.get('/boards', { params }),
  getById: (id) => api.get(`/boards/${id}`),
  create: (data) => api.post('/boards', data),
  update: (id, data) => api.put(`/boards/${id}`, data),
  remove: (id) => api.delete(`/boards/${id}`),
  close: (id, data) => api.post(`/boards/${id}/close`, data),
  reopen: (id) => api.post(`/boards/${id}/reopen`),
  getMembers: (id) => api.get(`/boards/${id}/members`),
  addMember: (id, data) => api.post(`/boards/${id}/members`, data),
  removeMember: (boardId, userId) => api.delete(`/boards/${boardId}/members/${userId}`),
};

export const columnApi = {
  getByBoard: (boardId) => api.get(`/columns/board/${boardId}`),
  create: (boardId, data) => api.post(`/columns/board/${boardId}`, data),
  update: (id, data) => api.put(`/columns/${id}`, data),
  reorder: (boardId, orderedIds) =>
    api.put(`/columns/board/${boardId}/reorder`, { ordered_ids: orderedIds }),
  remove: (id) => api.delete(`/columns/${id}`),
};

export const applicationApi = {
  getByBoard: (boardId) => api.get(`/applications/board/${boardId}`),
  getById: (id) => api.get(`/applications/${id}`),
  getAll: (params?) => api.get('/applications', { params }),
  getStats: (id) => api.get(`/applications/${id}/stats`),
  create: (boardId, data) => api.post(`/applications/board/${boardId}`, data),
  update: (id, data) => api.put(`/applications/${id}`, data),
  remove: (id) => api.delete(`/applications/${id}`),
  getDocuments: (id, params?) => api.get(`/applications/${id}/documents`, { params }),
  uploadDocument: (id, formData) =>
    api.post(`/applications/${id}/documents`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  downloadDocument: (id, docId) =>
    api.get(`/applications/${id}/documents/${docId}/download`, { responseType: 'blob' }),
  deleteDocument: (id, docId) => api.delete(`/applications/${id}/documents/${docId}`),
};

export const taskApi = {
  getByBoard: (boardId, params) => api.get(`/tasks/board/${boardId}`, { params }),
  getByBoardPaginated: (boardId, params) => api.get(`/tasks/board/${boardId}/list`, { params }),
  getById: (id) => api.get(`/tasks/${id}`),
  getMyTasks: (params) => api.get('/tasks/my-tasks', { params }),
  create: (boardId, data) => api.post(`/tasks/board/${boardId}`, data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  move: (id, data) => api.put(`/tasks/${id}/move`, data),
  remove: (id) => api.delete(`/tasks/${id}`),
  // Comments
  getComments: (taskId) => api.get(`/tasks/${taskId}/comments`),
  addComment: (taskId, data) => api.post(`/tasks/${taskId}/comments`, data),
  updateComment: (taskId, commentId, data) =>
    api.put(`/tasks/${taskId}/comments/${commentId}`, data),
  deleteComment: (taskId, commentId) => api.delete(`/tasks/${taskId}/comments/${commentId}`),
  // Images
  uploadImage: (taskId, formData) =>
    api.post(`/tasks/${taskId}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  downloadImage: (taskId, imageId) =>
    api.get(`/tasks/${taskId}/images/${imageId}`, { responseType: 'blob' }),
  getImageUrl: (taskId, imageId) =>
    `${import.meta.env.VITE_API_URL || '/api'}/tasks/${taskId}/images/${imageId}`,
  deleteImage: (taskId, imageId) => api.delete(`/tasks/${taskId}/images/${imageId}`),
  // Documents
  getDocuments: (taskId) => api.get(`/tasks/${taskId}/documents`),
  uploadDocument: (taskId, formData) =>
    api.post(`/tasks/${taskId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  downloadDocument: (taskId, docId) =>
    api.get(`/tasks/${taskId}/documents/${docId}/download`, { responseType: 'blob' }),
  deleteDocument: (taskId, docId) => api.delete(`/tasks/${taskId}/documents/${docId}`),
};

export const notificationApi = {
  getAll: (params) => api.get('/notifications', { params }),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
  clearAll: () => api.delete('/notifications/clear'),
};

export const adminApi = {
  getDashboard: (params?) => api.get('/admin/dashboard', { params }),
  getAuditLogs: (params) => api.get('/admin/audit-logs', { params }),
  exportAuditLogs: (params) => api.get('/admin/audit-logs/export', { params, responseType: 'blob' }),
  getAuditReports: (params) => api.get('/admin/audit-reports', { params }),
  getEmailTemplates: () => api.get('/admin/email-templates'),
  updateEmailTemplate: (id, data) => api.put(`/admin/email-templates/${id}`, data),
  sendTestEmail: (to) => api.post('/admin/email/test', { to }),
  getSettings: (key) => api.get(`/admin/settings/${key}`),
  updateSettings: (key, data) => api.put(`/admin/settings/${key}`, data),
  seedMockData: () => api.post('/admin/seed-mock-data'),
  getModules: () => api.get('/admin/modules'),
  updateModules: (data) => api.put('/admin/modules', data),
};

export const timeTrackingApi = {
  getStatus: () => api.get('/time-tracking/status'),
  clockIn: () => api.post('/time-tracking/clock-in'),
  clockOut: () => api.post('/time-tracking/clock-out'),
  getEntries: (params) => api.get('/time-tracking/entries', { params }),
  getSummary: (params) => api.get('/time-tracking/summary', { params }),
  getReport: (params) => api.get('/time-tracking/report', { params }),
  exportReport: (params) => api.get('/time-tracking/report/export', { params, responseType: 'blob' }),
  createEntry: (data) => api.post('/time-tracking/entries', data),
  updateEntry: (id, data) => api.put(`/time-tracking/entries/${id}`, data),
  deleteEntry: (id) => api.delete(`/time-tracking/entries/${id}`),
};

export const companyApi = {
  getAll: (params?) => api.get('/companies', { params }),
  getById: (id) => api.get(`/companies/${id}`),
  getStats: (id) => api.get(`/companies/${id}/stats`),
  create: (data) => api.post('/companies', data),
  update: (id, data) => api.put(`/companies/${id}`, data),
  remove: (id) => api.delete(`/companies/${id}`),
  getDocuments: (id, params?) => api.get(`/companies/${id}/documents`, { params }),
  uploadDocument: (id, formData) =>
    api.post(`/companies/${id}/documents`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  downloadDocument: (id, docId) =>
    api.get(`/companies/${id}/documents/${docId}/download`, { responseType: 'blob' }),
  deleteDocument: (id, docId) => api.delete(`/companies/${id}/documents/${docId}`),
};

export const machineApi = {
  getAll: (params) => api.get('/machines', { params }),
  getById: (id) => api.get(`/machines/${id}`),
  create: (data) => api.post('/machines', data),
  update: (id, data) => api.put(`/machines/${id}`, data),
  remove: (id) => api.delete(`/machines/${id}`),
  // Monitoring
  updateMonitoring: (id, data) => api.put(`/machines/${id}/monitoring`, data),
  runCheck: (id) => api.post(`/machines/${id}/monitoring/check`),
  getAllowedCommands: () => api.get('/machines/monitoring/commands'),
  // Documents
  getDocuments: (machineId, params?) => api.get(`/machines/${machineId}/documents`, { params }),
  uploadDocument: (machineId, formData) =>
    api.post(`/machines/${machineId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  downloadDocument: (machineId, docId) =>
    api.get(`/machines/${machineId}/documents/${docId}`, { responseType: 'blob' }),
  getDocumentUrl: (machineId, docId) =>
    `${import.meta.env.VITE_API_URL || '/api'}/machines/${machineId}/documents/${docId}`,
  deleteDocument: (machineId, docId) => api.delete(`/machines/${machineId}/documents/${docId}`),
};

export const documentApi = {
  getAll: (params) => api.get('/documents', { params }),
  getById: (id) => api.get(`/documents/${id}`),
  getByEntity: (entityType, entityId) => api.get(`/documents/entity/${entityType}/${entityId}`),
  upload: (formData) =>
    api.post('/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id, data) => api.put(`/documents/${id}`, data),
  replace: (id, formData) =>
    api.put(`/documents/${id}/replace`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  remove: (id) => api.delete(`/documents/${id}`),
  download: (id) => api.get(`/documents/${id}/download`, { responseType: 'blob' }),
  getDownloadUrl: (id) => `${import.meta.env.VITE_API_URL || '/api'}/documents/${id}/download`,
};

export const exportApi = {
  exportBoard: (boardId, lang) =>
    api.get(`/export/board/${boardId}`, { params: { lang }, responseType: 'blob' }),
  exportMachines: (companyId, lang) =>
    api.get('/export/machines', { params: { company_id: companyId, lang }, responseType: 'blob' }),
  exportCompanies: (lang) =>
    api.get('/export/companies', { params: { lang }, responseType: 'blob' }),
  exportApplications: (lang) =>
    api.get('/export/applications', { params: { lang }, responseType: 'blob' }),
};

export const folderApi = {
  getAll: (entityType) => api.get('/folders', { params: { entity_type: entityType } }),
  create: (data) => api.post('/folders', data),
  update: (id, data) => api.put(`/folders/${id}`, data),
  remove: (id) => api.delete(`/folders/${id}`),
  assign: (data) => api.post('/folders/assign', data),
};

export const auditApi = {
  getAll: (params) => api.get('/audits', { params }),
  getById: (id) => api.get(`/audits/${id}`),
  create: (data) => api.post('/audits', data),
  remove: (id) => api.delete(`/audits/${id}`),
  downloadAll: (id) => api.get(`/audits/${id}/download-all`, { responseType: 'blob' }),
  getBoardsInRange: (startDate, endDate) =>
    api.get('/audits/boards-in-range', { params: { start_date: startDate, end_date: endDate } }),
};

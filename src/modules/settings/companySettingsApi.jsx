import api from '../../lib/api'

export const companySettingsApi = {
  get: () => api.get('/company-settings'),
  update: (payload) => api.put('/company-settings', payload),
}
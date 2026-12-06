import api from '../../lib/api'

export const companyAccountMappingsApi = {
  show:   ()     => api.get('/company-account-mappings'),
  update: (data) => api.put('/company-account-mappings', data),
}
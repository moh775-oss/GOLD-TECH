import api from '../../../lib/api'

export const financialMovementsApi = {
  getDashboard: (params) => api.get('/reports/financial-movements-dashboard', { params }),
}
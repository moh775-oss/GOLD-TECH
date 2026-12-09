import api from '../../../lib/api'

export const goldCenterApi = {
  getDashboard(params = {}) {
    return api.get('/reports/gold-center-dashboard', { params })
  },
}
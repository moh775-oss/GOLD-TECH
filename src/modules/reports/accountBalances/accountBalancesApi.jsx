import api from '../../../lib/api'

export const accountBalancesApi = {
  getOptions: () => api.get('/reports/account-balances/options'),
  getBalances: (params) => api.get('/reports/account-balances', { params }),
}
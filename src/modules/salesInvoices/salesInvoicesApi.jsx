import api from '../../lib/api'

export const salesInvoicesApi = {
  // الصافي (عيار 24)
  netIndex:  (params = {}) => api.get('/sales-net', { params }),
  netCreate: (params = {}) => api.get('/sales-net/create', { params }),
  netShow:   (id) => api.get(`/sales-net/${id}`),
  netEdit:   (id) => api.get(`/sales-net/${id}/edit`),
  netStore:  (data) => api.post('/sales-net', { ...data, gold_type: 'pure' }),
  netUpdate: (id, data) => api.put(`/sales-net/${id}`, { ...data, gold_type: 'pure' }),
  netDelete: (id) => api.delete(`/sales-net/${id}`),
  netPrint:  (id) => api.get(`/sales-net/${id}/print`),

  // المصاغ (كل الأصناف)
  jewelryIndex:  (params = {}) => api.get('/sales-jewelry', { params }),
  jewelryCreate: (params = {}) => api.get('/sales-jewelry/create', { params }),
  jewelryShow:   (id) => api.get(`/sales-jewelry/${id}`),
  jewelryEdit:   (id) => api.get(`/sales-jewelry/${id}/edit`),
  jewelryStore:  (data) => api.post('/sales-jewelry', { ...data, gold_type: 'worked' }),
  jewelryUpdate: (id, data) => api.put(`/sales-jewelry/${id}`, { ...data, gold_type: 'worked' }),
  jewelryDelete: (id) => api.delete(`/sales-jewelry/${id}`),
  jewelryPrint:  (id) => api.get(`/sales-jewelry/${id}/print`),
}
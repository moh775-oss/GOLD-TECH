import api from '../../lib/api'

export const salesReturnsApi = {
  // الصافي (pure)
  netIndex:  (params = {}) => api.get('/sales-return-net', { params }),
  netCreate: (params = {}) => api.get('/sales-return-net/create', { params }),
  netSource: (invoiceId, params = {}) => api.get(`/sales-return-net/source/${invoiceId}`, { params }),
  netEdit:   (id) => api.get(`/sales-return-net/${id}/edit`),
  netStore:  (data) => api.post('/sales-return-net', { ...data, gold_type: 'pure' }),
  netUpdate: (id, data) => api.put(`/sales-return-net/${id}`, { ...data, gold_type: 'pure' }),
  netDelete: (id) => api.delete(`/sales-return-net/${id}`),
  netPrint:  (id) => api.get(`/sales-return-net/${id}/print`),

  // المصاغ (worked)
  jewelryIndex:  (params = {}) => api.get('/sales-return-jewelry', { params }),
  jewelryCreate: (params = {}) => api.get('/sales-return-jewelry/create', { params }),
  jewelrySource: (invoiceId, params = {}) => api.get(`/sales-return-jewelry/source/${invoiceId}`, { params }),
  jewelryEdit:   (id) => api.get(`/sales-return-jewelry/${id}/edit`),
  jewelryStore:  (data) => api.post('/sales-return-jewelry', { ...data, gold_type: 'worked' }),
  jewelryUpdate: (id, data) => api.put(`/sales-return-jewelry/${id}`, { ...data, gold_type: 'worked' }),
  jewelryDelete: (id) => api.delete(`/sales-return-jewelry/${id}`),
  jewelryPrint:  (id) => api.get(`/sales-return-jewelry/${id}/print`),

  // الذهب (gold)
  goldIndex:  (params = {}) => api.get('/sales-return-gold', { params }),
  goldCreate: (params = {}) => api.get('/sales-return-gold/create', { params }),
  goldSource: (invoiceId, params = {}) => api.get(`/sales-return-gold/source/${invoiceId}`, { params }),
  goldEdit:   (id) => api.get(`/sales-return-gold/${id}/edit`),
  goldStore:  (data) => api.post('/sales-return-gold', { ...data, gold_type: 'gold' }),
  goldUpdate: (id, data) => api.put(`/sales-return-gold/${id}`, { ...data, gold_type: 'gold' }),
  goldDelete: (id) => api.delete(`/sales-return-gold/${id}`),
  goldPrint:  (id) => api.get(`/sales-return-gold/${id}/print`),
}
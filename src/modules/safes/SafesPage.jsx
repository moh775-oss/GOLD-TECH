import { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, Modal } from 'antd'
import { ExclamationCircleOutlined } from '@ant-design/icons'
import DataTable from '../../components/ReportGenerator.jsx'
import notify from '../../lib/notify.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { safesApi } from './safesApi.jsx'
import SafeFormModal from './SafeFormModal.jsx'
import SafeViewModal from './SafeViewModal.jsx'
import { buildSafeColumns } from './safesConfig.jsx'

export default function SafesPage() {
  const { session } = useAuth()

  const [data, setData] = useState([])
  const [loading, setLoading] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const branchId = session?.branch_id
    try {
      const res = await safesApi.list({ branch_id: branchId })
      if (res.data.success) {
        setData(res.data.data || [])
      } else {
        notify.error(res.data.message || 'فشل الجلب')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل الجلب')
    } finally {
      setLoading(false)
    }
  }, [session?.branch_id])

  useEffect(() => { fetchData() }, [fetchData])

  const openCreate = () => { setEditing(null); setFormOpen(true) }
  const openEdit = (row) => { setEditing(row); setFormOpen(true) }
  const openView = (row) => { setViewing(row); setViewOpen(true) }

  const onDelete = async (row) => {
    try {
      const res = await safesApi.remove(row.id)
      if (res.data.success) {
        notify.success(res.data.message || 'تم الحذف')
        fetchData()
      } else {
        notify.error(res.data.message || 'فشل الحذف')
      }
    } catch (e) {
      notify.error(e.response?.data?.message || 'فشل الحذف')
    }
  }

  const onSaved = () => { setFormOpen(false); fetchData() }

  const columns = useMemo(
    () => buildSafeColumns({ onEdit: openEdit, onDelete, onView: openView }),
    []
  )

  return (
    <div className="page-container-pad">
      <Card>
        <div className="page-header-banner" >
          إدارة  الصناديق
        </div>
        <DataTable
          title="إدارة الصناديق"
          printTitle="إدارة الصناديق"
          columns={columns}
          data={data}
          loading={loading}
          searchable
          searchPlaceholder="بحث بالاسم أو الكود"
          showReload
          onReload={fetchData}
          extraActions={
            <button
              onClick={openCreate}
              style={{
                background: 'linear-gradient(135deg, #d4a017, #b8860b)',
                color: '#fff', border: 'none', borderRadius: 8,
                padding: '8px 16px', fontWeight: 600, cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(212, 160, 23, 0.35)',
              }}
            >
              إضافة صندوق
            </button>
          }
        />
      </Card>

      <SafeFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        safe={editing}
        onSaved={onSaved}
      />

      <SafeViewModal
        open={viewOpen}
        onClose={() => setViewOpen(false)}
        safe={viewing}
      />
    </div>
  )
}
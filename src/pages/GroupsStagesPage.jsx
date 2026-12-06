import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2 } from 'lucide-react';
import { api } from '../api';

export default function GroupsStagesPage() {
  const [stages, setStages] = useState([]);
  const [groups, setGroups] = useState([]);
  const [stageName, setStageName] = useState('');
  const [groupForm, setGroupForm] = useState({ name: '', stage_id: '', schedule: '', monthly_fee: '' });
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [st, gr] = await Promise.all([api.getStages(), api.getGroups()]);
    setStages(st);
    setGroups(gr);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddStage = async (e) => {
    e.preventDefault();
    setError('');
    if (!stageName.trim()) return;
    try {
      await api.createStage(stageName.trim());
      setStageName('');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteStage = async (id) => {
    if (!confirm('حذف هذه المرحلة؟')) return;
    await api.deleteStage(id);
    loadAll();
  };

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    setError('');
    if (!groupForm.name.trim()) return;
    try {
      if (editingGroupId) {
        await api.updateGroup(editingGroupId, groupForm);
      } else {
        await api.createGroup(groupForm);
      }
      setGroupForm({ name: '', stage_id: '', schedule: '', monthly_fee: '' });
      setEditingGroupId(null);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const startEditGroup = (g) => {
    setEditingGroupId(g.id);
    setGroupForm({
      name: g.name,
      stage_id: g.stage_id || '',
      schedule: g.schedule || '',
      monthly_fee: g.monthly_fee || '',
    });
  };

  const handleDeleteGroup = async (id) => {
    if (!confirm('حذف هذه المجموعة؟')) return;
    await api.deleteGroup(id);
    loadAll();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">المراحل والمجموعات الدراسية</h2>
          <p className="page-subtitle">إعداد الصفوف الدراسية ومواعيد المجموعات</p>
        </div>
      </div>

      {error && (
        <div className="scan-feedback err" style={{ marginBottom: '16px' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
        {/* Groups Section */}
        <div className="card">
          <h3 style={{ marginBottom: '14px', fontSize: '1.1rem', fontWeight: 700 }}>
            {editingGroupId ? 'تعديل مجموعة' : 'إضافة مجموعة جديدة'}
          </h3>
          <form onSubmit={handleSaveGroup} className="form-grid" style={{ marginBottom: '20px' }}>
            <div className="form-group">
              <label>اسم المجموعة *</label>
              <input
                className="input"
                placeholder="مثال: مجموعة السبت والثلاثاء"
                value={groupForm.name}
                onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>المرحلة الدراسية</label>
              <select
                className="select"
                value={groupForm.stage_id}
                onChange={(e) => setGroupForm({ ...groupForm, stage_id: e.target.value })}
              >
                <option value="">-- اختر المرحلة --</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>المواعيد</label>
              <input
                className="input"
                placeholder="مثال: 4:00 عصراً"
                value={groupForm.schedule}
                onChange={(e) => setGroupForm({ ...groupForm, schedule: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>المصروفات الشهرية (ج.م)</label>
              <input
                type="number"
                className="input"
                placeholder="0"
                value={groupForm.monthly_fee}
                onChange={(e) => setGroupForm({ ...groupForm, monthly_fee: e.target.value })}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
              <button type="submit" className="btn btn-primary">
                <Plus size={16} />
                {editingGroupId ? 'حفظ التعديل' : 'إضافة مجموعة'}
              </button>
              {editingGroupId && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setEditingGroupId(null);
                    setGroupForm({ name: '', stage_id: '', schedule: '', monthly_fee: '' });
                  }}
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>المجموعة</th>
                  <th>المرحلة</th>
                  <th>المواعيد</th>
                  <th>الطلاب</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id}>
                    <td style={{ fontWeight: 700 }}>{g.name}</td>
                    <td>{g.stage_name || '-'}</td>
                    <td>{g.schedule || '-'}</td>
                    <td>
                      <span className="badge badge-primary">{g.student_count}</span>
                    </td>
                    <td style={{ display: 'flex', gap: '6px' }}>
                      <button className="btn btn-outline btn-sm" onClick={() => startEditGroup(g)}>
                        <Edit2 size={14} />
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDeleteGroup(g.id)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {!groups.length && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      لا توجد مجموعات مضافة بعد
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stages Section */}
        <div className="card">
          <h3 style={{ marginBottom: '14px', fontSize: '1.1rem', fontWeight: 700 }}>المراحل / الصفوف الدراسية</h3>
          <form onSubmit={handleAddStage} style={{ display: 'flex', gap: '10px', marginBottom: '18px' }}>
            <input
              className="input"
              placeholder="إضافة مرحلة جديدة..."
              value={stageName}
              onChange={(e) => setStageName(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>
              <Plus size={16} />
              إضافة
            </button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>المرحلة</th>
                  <th>عدد الطلاب</th>
                  <th>حذف</th>
                </tr>
              </thead>
              <tbody>
                {stages.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td>
                      <span className="badge badge-primary">{s.student_count}</span>
                    </td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDeleteStage(s.id)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

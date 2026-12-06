import { useEffect, useState } from 'react';
import { Wallet, Calendar, Users, Layers, RefreshCw, FileText, CheckCircle2, Lock, Unlock } from 'lucide-react';
import { api } from '../api';

export default function DailyClosingPage() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadClosing = async (dateStr = selectedDate) => {
    setLoading(true);
    try {
      const res = await api.getDailyClosing(dateStr);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClosing(selectedDate);
  }, [selectedDate]);

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h2 className="page-title">التقفيل اليومي</h2>
          <p className="page-subtitle">متابعة إيرادات كل حصة لوحدها وإجمالي الفلوس المحصلة في اليوم</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="date"
            className="input"
            style={{ width: 'auto' }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <button className="btn btn-outline" onClick={() => loadClosing(selectedDate)} disabled={loading}>
            <RefreshCw size={16} />
            تحديث
          </button>
          <a
            className="btn btn-primary"
            href={`/api/daily-closing/pdf?date=${encodeURIComponent(selectedDate)}`}
            download={`daily-closing-${selectedDate}.pdf`}
          >
            <FileText size={16} />
            حفظ PDF
          </a>
        </div>
      </div>

      {/* Total Summary Cards */}
      <div className="stats-grid" style={{ marginBottom: '20px' }}>
        <div className="stat-card" style={{ border: '2px solid var(--success)', background: 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%)' }}>
          <div className="stat-icon" style={{ background: '#dcfce7', color: '#15803d' }}>
            <Wallet size={24} />
          </div>
          <div>
            <div className="stat-label" style={{ fontWeight: 700, color: '#166534' }}>توتال الفلوس (التقفيل اليومي)</div>
            <div className="stat-value" style={{ color: '#15803d', fontSize: '1.8rem' }}>
              {Number(data?.total_revenue || 0).toLocaleString('ar-EG')} <span style={{ fontSize: '1rem' }}>ج.م</span>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#e0e7ff', color: '#4338ca' }}>
            <Layers size={24} />
          </div>
          <div>
            <div className="stat-label">عدد الحصص في اليوم</div>
            <div className="stat-value">{data?.sessions_count || 0}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#fef3c7', color: '#b45309' }}>
            <Users size={24} />
          </div>
          <div>
            <div className="stat-label">إجمالي الطلاب الحاضرين</div>
            <div className="stat-value">{data?.total_present || 0}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#f1f5f9', color: '#334155' }}>
            <Calendar size={24} />
          </div>
          <div>
            <div className="stat-label">تاريخ التقفيل</div>
            <div className="stat-value" style={{ fontSize: '1.15rem', fontFamily: 'monospace' }}>
              {data?.date || selectedDate}
            </div>
          </div>
        </div>
      </div>

      {/* Per-session Revenue Table */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h3 style={{ fontWeight: 800 }}>إيرادات كل حصة لوحدها ({data?.date || selectedDate})</h3>
          <span className="badge badge-success" style={{ fontSize: '0.9rem', padding: '6px 12px' }}>
            توتال اليوم: {Number(data?.total_revenue || 0).toLocaleString('ar-EG')} ج.م
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>اسم الحصة</th>
                <th>المجموعة</th>
                <th>الحالة</th>
                <th>سعر الحصة</th>
                <th>عدد الحضور (السكان)</th>
                <th>إيراد الحصة</th>
              </tr>
            </thead>
            <tbody>
              {data?.sessions?.map((s, idx) => (
                <tr key={s.id}>
                  <td>{idx + 1}</td>
                  <td style={{ fontWeight: 700 }}>{s.title}</td>
                  <td>{s.group_name || 'حصة عامة'}</td>
                  <td>
                    {s.is_closed ? (
                      <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Lock size={12} /> مقفولة
                      </span>
                    ) : (
                      <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Unlock size={12} /> مفتوحة
                      </span>
                    )}
                  </td>
                  <td style={{ fontWeight: 600 }}>{Number(s.session_fee || 0)} ج.م</td>
                  <td>
                    <span className="badge badge-info">{s.present_count} طالب</span>
                  </td>
                  <td style={{ fontWeight: 800, color: '#15803d', fontSize: '1rem' }}>
                    {Number(s.session_revenue || 0).toLocaleString('ar-EG')} ج.م
                  </td>
                </tr>
              ))}
              {!data?.sessions?.length && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                    لا توجد حصص مسجلة في هذا التاريخ ({selectedDate})
                  </td>
                </tr>
              )}
            </tbody>
            {data?.sessions?.length > 0 && (
              <tfoot>
                <tr style={{ background: '#f0fdf4', fontWeight: 800 }}>
                  <td colSpan="5" style={{ textAlign: 'left', fontSize: '1rem' }}>
                    إجمالي التقفيل اليومي (توتال الفلوس):
                  </td>
                  <td style={{ fontSize: '1rem' }}>{data.total_present} طالب</td>
                  <td style={{ color: '#15803d', fontSize: '1.15rem' }}>
                    {Number(data.total_revenue || 0).toLocaleString('ar-EG')} ج.م
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Recent Days History */}
      <div className="card no-print">
        <h3 style={{ fontWeight: 700, marginBottom: '12px' }}>سجل التقفيل للأيام السابقة</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>عدد الحصص</th>
                <th>إجمالي الحضور</th>
                <th>توتال الفلوس</th>
                <th>عرض</th>
              </tr>
            </thead>
            <tbody>
              {data?.recent_days?.map((d) => (
                <tr key={d.session_date} style={d.session_date === selectedDate ? { background: '#eef2ff' } : undefined}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{d.session_date}</td>
                  <td>{d.sessions_count} حصة</td>
                  <td>{d.total_present} طالب</td>
                  <td style={{ fontWeight: 800, color: '#15803d' }}>
                    {Number(d.total_revenue || 0).toLocaleString('ar-EG')} ج.م
                  </td>
                  <td>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => setSelectedDate(d.session_date)}
                    >
                      <CheckCircle2 size={14} />
                      فتح التقفيل
                    </button>
                  </td>
                </tr>
              ))}
              {!data?.recent_days?.length && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    لا توجد أيام مسجلة بعد
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

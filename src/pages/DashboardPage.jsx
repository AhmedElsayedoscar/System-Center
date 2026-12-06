import { useEffect, useState } from 'react';
import { Users, Layers, ClipboardCheck, FileText, QrCode, UserPlus } from 'lucide-react';
import { api } from '../api';

export default function DashboardPage({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getDashboard()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card">جاري تحميل لوحة التحكم...</div>;

  const stats = data?.stats || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">لوحة التحكم الرئيسية</h2>
          <p className="page-subtitle">نظرة عامة سريعة على الطلاب والحضور والامتحانات</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => onNavigate('attendance')}>
            <QrCode size={18} />
            تسجيل حضور بالباركود
          </button>
          <button className="btn btn-outline" onClick={() => onNavigate('students')}>
            <UserPlus size={18} />
            إدارة الطلاب
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <Users size={26} />
          </div>
          <div>
            <div className="stat-value">{stats.totalStudents || 0}</div>
            <div className="stat-label">إجمالي الطلاب النشطين</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
            <ClipboardCheck size={26} />
          </div>
          <div>
            <div className="stat-value">{stats.todayAttendance || 0}</div>
            <div className="stat-label">حضور اليوم</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
            <Layers size={26} />
          </div>
          <div>
            <div className="stat-value">{stats.totalGroups || 0}</div>
            <div className="stat-label">المجموعات الدراسية</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <FileText size={26} />
          </div>
          <div>
            <div className="stat-value">{stats.totalExams || 0}</div>
            <div className="stat-label">الامتحانات المسجلة</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>أحدث الحصص وسجل الحضور</h3>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('attendance')}>
              عرض الكل
            </button>
          </div>
          {data?.recentSessions?.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>الحصة</th>
                    <th>المجموعة</th>
                    <th>التاريخ</th>
                    <th>الحضور</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentSessions.map((s) => (
                    <tr key={s.id}>
                      <td>{s.title}</td>
                      <td>{s.group_name || 'عام'}</td>
                      <td>{s.session_date}</td>
                      <td>
                        <span className="badge badge-success">{s.present_count} طالب</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>لا توجد حصص مسجلة بعد.</p>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>أحدث الامتحانات</h3>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('exams')}>
              عرض الكل
            </button>
          </div>
          {data?.recentExams?.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>الامتحان</th>
                    <th>التاريخ</th>
                    <th>تم التصحيح</th>
                    <th>المتوسط</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentExams.map((e) => (
                    <tr key={e.id}>
                      <td>{e.title}</td>
                      <td>{e.exam_date}</td>
                      <td>{e.graded_count} طالب</td>
                      <td>
                        {e.avg_score !== null ? (
                          <span className="badge badge-primary">
                            {e.avg_score} / {e.max_score}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>لا توجد امتحانات مسجلة بعد.</p>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Save, Star, MessageCircle } from 'lucide-react';
import { api } from '../api';
import { sendMonthlyEvaluationToParent } from '../utils/whatsappReport';

const LEVELS = ['ممتاز', 'جيد جداً', 'جيد', 'مقبول', 'يحتاج متابعة'];

export default function EvaluationsPage() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [stages, setStages] = useState([]);
  const [groups, setGroups] = useState([]);
  const [filterStage, setFilterStage] = useState('');
  const [filterGroup, setFilterGroup] = useState('');

  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [savedId, setSavedId] = useState(null);

  useEffect(() => {
    Promise.all([api.getStages(), api.getGroups()]).then(([st, gr]) => {
      setStages(st);
      setGroups(gr);
    });
  }, []);

  const loadEvaluations = async () => {
    const data = await api.getEvaluations({
      month,
      stage_id: filterStage,
      group_id: filterGroup,
    });
    setRows(data.rows);
    const d = {};
    for (const r of data.rows) {
      d[r.student_id] = {
        behavior_rating: r.behavior_rating ?? 5,
        homework_rating: r.homework_rating ?? 5,
        participation_rating: r.participation_rating ?? 5,
        level_summary: r.level_summary ?? 'ممتاز',
        teacher_comment: r.teacher_comment ?? '',
      };
    }
    setDrafts(d);
  };

  useEffect(() => {
    loadEvaluations();
  }, [month, filterStage, filterGroup]);

  const updateDraft = (studentId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  const handleSave = async (studentId) => {
    const draft = drafts[studentId];
    await api.saveEvaluation({
      student_id: studentId,
      eval_month: month,
      ...draft,
    });
    setSavedId(studentId);
    setTimeout(() => setSavedId(null), 1800);
    loadEvaluations();
  };

  const handleSendWhatsApp = async (row) => {
    try {
      const draft = drafts[row.student_id] || {};
      await api.saveEvaluation({
        student_id: row.student_id,
        eval_month: month,
        ...draft,
      });
      sendMonthlyEvaluationToParent(row, draft, month);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">التقييمات الشهرية للطلاب</h2>
          <p className="page-subtitle">متابعة السلوك، الواجبات، المشاركة، ومستوى الطالب شهرياً مع الحضور والدرجات</p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="form-group" style={{ width: '180px' }}>
            <label>الشهر</label>
            <input type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} />
          </div>
          <div className="form-group" style={{ width: '200px' }}>
            <label>المرحلة</label>
            <select
              className="select"
              value={filterStage}
              onChange={(e) => {
                setFilterStage(e.target.value);
                setFilterGroup('');
              }}
            >
              <option value="">كل المراحل</option>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ width: '220px' }}>
            <label>المجموعة</label>
            <select className="select" value={filterGroup} onChange={(e) => setFilterGroup(e.target.value)}>
              <option value="">كل المجموعات</option>
              {groups
                .filter((g) => !filterStage || String(g.stage_id) === String(filterStage))
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الطالب</th>
                <th>حضور الشهر</th>
                <th>متوسط الامتحانات</th>
                <th>السلوك (5)</th>
                <th>الواجبات (5)</th>
                <th>المشاركة (5)</th>
                <th>التقدير العام</th>
                <th>ملاحظات المدرس</th>
                <th>حفظ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const d = drafts[r.student_id] || {};
                return (
                  <tr key={r.student_id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{r.full_name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {r.group_name || '-'} • {r.barcode}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-success">{r.month_attendance} حصة</span>
                    </td>
                    <td>
                      {r.month_exam_avg !== null ? (
                        <span className="badge badge-primary">{r.month_exam_avg}%</span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ width: '74px' }}
                        value={d.behavior_rating ?? 5}
                        onChange={(e) => updateDraft(r.student_id, 'behavior_rating', Number(e.target.value))}
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ width: '74px' }}
                        value={d.homework_rating ?? 5}
                        onChange={(e) => updateDraft(r.student_id, 'homework_rating', Number(e.target.value))}
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ width: '74px' }}
                        value={d.participation_rating ?? 5}
                        onChange={(e) => updateDraft(r.student_id, 'participation_rating', Number(e.target.value))}
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ width: '130px' }}
                        value={d.level_summary ?? 'ممتاز'}
                        onChange={(e) => updateDraft(r.student_id, 'level_summary', e.target.value)}
                      >
                        {LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        style={{ minWidth: '170px' }}
                        placeholder="تقرير / ملاحظة لولي الأمر..."
                        value={d.teacher_comment ?? ''}
                        onChange={(e) => updateDraft(r.student_id, 'teacher_comment', e.target.value)}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          className={`btn btn-sm ${savedId === r.student_id ? 'btn-success' : 'btn-primary'}`}
                          onClick={() => handleSave(r.student_id)}
                        >
                          {savedId === r.student_id ? <Star size={14} /> : <Save size={14} />}
                          {savedId === r.student_id ? 'تم' : 'حفظ'}
                        </button>
                        <button
                          className="btn btn-success btn-sm"
                          title="إرسال التقييم الشهري لولي الأمر على واتساب"
                          onClick={() => handleSendWhatsApp(r)}
                        >
                          <MessageCircle size={14} />
                          واتساب
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا يوجد طلاب لعرض تقييماتهم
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

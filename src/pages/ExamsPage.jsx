import { useEffect, useState } from 'react';
import { Plus, Trash2, Award, ArrowRight, Save, MessageCircle } from 'lucide-react';
import { api } from '../api';
import { sendExamScoreToStudent } from '../utils/whatsappReport';

const EXAM_TYPES = {
  quiz: 'كويز / اختبار قصير',
  monthly: 'امتحان شهري',
  midterm: 'امتحان نصف العام',
  final: 'امتحان نهائي',
};

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [stages, setStages] = useState([]);
  const [groups, setGroups] = useState([]);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    exam_type: 'monthly',
    stage_id: '',
    group_id: '',
    exam_date: new Date().toISOString().slice(0, 10),
    max_score: 100,
    passing_score: 50,
    notes: '',
  });

  const [selectedExam, setSelectedExam] = useState(null); // { exam, students }
  const [scoresMap, setScoresMap] = useState({});
  const [savedMsg, setSavedMsg] = useState('');

  const loadAll = async () => {
    const [ex, st, gr] = await Promise.all([api.getExams(), api.getStages(), api.getGroups()]);
    setExams(ex);
    setStages(st);
    setGroups(gr);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    await api.createExam(form);
    setShowCreate(false);
    setForm({
      title: '',
      exam_type: 'monthly',
      stage_id: '',
      group_id: '',
      exam_date: new Date().toISOString().slice(0, 10),
      max_score: 100,
      passing_score: 50,
      notes: '',
    });
    loadAll();
  };

  const handleDeleteExam = async (id) => {
    if (!confirm('حذف هذا الامتحان وجميع درجاته؟')) return;
    await api.deleteExam(id);
    loadAll();
  };

  const openExamGrading = async (examId) => {
    const data = await api.getExamResults(examId);
    setSelectedExam(data);
    const map = {};
    for (const s of data.students) {
      map[s.student_id] = {
        score: s.score ?? '',
        notes: s.result_notes ?? '',
      };
    }
    setScoresMap(map);
  };

  const saveStudentScore = async (studentId) => {
    const entry = scoresMap[studentId];
    if (entry.score === '' || entry.score === null || entry.score === undefined) return;
    await api.saveExamResult(selectedExam.exam.id, {
      student_id: studentId,
      score: Number(entry.score),
      notes: entry.notes || '',
    });
    setSavedMsg('تم حفظ الدرجة');
    setTimeout(() => setSavedMsg(''), 1800);
    const refreshed = await api.getExamResults(selectedExam.exam.id);
    setSelectedExam(refreshed);
  };

  const handleSendExamWhatsApp = async (st) => {
    const entry = scoresMap[st.student_id];
    const scoreToSend = entry?.score !== '' && entry?.score !== undefined ? entry.score : st.score;
    const notesToSend = entry?.notes ?? st.result_notes ?? '';

    if (scoreToSend === '' || scoreToSend === null || scoreToSend === undefined) {
      alert('اكتب درجة الطالب أولاً قبل الإرسال');
      return;
    }

    try {
      await api.saveExamResult(selectedExam.exam.id, {
        student_id: st.student_id,
        score: Number(scoreToSend),
        notes: notesToSend,
      });
      sendExamScoreToStudent(selectedExam.exam, st, scoreToSend, notesToSend);
      const refreshed = await api.getExamResults(selectedExam.exam.id);
      setSelectedExam(refreshed);
    } catch (err) {
      alert(err.message);
    }
  };

  // Grading View
  if (selectedExam) {
    const { exam, students } = selectedExam;
    const graded = students.filter((s) => s.score !== null && s.score !== undefined);
    const passed = graded.filter((s) => s.score >= exam.passing_score);
    const avg = graded.length
      ? (graded.reduce((sum, s) => sum + Number(s.score), 0) / graded.length).toFixed(1)
      : '-';

    return (
      <div>
        <div className="page-header">
          <div>
            <button
              className="btn btn-outline btn-sm"
              style={{ marginBottom: '8px' }}
              onClick={() => {
                setSelectedExam(null);
                loadAll();
              }}
            >
              <ArrowRight size={15} />
              العودة لقائمة الامتحانات
            </button>
            <h2 className="page-title">رصد درجات: {exam.title}</h2>
            <p className="page-subtitle">
              {EXAM_TYPES[exam.exam_type]} | التاريخ: {exam.exam_date} | الدرجة النهائية: {exam.max_score} | النجاح من:{' '}
              {exam.passing_score}
            </p>
          </div>
          {savedMsg && <span className="badge badge-success">{savedMsg}</span>}
        </div>

        <div className="stats-grid" style={{ marginBottom: '20px' }}>
          <div className="stat-card">
            <div>
              <div className="stat-value">{students.length}</div>
              <div className="stat-label">إجمالي الطلاب</div>
            </div>
          </div>
          <div className="stat-card">
            <div>
              <div className="stat-value">{graded.length}</div>
              <div className="stat-label">تم رصد درجاتهم</div>
            </div>
          </div>
          <div className="stat-card">
            <div>
              <div className="stat-value">{avg}</div>
              <div className="stat-label">متوسط الدرجات</div>
            </div>
          </div>
          <div className="stat-card">
            <div>
              <div className="stat-value">
                {graded.length ? `${Math.round((passed.length / graded.length) * 100)}%` : '-'}
              </div>
              <div className="stat-label">نسبة النجاح</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>الباركود</th>
                  <th>الطالب</th>
                  <th>المجموعة</th>
                  <th>الدرجة (من {exam.max_score})</th>
                  <th>الحالة</th>
                  <th>ملاحظات</th>
                  <th>حفظ</th>
                </tr>
              </thead>
              <tbody>
                {students.map((st) => {
                  const val = scoresMap[st.student_id]?.score ?? '';
                  const note = scoresMap[st.student_id]?.notes ?? '';
                  const hasScore = st.score !== null && st.score !== undefined;
                  const isPass = hasScore && st.score >= exam.passing_score;
                  return (
                    <tr key={st.student_id}>
                      <td style={{ fontFamily: 'monospace' }}>{st.barcode}</td>
                      <td style={{ fontWeight: 700 }}>{st.full_name}</td>
                      <td>{st.group_name || '-'}</td>
                      <td style={{ width: '130px' }}>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={exam.max_score}
                          className="input"
                          value={val}
                          onChange={(e) =>
                            setScoresMap({
                              ...scoresMap,
                              [st.student_id]: { ...scoresMap[st.student_id], score: e.target.value },
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveStudentScore(st.student_id);
                          }}
                        />
                      </td>
                      <td>
                        {hasScore ? (
                          <span className={`badge ${isPass ? 'badge-success' : 'badge-danger'}`}>
                            {isPass ? 'ناجح' : 'راسب'} ({Math.round((st.score / exam.max_score) * 100)}%)
                          </span>
                        ) : (
                          <span className="badge badge-warning">لم يُرصد</span>
                        )}
                      </td>
                      <td>
                        <input
                          className="input"
                          placeholder="ملاحظة..."
                          value={note}
                          onChange={(e) =>
                            setScoresMap({
                              ...scoresMap,
                              [st.student_id]: { ...scoresMap[st.student_id], notes: e.target.value },
                            })
                          }
                        />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button className="btn btn-primary btn-sm" onClick={() => saveStudentScore(st.student_id)}>
                            <Save size={14} />
                            حفظ
                          </button>
                          <button
                            className="btn btn-success btn-sm"
                            title={
                              st.student_phone
                                ? `إرسال لواتساب الطالب (${st.student_phone})`
                                : `إرسال لولي الأمر (${st.parent_phone})`
                            }
                            onClick={() => handleSendExamWhatsApp(st)}
                          >
                            <MessageCircle size={14} />
                            واتساب
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!students.length && (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      لا يوجد طلاب في هذه المرحلة أو المجموعة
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">إدارة الامتحانات والدرجات</h2>
          <p className="page-subtitle">إنشاء امتحانات شهرية أو قصيرة ورصد درجات الطلاب</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)}>
          <Plus size={18} />
          إضافة امتحان جديد
        </button>
      </div>

      {showCreate && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h3 style={{ marginBottom: '12px', fontWeight: 700 }}>بيانات الامتحان الجديد</h3>
          <form onSubmit={handleCreateExam} className="form-grid">
            <div className="form-group">
              <label>عنوان الامتحان *</label>
              <input
                className="input"
                required
                placeholder="مثال: امتحان شهر ديسمبر"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>نوع الامتحان</label>
              <select
                className="select"
                value={form.exam_type}
                onChange={(e) => setForm({ ...form, exam_type: e.target.value })}
              >
                {Object.entries(EXAM_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>المرحلة الدراسية (اختياري)</label>
              <select
                className="select"
                value={form.stage_id}
                onChange={(e) => setForm({ ...form, stage_id: e.target.value, group_id: '' })}
              >
                <option value="">كل المراحل</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>المجموعة (اختياري)</label>
              <select
                className="select"
                value={form.group_id}
                onChange={(e) => setForm({ ...form, group_id: e.target.value })}
              >
                <option value="">كل المجموعات</option>
                {groups
                  .filter((g) => !form.stage_id || String(g.stage_id) === String(form.stage_id))
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="form-group">
              <label>تاريخ الامتحان *</label>
              <input
                type="date"
                className="input"
                required
                value={form.exam_date}
                onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>الدرجة النهائية</label>
              <input
                type="number"
                className="input"
                required
                value={form.max_score}
                onChange={(e) => setForm({ ...form, max_score: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>درجة النجاح</label>
              <input
                type="number"
                className="input"
                required
                value={form.passing_score}
                onChange={(e) => setForm({ ...form, passing_score: e.target.value })}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
              <button type="submit" className="btn btn-primary">
                حفظ الامتحان
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowCreate(false)}>
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الامتحان</th>
                <th>النوع</th>
                <th>المرحلة / المجموعة</th>
                <th>التاريخ</th>
                <th>الدرجة</th>
                <th>تم التصحيح</th>
                <th>المتوسط</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td style={{ fontWeight: 700 }}>{ex.title}</td>
                  <td>{EXAM_TYPES[ex.exam_type] || ex.exam_type}</td>
                  <td>{ex.group_name || ex.stage_name || 'عام'}</td>
                  <td>{ex.exam_date}</td>
                  <td>{ex.max_score}</td>
                  <td>
                    <span className="badge badge-primary">{ex.graded_count} طالب</span>
                  </td>
                  <td>{ex.avg_score !== null ? `${ex.avg_score} / ${ex.max_score}` : '-'}</td>
                  <td style={{ display: 'flex', gap: '6px' }}>
                    <button className="btn btn-primary btn-sm" onClick={() => openExamGrading(ex.id)}>
                      <Award size={15} />
                      رصد الدرجات
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDeleteExam(ex.id)}>
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
              {!exams.length && (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا توجد امتحانات مسجلة بعد. أضف أول امتحان للبدء!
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

import { useEffect, useState } from 'react';
import { Plus, Search, Printer, Edit2, Trash2, FileBarChart, X, RefreshCw, MessageCircle, Download } from 'lucide-react';
import { api } from '../api';
import BarcodeSvg from '../components/BarcodeSvg';
import StudentIdCard from '../components/StudentIdCard';
import StudentIdCardBack from '../components/StudentIdCardBack';
import { downloadCardPng, downloadBackCardPng, sendCardToWhatsApp } from '../utils/cardExport';
import { sendFullReportToParent } from '../utils/whatsappReport';
import { exportStudentsPdf } from '../utils/pdfExport';

const EMPTY_FORM = {
  barcode: '',
  full_name: '',
  student_phone: '',
  parent_phone: '',
  parent_name: '',
  stage_id: '',
  group_id: '',
  school_name: '',
  address: '',
  notes: '',
  is_active: 1,
};

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [stages, setStages] = useState([]);
  const [groups, setGroups] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState('');
  const [filterGroup, setFilterGroup] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  const [printList, setPrintList] = useState(null); // array of students for ID cards
  const [cardSlogan, setCardSlogan] = useState('أكاديمية الماهر مع مستر بدر');
  const [showCardDetails, setShowCardDetails] = useState(true);
  const [cardSide, setCardSide] = useState('both'); // 'both' | 'front' | 'back'
  const [academyName, setAcademyName] = useState('أكاديمية الماهر');
  const [teacherName, setTeacherName] = useState('مستر بدر');
  const [teacherPhone, setTeacherPhone] = useState('01000000000');
  const [toast, setToast] = useState('');
  const [waStudent, setWaStudent] = useState(null);
  const [reportData, setReportData] = useState(null);

  const loadMeta = async () => {
    const [st, gr] = await Promise.all([api.getStages(), api.getGroups()]);
    setStages(st);
    setGroups(gr);
  };

  const loadStudents = async () => {
    const rows = await api.getStudents({
      search,
      stage_id: filterStage,
      group_id: filterGroup,
      active: 'all',
    });
    setStudents(rows);
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadStudents();
  }, [search, filterStage, filterGroup]);

  const openAdd = async () => {
    setError('');
    setEditingId(null);
    const { barcode } = await api.getNextBarcode();
    setForm({ ...EMPTY_FORM, barcode });
    setShowForm(true);
  };

  const openEdit = (st) => {
    setError('');
    setEditingId(st.id);
    setForm({
      barcode: st.barcode,
      full_name: st.full_name,
      student_phone: st.student_phone || '',
      parent_phone: st.parent_phone || '',
      parent_name: st.parent_name || '',
      stage_id: st.stage_id || '',
      group_id: st.group_id || '',
      school_name: st.school_name || '',
      address: st.address || '',
      notes: st.notes || '',
      is_active: st.is_active ?? 1,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api.updateStudent(editingId, form);
      } else {
        await api.createStudent(form);
      }
      setShowForm(false);
      loadStudents();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من حذف هذا الطالب وكل سجلاته؟')) return;
    await api.deleteStudent(id);
    loadStudents();
  };

  const openReport = async (id) => {
    const data = await api.getStudentReport(id);
    setReportData(data);
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 5500);
  };

  const handleSendWhatsApp = async (student, phone) => {
    try {
      const { copied } = await sendCardToWhatsApp(student, phone, {
        slogan: cardSlogan,
        showDetails: showCardDetails,
      });
      setWaStudent(null);
      if (copied) {
        showToast('تم نسخ صورة الكارنيه وفتح واتساب! اضغط Ctrl+V داخل المحادثة للصق الصورة وإرسالها.');
      } else {
        showToast('تم تحميل صورة الكارنيه وفتح واتساب! أرفق الصورة المحملة وأرسلها.');
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const openWhatsAppChooser = (student) => {
    if (student.student_phone && student.parent_phone) {
      setWaStudent(student);
    } else {
      handleSendWhatsApp(student, student.student_phone || student.parent_phone);
    }
  };

  // Print View for ID Cards
  if (printList) {
    return (
      <div>
        <div className="page-header no-print">
          <div>
            <h2 className="page-title">طباعة وإرسال كارنيهات الباركود ({printList.length})</h2>
            <p className="page-subtitle">تأكد من تفعيل خيار "رسومات الخلفية / Background graphics" عند الطباعة</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className="select"
              style={{ width: '165px' }}
              value={cardSide}
              onChange={(e) => setCardSide(e.target.value)}
            >
              <option value="both">الوجه والظهر معاً</option>
              <option value="front">الوجه فقط (الباركود)</option>
              <option value="back">الظهر فقط (الصورة)</option>
            </select>
            <button
              className="btn btn-outline"
              onClick={() => downloadBackCardPng({ academyName, teacherName, teacherPhone })}
              title="تحميل تصميم الظهر كصورة PNG"
            >
              <Download size={18} />
              تحميل صورة الظهر
            </button>
            <button className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={18} />
              طباعة الآن
            </button>
            <button className="btn btn-outline" onClick={() => setPrintList(null)}>
              رجوع لقائمة الطلاب
            </button>
          </div>
        </div>

        <div className="card no-print" style={{ marginBottom: '20px', padding: '14px' }}>
          <div className="form-grid">
            <div className="form-group">
              <label>عنوان الوجه (الباركود)</label>
              <input
                className="input"
                value={cardSlogan}
                onChange={(e) => setCardSlogan(e.target.value)}
                placeholder="الأفضل للأفضل مع مستر بدر"
              />
            </div>
            <div className="form-group">
              <label>اسم الأكاديمية (الظهر)</label>
              <input
                className="input"
                value={academyName}
                onChange={(e) => setAcademyName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>اسم المدرس (الظهر)</label>
              <input
                className="input"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>رقم الهاتف على الكارنيه (الظهر)</label>
              <input
                className="input"
                value={teacherPhone}
                onChange={(e) => setTeacherPhone(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', paddingBottom: '8px' }}>
                <input
                  type="checkbox"
                  checked={showCardDetails}
                  onChange={(e) => setShowCardDetails(e.target.checked)}
                />
                إظهار اسم الطالب على الوجه
              </label>
            </div>
          </div>
        </div>

        {toast && (
          <div className="scan-feedback ok no-print" style={{ marginBottom: '16px' }}>
            <strong>{toast}</strong>
          </div>
        )}

        <div className="id-card-grid">
          {printList.map((st) => (
            <div
              key={st.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '10px',
                gridColumn: cardSide === 'both' ? '1 / -1' : undefined,
              }}
            >
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
                {(cardSide === 'both' || cardSide === 'front') && (
                  <StudentIdCard student={st} slogan={cardSlogan} showDetails={showCardDetails} />
                )}
                {(cardSide === 'both' || cardSide === 'back') && (
                  <StudentIdCardBack
                    academyName={academyName}
                    teacherName={teacherName}
                    teacherPhone={teacherPhone}
                  />
                )}
              </div>
              <div className="no-print" style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => openWhatsAppChooser(st)}
                  title="إرسال الكارنيه على واتساب"
                >
                  <MessageCircle size={15} />
                  إرسال واتساب
                </button>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => downloadCardPng(st, { slogan: cardSlogan, showDetails: showCardDetails })}
                  title="تحميل الوجه كصورة PNG"
                >
                  <Download size={15} />
                  تحميل الوجه PNG
                </button>
              </div>
            </div>
          ))}
        </div>

        {waStudent && (
          <div className="modal-backdrop no-print">
            <div className="modal" style={{ maxWidth: '420px' }}>
              <div className="modal-header">
                <h3 style={{ fontWeight: 800 }}>إرسال الكارنيه على واتساب</h3>
                <button className="btn btn-outline btn-sm" onClick={() => setWaStudent(null)}>
                  <X size={16} />
                </button>
              </div>
              <p style={{ marginBottom: '14px', color: 'var(--text-muted)' }}>
                اختر الرقم المراد إرسال كارنيه <strong>{waStudent.full_name}</strong> إليه:
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {waStudent.student_phone && (
                  <button
                    className="btn btn-success"
                    onClick={() => handleSendWhatsApp(waStudent, waStudent.student_phone)}
                  >
                    <MessageCircle size={18} />
                    رقم الطالب: {waStudent.student_phone}
                  </button>
                )}
                {waStudent.parent_phone && (
                  <button
                    className="btn btn-primary"
                    onClick={() => handleSendWhatsApp(waStudent, waStudent.parent_phone)}
                  >
                    <MessageCircle size={18} />
                    رقم ولي الأمر: {waStudent.parent_phone}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">بيانات الطلاب والباركود</h2>
          <p className="page-subtitle">إدارة ملفات الطلاب، طباعة الكارنيهات، ومتابعة التقارير</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {students.length > 0 && (
            <>
              <button className="btn btn-outline" onClick={() => exportStudentsPdf(students)}>
                <Download size={18} />
                تصدير الطلاب PDF ({students.length})
              </button>
              <button className="btn btn-outline" onClick={() => setPrintList(students)}>
                <Printer size={18} />
                طباعة جميع الكارنيهات ({students.length})
              </button>
            </>
          )}
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={18} />
            إضافة طالب جديد
          </button>
        </div>
      </div>

      {toast && (
        <div className="scan-feedback ok" style={{ marginBottom: '16px' }}>
          <strong>{toast}</strong>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={18}
              style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
            />
            <input
              className="input"
              style={{ paddingRight: '38px' }}
              placeholder="بحث بالاسم، الباركود، أو رقم الموبايل..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            style={{ width: '200px' }}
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
          <select
            className="select"
            style={{ width: '220px' }}
            value={filterGroup}
            onChange={(e) => setFilterGroup(e.target.value)}
          >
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

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الباركود</th>
                <th>اسم الطالب</th>
                <th>المرحلة</th>
                <th>المجموعة</th>
                <th>هاتف الطالب</th>
                <th>هاتف ولي الأمر</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {students.map((st) => (
                <tr key={st.id}>
                  <td>
                    <span className="badge badge-primary" style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                      {st.barcode}
                    </span>
                  </td>
                  <td style={{ fontWeight: 700 }}>{st.full_name}</td>
                  <td>{st.stage_name || '-'}</td>
                  <td>{st.group_name || '-'}</td>
                  <td>{st.student_phone || '-'}</td>
                  <td>{st.parent_phone}</td>
                  <td>
                    {st.is_active ? (
                      <span className="badge badge-success">نشط</span>
                    ) : (
                      <span className="badge badge-danger">غير نشط</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        className="btn btn-success btn-sm"
                        title="إرسال الكارنيه على واتساب"
                        onClick={() => openWhatsAppChooser(st)}
                      >
                        <MessageCircle size={15} />
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        title="تقرير الطالب الشامل"
                        onClick={() => openReport(st.id)}
                      >
                        <FileBarChart size={15} />
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        title="طباعة / تحميل الكارنيه"
                        onClick={() => setPrintList([st])}
                      >
                        <Printer size={15} />
                      </button>
                      <button className="btn btn-outline btn-sm" title="تعديل" onClick={() => openEdit(st)}>
                        <Edit2 size={15} />
                      </button>
                      <button className="btn btn-danger btn-sm" title="حذف" onClick={() => handleDelete(st.id)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!students.length && (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    لا يوجد طلاب مطابقون للبحث. أضف أول طالب للبدء!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {showForm && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ fontWeight: 800 }}>{editingId ? 'تعديل بيانات طالب' : 'تسجيل طالب جديد'}</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setShowForm(false)}>
                <X size={16} />
              </button>
            </div>

            {error && (
              <div className="scan-feedback err" style={{ marginBottom: '14px' }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label>اسم الطالب بالكامل *</label>
                  <input
                    className="input"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>كود الباركود *</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      className="input"
                      required
                      value={form.barcode}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      title="توليد كود جديد"
                      onClick={async () => {
                        const { barcode } = await api.getNextBarcode();
                        setForm({ ...form, barcode });
                      }}
                    >
                      <RefreshCw size={15} />
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label>رقم هاتف ولي الأمر *</label>
                  <input
                    className="input"
                    required
                    value={form.parent_phone}
                    onChange={(e) => setForm({ ...form, parent_phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>رقم هاتف الطالب</label>
                  <input
                    className="input"
                    value={form.student_phone}
                    onChange={(e) => setForm({ ...form, student_phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>اسم ولي الأمر</label>
                  <input
                    className="input"
                    value={form.parent_name}
                    onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>المرحلة الدراسية</label>
                  <select
                    className="select"
                    value={form.stage_id}
                    onChange={(e) => setForm({ ...form, stage_id: e.target.value, group_id: '' })}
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
                  <label>المجموعة</label>
                  <select
                    className="select"
                    value={form.group_id}
                    onChange={(e) => setForm({ ...form, group_id: e.target.value })}
                  >
                    <option value="">-- اختر المجموعة --</option>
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
                  <label>المدرسة</label>
                  <input
                    className="input"
                    value={form.school_name}
                    onChange={(e) => setForm({ ...form, school_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>العنوان</label>
                  <input
                    className="input"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>حالة الطالب</label>
                  <select
                    className="select"
                    value={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: Number(e.target.value) })}
                  >
                    <option value={1}>نشط</option>
                    <option value={0}>غير نشط / منسحب</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '12px' }}>
                <label>ملاحظات إضافية</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              {form.barcode && (
                <div style={{ textAlign: 'center', marginTop: '14px', padding: '10px', background: '#f8fafc', borderRadius: '10px' }}>
                  <BarcodeSvg value={form.barcode} height={42} />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>
                  إلغاء
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingId ? 'حفظ التعديلات' : 'حفظ الطالب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Full Report Modal */}
      {reportData && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: '820px' }}>
            <div className="modal-header no-print">
              <h3 style={{ fontWeight: 800 }}>التقرير الشامل للطالب</h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => {
                    try {
                      sendFullReportToParent(reportData);
                    } catch (err) {
                      alert(err.message);
                    }
                  }}
                >
                  <MessageCircle size={15} />
                  إرسال لولي الأمر (واتساب)
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                  <Printer size={15} />
                  طباعة التقرير
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => setReportData(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ marginBottom: '18px', padding: '14px', background: '#f8fafc', borderRadius: '10px' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>{reportData.student.full_name}</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                الباركود: {reportData.student.barcode} | المرحلة: {reportData.student.stage_name || '-'} | المجموعة:{' '}
                {reportData.student.group_name || '-'} | هاتف ولي الأمر: {reportData.student.parent_phone}
              </p>
              <div style={{ display: 'flex', gap: '16px', marginTop: '10px', flexWrap: 'wrap' }}>
                <span className="badge badge-success">
                  الحضور: {reportData.attendance.length} من {reportData.totalApplicableSessions} حصة
                </span>
                <span className="badge badge-primary">عدد الامتحانات: {reportData.exams.length}</span>
                <span className="badge badge-warning">التقييمات الشهرية: {reportData.evaluations.length}</span>
              </div>
            </div>

            <h4 style={{ marginBottom: '8px', fontWeight: 700 }}>نتائج الامتحانات</h4>
            {reportData.exams.length ? (
              <div className="table-wrap" style={{ marginBottom: '18px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>الامتحان</th>
                      <th>التاريخ</th>
                      <th>الدرجة</th>
                      <th>النسبة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.exams.map((ex) => {
                      const pct = Math.round((ex.score / ex.max_score) * 100);
                      const passed = ex.score >= ex.passing_score;
                      return (
                        <tr key={ex.id}>
                          <td>{ex.exam_title}</td>
                          <td>{ex.exam_date}</td>
                          <td>
                            {ex.score} / {ex.max_score}
                          </td>
                          <td>
                            <span className={`badge ${passed ? 'badge-success' : 'badge-danger'}`}>{pct}%</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', marginBottom: '16px', fontSize: '0.88rem' }}>
                لا توجد درجات امتحانات مسجلة.
              </p>
            )}

            <h4 style={{ marginBottom: '8px', fontWeight: 700 }}>التقييمات الشهرية</h4>
            {reportData.evaluations.length ? (
              <div className="table-wrap" style={{ marginBottom: '18px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>الشهر</th>
                      <th>السلوك</th>
                      <th>الواجبات</th>
                      <th>المشاركة</th>
                      <th>التقدير العام</th>
                      <th>ملاحظات المدرس</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.evaluations.map((ev) => (
                      <tr key={ev.id}>
                        <td>{ev.eval_month}</td>
                        <td>{ev.behavior_rating} / 5</td>
                        <td>{ev.homework_rating} / 5</td>
                        <td>{ev.participation_rating} / 5</td>
                        <td>
                          <span className="badge badge-primary">{ev.level_summary}</span>
                        </td>
                        <td>{ev.teacher_comment || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', marginBottom: '16px', fontSize: '0.88rem' }}>
                لا توجد تقييمات شهرية مسجلة.
              </p>
            )}

            <h4 style={{ marginBottom: '8px', fontWeight: 700 }}>سجل الحضور الأخير</h4>
            {reportData.attendance.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>الحصة</th>
                      <th>التاريخ</th>
                      <th>وقت التسجيل</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.attendance.slice(0, 15).map((a) => (
                      <tr key={a.id}>
                        <td>{a.session_title}</td>
                        <td>{a.session_date}</td>
                        <td>{a.scanned_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>لا يوجد سجل حضور بعد.</p>
            )}
          </div>
        </div>
      )}

      {/* WhatsApp Phone Chooser Modal */}
      {waStudent && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3 style={{ fontWeight: 800 }}>إرسال الكارنيه على واتساب</h3>
              <button className="btn btn-outline btn-sm" onClick={() => setWaStudent(null)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ marginBottom: '14px', color: 'var(--text-muted)' }}>
              اختر الرقم المراد إرسال كارنيه <strong>{waStudent.full_name}</strong> إليه:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {waStudent.student_phone && (
                <button
                  className="btn btn-success"
                  onClick={() => handleSendWhatsApp(waStudent, waStudent.student_phone)}
                >
                  <MessageCircle size={18} />
                  رقم الطالب: {waStudent.student_phone}
                </button>
              )}
              {waStudent.parent_phone && (
                <button
                  className="btn btn-primary"
                  onClick={() => handleSendWhatsApp(waStudent, waStudent.parent_phone)}
                >
                  <MessageCircle size={18} />
                  رقم ولي الأمر: {waStudent.parent_phone}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

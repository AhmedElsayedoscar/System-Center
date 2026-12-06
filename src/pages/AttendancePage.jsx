import { useEffect, useRef, useState } from 'react';
import { QrCode, Plus, Trash2, CheckCircle2, AlertTriangle, XCircle, UserCheck, Lock, Unlock, Download, FileText, Wallet, Edit3 } from 'lucide-react';
import { api } from '../api';
import { exportSessionAttendancePdf } from '../utils/pdfExport';

function playTone(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'ok') {
      osc.frequency.value = 880;
      gain.gain.value = 0.15;
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } else if (type === 'warn') {
      osc.frequency.value = 520;
      gain.gain.value = 0.15;
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.value = 220;
      gain.gain.value = 0.15;
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    }
  } catch {
    // Ignore audio errors if blocked
  }
}

export default function AttendancePage() {
  const [sessions, setSessions] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [sessionData, setSessionData] = useState(null);

  const [newSession, setNewSession] = useState({
    title: '',
    group_id: '',
    session_date: new Date().toISOString().slice(0, 10),
    session_fee: '',
  });
  const [showNewSession, setShowNewSession] = useState(false);

  const [barcodeInput, setBarcodeInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const scannerRef = useRef(null);

  const loadInit = async () => {
    const [sess, grps] = await Promise.all([api.getSessions(), api.getGroups()]);
    setSessions(sess);
    setGroups(grps);
    if (sess.length > 0 && !selectedSessionId) {
      setSelectedSessionId(String(sess[0].id));
    }
  };

  const loadAttendance = async (id) => {
    if (!id) {
      setSessionData(null);
      return;
    }
    const data = await api.getSessionAttendance(id);
    setSessionData(data);
  };

  useEffect(() => {
    loadInit();
  }, []);

  useEffect(() => {
    loadAttendance(selectedSessionId);
  }, [selectedSessionId]);

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!newSession.title.trim()) return;
    const created = await api.createSession({
      ...newSession,
      session_fee: Number(newSession.session_fee) || 0,
    });
    setShowNewSession(false);
    setNewSession({ title: '', group_id: '', session_date: new Date().toISOString().slice(0, 10), session_fee: '' });
    await loadInit();
    setSelectedSessionId(String(created.id));
    setTimeout(() => scannerRef.current?.focus(), 100);
  };

  const handleEditSessionFee = async () => {
    if (!selectedSessionId || !sessionData?.session) return;
    const current = sessionData.session.session_fee || 0;
    const input = prompt('أدخل سعر الحصة الجديد (ج.م):', String(current));
    if (input === null) return;
    const fee = Math.max(0, Number(input) || 0);
    const applyAll = (sessionData.present?.length || 0) > 0 && confirm('هل تريد تطبيق السعر الجديد على الطلاب المسجلين بالفعل في هذه الحصة أيضاً؟');
    await api.updateSessionFee(selectedSessionId, fee, applyAll);
    await Promise.all([loadInit(), loadAttendance(selectedSessionId)]);
  };

  const handleDeleteSession = async (id) => {
    if (!confirm('تحذير: حذف الحصة سيمسح سجل حضورها بالكامل! هل أنت متأكد من الحذف؟')) return;
    await api.deleteSession(id);
    setSelectedSessionId('');
    loadInit();
  };

  const handleExportCsv = () => {
    if (!sessionData) return;
    const rows = [['الباركود', 'اسم الطالب', 'المجموعة', 'هاتف ولي الأمر', 'الحالة', 'وقت التسجيل']];
    for (const p of sessionData.present || []) {
      rows.push([p.barcode, p.full_name, p.group_name || '-', p.parent_phone, 'حاضر', p.scanned_at || '']);
    }
    for (const a of sessionData.absent || []) {
      rows.push([a.barcode, a.full_name, a.group_name || '-', a.parent_phone, 'غائب', '-']);
    }
    const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `حضور-${sessionData.session.session_date}-${sessionData.session.title}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleClose = async () => {
    if (!selectedSessionId) return;
    await api.toggleSessionClose(selectedSessionId);
    await Promise.all([loadInit(), loadAttendance(selectedSessionId)]);
  };

  const submitBarcode = async (code) => {
    const trimmed = code.trim();
    if (!trimmed || !selectedSessionId) return;

    try {
      const res = await api.scanAttendance({ session_id: Number(selectedSessionId), barcode: trimmed });
      if (res.alreadyScanned) {
        playTone('warn');
        setFeedback({ type: 'warn', ...res });
      } else {
        playTone('ok');
        setFeedback({ type: 'ok', ...res });
      }
      loadAttendance(selectedSessionId);
    } catch (err) {
      playTone('err');
      setFeedback({ type: 'err', message: err.message });
    } finally {
      setBarcodeInput('');
      scannerRef.current?.focus();
    }
  };

  const handleScanSubmit = (e) => {
    e.preventDefault();
    submitBarcode(barcodeInput);
  };

  const handleRemoveAttendance = async (id) => {
    await api.deleteAttendance(id);
    loadAttendance(selectedSessionId);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">تسجيل الحضور بالباركود</h2>
          <p className="page-subtitle">وصّل قارئ الباركود USB وامسح كارنيه الطالب مباشرة</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowNewSession(!showNewSession)}>
          <Plus size={18} />
          إنشاء حصة جديدة
        </button>
      </div>

      {showNewSession && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h3 style={{ marginBottom: '12px', fontWeight: 700 }}>حصة جديدة</h3>
          <form onSubmit={handleCreateSession} className="form-grid">
            <div className="form-group">
              <label>عنوان الحصة *</label>
              <input
                className="input"
                required
                placeholder="مثال: الحصة الثالثة - تفاضل"
                value={newSession.title}
                onChange={(e) => setNewSession({ ...newSession, title: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>المجموعة (اختياري)</label>
              <select
                className="select"
                value={newSession.group_id}
                onChange={(e) => setNewSession({ ...newSession, group_id: e.target.value })}
              >
                <option value="">حصة عامة (كل المجموعات)</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>التاريخ *</label>
              <input
                type="date"
                className="input"
                required
                value={newSession.session_date}
                onChange={(e) => setNewSession({ ...newSession, session_date: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>سعر الحصة (ج.م)</label>
              <input
                type="number"
                min="0"
                step="1"
                className="input"
                placeholder="مثال: 50"
                value={newSession.session_fee}
                onChange={(e) => setNewSession({ ...newSession, session_fee: e.target.value })}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
              <button type="submit" className="btn btn-primary">
                بدء الحصة
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowNewSession(false)}>
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Session Selector */}
      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <label style={{ fontWeight: 700 }}>الحصة الحالية:</label>
          <select
            className="select"
            style={{ maxWidth: '420px' }}
            value={selectedSessionId}
            onChange={(e) => {
              setSelectedSessionId(e.target.value);
              setFeedback(null);
              setTimeout(() => scannerRef.current?.focus(), 100);
            }}
          >
            <option value="">-- اختر حصة --</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.session_date} | {s.title} {s.group_name ? `(${s.group_name})` : '(عام)'} - [{s.present_count} حاضر{Number(s.session_fee) > 0 ? ` • ${s.session_fee} ج.م` : ''}]
                {s.is_closed ? ' 🔒 مقفولة' : ''}
              </option>
            ))}
          </select>
          {selectedSessionId && (
            <>
              <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 10px', fontSize: '0.86rem' }}>
                <Wallet size={14} />
                سعر الحصة: {Number(sessionData?.session?.session_fee || 0)} ج.م | إيراد الحصة: {Number(sessionData?.session?.total_revenue || 0)} ج.م
              </span>
              <button
                className="btn btn-outline btn-sm"
                onClick={handleEditSessionFee}
                title="تعديل سعر الحصة"
              >
                <Edit3 size={14} />
                تعديل السعر
              </button>
              <button
                className={`btn btn-sm ${sessionData?.session?.is_closed ? 'btn-success' : 'btn-outline'}`}
                onClick={handleToggleClose}
                title={sessionData?.session?.is_closed ? 'إعادة فتح تسجيل الحضور' : 'إنهاء وقفل تسجيل الحضور لهذه الحصة'}
              >
                {sessionData?.session?.is_closed ? <Unlock size={15} /> : <Lock size={15} />}
                {sessionData?.session?.is_closed ? 'إعادة فتح الحضور' : 'إنهاء حضور الحصة'}
              </button>
              <button
                className="btn btn-danger btn-sm"
                onClick={() => handleDeleteSession(selectedSessionId)}
                title="حذف الحصة"
              >
                <Trash2 size={15} />
                حذف الحصة
              </button>
            </>
          )}
        </div>
      </div>

      {selectedSessionId ? (
        <>
          {/* USB Barcode Scanner Box */}
          {sessionData?.session?.is_closed ? (
            <div className="scanner-box" style={{ borderColor: '#d97706', background: '#fffbeb' }}>
              <Lock size={42} color="#d97706" style={{ marginBottom: '8px' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#92400e' }}>
                تم إنهاء وقفل حضور الحصة
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#b45309', marginBottom: '14px' }}>
                تم إغلاق التسجيل لهذه الحصة (الحضور: {sessionData?.present?.length || 0} طالب
                {sessionData?.session?.group_id ? ` | الغياب: ${sessionData?.absent?.length || 0} طالب` : ''}).
                اضغط على زر إعادة الفتح إذا أردت السماح بالتسجيل مرة أخرى.
              </p>
              <button className="btn btn-primary" onClick={handleToggleClose}>
                <Unlock size={18} />
                إعادة فتح الحضور للحصة
              </button>
            </div>
          ) : (
            <div className="scanner-box" onClick={() => scannerRef.current?.focus()}>
              <QrCode size={42} color="#4f46e5" style={{ marginBottom: '8px' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>جاهز لاستقبال قراءة الباركود USB</h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                امسح كارنيه الطالب بالجهاز، أو اكتب الكود واضغط Enter
              </p>
              <form onSubmit={handleScanSubmit}>
                <input
                  ref={scannerRef}
                  autoFocus
                  className="input scanner-input"
                  placeholder="امسح الباركود هنا..."
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                />
              </form>
              <div style={{ marginTop: '14px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleClose();
                  }}
                >
                  <Lock size={15} />
                  إنهاء حضور الحصة
                </button>
              </div>

            {feedback && (
              <div className={`scan-feedback ${feedback.type}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {feedback.type === 'ok' && <CheckCircle2 size={28} />}
                  {feedback.type === 'warn' && <AlertTriangle size={28} />}
                  {feedback.type === 'err' && <XCircle size={28} />}
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{feedback.message}</div>
                    {feedback.student && (
                      <div style={{ fontSize: '0.88rem', marginTop: '2px' }}>
                        المرحلة: {feedback.student.stage_name || '-'} | المجموعة:{' '}
                        {feedback.student.group_name || '-'} | ولي الأمر: {feedback.student.parent_phone}
                        {feedback.groupMismatch && (
                          <span className="badge badge-warning" style={{ marginRight: '8px' }}>
                            تنبيه: الطالب مسجل في مجموعة أخرى!
                          </span>
                        )}
                      </div>
                    )}
                    {feedback.lastExam && (
                      <div style={{ fontSize: '0.84rem', marginTop: '4px' }}>
                        آخر امتحان ({feedback.lastExam.title}):{' '}
                        <strong>
                          {feedback.lastExam.score} / {feedback.lastExam.max_score}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            </div>
          )}

          {/* Present & Absent Lists */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ fontWeight: 700 }}>الحضور ({sessionData?.present?.length || 0})</h3>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button className="btn btn-primary btn-sm" onClick={() => exportSessionAttendancePdf(sessionData)}>
                    <FileText size={14} />
                    تصدير PDF
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={handleExportCsv}>
                    <Download size={14} />
                    تصدير إكسل
                  </button>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>الباركود</th>
                      <th>الطالب</th>
                      <th>المجموعة</th>
                      <th>المدفوع</th>
                      <th>الوقت</th>
                      <th>إزالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessionData?.present?.map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontFamily: 'monospace' }}>{p.barcode}</td>
                        <td style={{ fontWeight: 700 }}>{p.full_name}</td>
                        <td>{p.group_name || '-'}</td>
                        <td style={{ fontWeight: 700, color: '#15803d' }}>
                          {Number(p.fee_paid || 0)} ج.م
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {p.scanned_at?.slice(11, 16) || ''}
                        </td>
                        <td>
                          <button className="btn btn-danger btn-sm" onClick={() => handleRemoveAttendance(p.id)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!sessionData?.present?.length && (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                          لم يتم تسجيل حضور أي طالب في هذه الحصة بعد
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {sessionData?.session?.group_id && (
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ fontWeight: 700, color: 'var(--danger)' }}>
                    الغياب من المجموعة ({sessionData?.absent?.length || 0})
                  </h3>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>الطالب</th>
                        <th>هاتف ولي الأمر</th>
                        <th>تحضير يدوي</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessionData?.absent?.map((st) => (
                        <tr key={st.id}>
                          <td style={{ fontWeight: 600 }}>{st.full_name}</td>
                          <td>{st.parent_phone}</td>
                          <td>
                            <button
                              className="btn btn-outline btn-sm"
                              disabled={Boolean(sessionData?.session?.is_closed)}
                              onClick={() => submitBarcode(st.barcode)}
                            >
                              <UserCheck size={14} />
                              تحضير
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!sessionData?.absent?.length && (
                        <tr>
                          <td colSpan="3" style={{ textAlign: 'center', color: 'var(--success)' }}>
                            جميع طلاب المجموعة حاضرون!
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          قم بإنشاء حصة جديدة أو اختر حصة من القائمة لبدء تسجيل الحضور بالباركود.
        </div>
      )}
    </div>
  );
}

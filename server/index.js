import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import db, {
  generateNextBarcode,
  backupDatabase,
  listBackups,
  restoreDatabaseFromBuffer,
  dbPath,
  dataDir,
} from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Serve built frontend in production
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

// Helper to handle SQLite errors cleanly
function handleError(res, err) {
  console.error(err);
  if (err.message?.includes('UNIQUE constraint failed')) {
    return res.status(409).json({ error: 'هذه البيانات مسجلة بالفعل (تكرار قيمة فريدة).' });
  }
  return res.status(500).json({ error: err.message || 'حدث خطأ في الخادم' });
}

// ==================== DASHBOARD ====================
app.get('/api/dashboard', (req, res) => {
  try {
    const totalStudents = db.prepare('SELECT COUNT(*) AS count FROM students WHERE is_active = 1').get().count;
    const totalGroups = db.prepare('SELECT COUNT(*) AS count FROM groups').get().count;
    const totalExams = db.prepare('SELECT COUNT(*) AS count FROM exams').get().count;

    const today = new Date().toISOString().slice(0, 10);
    const todayAttendance = db.prepare(`
      SELECT COUNT(*) AS count FROM attendance a
      JOIN sessions s ON s.id = a.session_id
      WHERE s.session_date = ?
    `).get(today).count;

    const recentSessions = db.prepare(`
      SELECT s.*, g.name AS group_name,
        (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS present_count
      FROM sessions s
      LEFT JOIN groups g ON g.id = s.group_id
      ORDER BY s.session_date DESC, s.id DESC
      LIMIT 5
    `).all();

    const recentExams = db.prepare(`
      SELECT e.*, g.name AS group_name, st.name AS stage_name,
        (SELECT COUNT(*) FROM exam_results r WHERE r.exam_id = e.id) AS graded_count,
        (SELECT ROUND(AVG(r.score), 1) FROM exam_results r WHERE r.exam_id = e.id) AS avg_score
      FROM exams e
      LEFT JOIN groups g ON g.id = e.group_id
      LEFT JOIN stages st ON st.id = e.stage_id
      ORDER BY e.exam_date DESC, e.id DESC
      LIMIT 5
    `).all();

    res.json({
      stats: { totalStudents, totalGroups, totalExams, todayAttendance },
      recentSessions,
      recentExams,
    });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== STAGES ====================
app.get('/api/stages', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM students st WHERE st.stage_id = s.id AND st.is_active = 1) AS student_count
      FROM stages s ORDER BY s.id ASC
    `).all();
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/stages', (req, res) => {
  try {
    const { name } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'اسم المرحلة مطلوب' });
    const info = db.prepare('INSERT INTO stages (name) VALUES (?)').run(name.trim());
    res.status(201).json({ id: Number(info.lastInsertRowid), name: name.trim() });
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/stages/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM stages WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== GROUPS ====================
app.get('/api/groups', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT g.*, st.name AS stage_name,
        (SELECT COUNT(*) FROM students s WHERE s.group_id = g.id AND s.is_active = 1) AS student_count
      FROM groups g
      LEFT JOIN stages st ON st.id = g.stage_id
      ORDER BY g.id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/groups', (req, res) => {
  try {
    const { name, stage_id, schedule, monthly_fee } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'اسم المجموعة مطلوب' });
    const info = db.prepare(
      'INSERT INTO groups (name, stage_id, schedule, monthly_fee) VALUES (?, ?, ?, ?)'
    ).run(name.trim(), stage_id || null, schedule || '', Number(monthly_fee) || 0);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/groups/:id', (req, res) => {
  try {
    const { name, stage_id, schedule, monthly_fee } = req.body;
    db.prepare(
      'UPDATE groups SET name = ?, stage_id = ?, schedule = ?, monthly_fee = ? WHERE id = ?'
    ).run(name.trim(), stage_id || null, schedule || '', Number(monthly_fee) || 0, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/groups/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM groups WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== STUDENTS ====================
app.get('/api/students', (req, res) => {
  try {
    const { search = '', stage_id = '', group_id = '', active = '1' } = req.query;
    const conditions = [];
    const params = [];

    if (active !== 'all') {
      conditions.push('s.is_active = ?');
      params.push(Number(active));
    }
    if (stage_id) {
      conditions.push('s.stage_id = ?');
      params.push(Number(stage_id));
    }
    if (group_id) {
      conditions.push('s.group_id = ?');
      params.push(Number(group_id));
    }
    if (search.trim()) {
      conditions.push('(s.full_name LIKE ? OR s.barcode LIKE ? OR s.parent_phone LIKE ? OR s.student_phone LIKE ?)');
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT s.*, st.name AS stage_name, g.name AS group_name
      FROM students s
      LEFT JOIN stages st ON st.id = s.stage_id
      LEFT JOIN groups g ON g.id = s.group_id
      ${whereClause}
      ORDER BY s.id DESC
    `).all(...params);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/students/next-barcode', (req, res) => {
  try {
    res.json({ barcode: generateNextBarcode() });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/students/barcode/:code', (req, res) => {
  try {
    const student = db.prepare(`
      SELECT s.*, st.name AS stage_name, g.name AS group_name
      FROM students s
      LEFT JOIN stages st ON st.id = s.stage_id
      LEFT JOIN groups g ON g.id = s.group_id
      WHERE s.barcode = ?
    `).get(req.params.code.trim());
    if (!student) return res.status(404).json({ error: 'لا يوجد طالب بهذا الباركود' });
    res.json(student);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/students', (req, res) => {
  try {
    const {
      barcode,
      full_name,
      student_phone,
      parent_phone,
      parent_name,
      stage_id,
      group_id,
      school_name,
      address,
      notes,
    } = req.body;

    if (!full_name?.trim() || !parent_phone?.trim()) {
      return res.status(400).json({ error: 'اسم الطالب ورقم ولي الأمر مطلوبان' });
    }

    const finalBarcode = barcode?.trim() || generateNextBarcode();
    const info = db.prepare(`
      INSERT INTO students (
        barcode, full_name, student_phone, parent_phone, parent_name,
        stage_id, group_id, school_name, address, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      finalBarcode,
      full_name.trim(),
      student_phone?.trim() || '',
      parent_phone.trim(),
      parent_name?.trim() || '',
      stage_id || null,
      group_id || null,
      school_name?.trim() || '',
      address?.trim() || '',
      notes?.trim() || ''
    );

    const created = db.prepare(`
      SELECT s.*, st.name AS stage_name, g.name AS group_name
      FROM students s
      LEFT JOIN stages st ON st.id = s.stage_id
      LEFT JOIN groups g ON g.id = s.group_id
      WHERE s.id = ?
    `).get(info.lastInsertRowid);

    res.status(201).json(created);
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/students/:id', (req, res) => {
  try {
    const {
      barcode,
      full_name,
      student_phone,
      parent_phone,
      parent_name,
      stage_id,
      group_id,
      school_name,
      address,
      notes,
      is_active,
    } = req.body;

    if (!full_name?.trim() || !parent_phone?.trim()) {
      return res.status(400).json({ error: 'اسم الطالب ورقم ولي الأمر مطلوبان' });
    }

    db.prepare(`
      UPDATE students SET
        barcode = ?, full_name = ?, student_phone = ?, parent_phone = ?,
        parent_name = ?, stage_id = ?, group_id = ?, school_name = ?,
        address = ?, notes = ?, is_active = ?
      WHERE id = ?
    `).run(
      barcode.trim(),
      full_name.trim(),
      student_phone?.trim() || '',
      parent_phone.trim(),
      parent_name?.trim() || '',
      stage_id || null,
      group_id || null,
      school_name?.trim() || '',
      address?.trim() || '',
      notes?.trim() || '',
      is_active === undefined ? 1 : Number(is_active),
      req.params.id
    );

    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/students/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// Full Student Report (Attendance + Exams + Monthly Evaluations)
app.get('/api/students/:id/report', (req, res) => {
  try {
    const student = db.prepare(`
      SELECT s.*, st.name AS stage_name, g.name AS group_name
      FROM students s
      LEFT JOIN stages st ON st.id = s.stage_id
      LEFT JOIN groups g ON g.id = s.group_id
      WHERE s.id = ?
    `).get(req.params.id);

    if (!student) return res.status(404).json({ error: 'الطالب غير موجود' });

    const attendance = db.prepare(`
      SELECT a.*, se.title AS session_title, se.session_date
      FROM attendance a
      JOIN sessions se ON se.id = a.session_id
      WHERE a.student_id = ?
      ORDER BY se.session_date DESC, a.id DESC
    `).all(req.params.id);

    // Total sessions applicable to student's group (or general)
    const totalApplicableSessions = db.prepare(`
      SELECT COUNT(*) AS count FROM sessions
      WHERE group_id IS NULL OR group_id = ?
    `).get(student.group_id || -1).count;

    const exams = db.prepare(`
      SELECT r.*, e.title AS exam_title, e.exam_type, e.exam_date, e.max_score, e.passing_score
      FROM exam_results r
      JOIN exams e ON e.id = r.exam_id
      WHERE r.student_id = ?
      ORDER BY e.exam_date DESC, r.id DESC
    `).all(req.params.id);

    const evaluations = db.prepare(`
      SELECT * FROM monthly_evaluations
      WHERE student_id = ?
      ORDER BY eval_month DESC
    `).all(req.params.id);

    res.json({
      student,
      attendance,
      totalApplicableSessions,
      exams,
      evaluations,
    });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== SESSIONS & ATTENDANCE ====================
app.get('/api/sessions', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT s.*, g.name AS group_name,
        (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id) AS present_count,
        COALESCE((SELECT SUM(a.fee_paid) FROM attendance a WHERE a.session_id = s.id), 0) AS total_revenue
      FROM sessions s
      LEFT JOIN groups g ON g.id = s.group_id
      ORDER BY s.session_date DESC, s.id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/sessions', (req, res) => {
  try {
    const { title, group_id, session_date, session_fee = 0, notes = '' } = req.body;
    if (!title?.trim() || !session_date) {
      return res.status(400).json({ error: 'عنوان الحصة والتاريخ مطلوبان' });
    }
    const fee = Math.max(0, Number(session_fee) || 0);
    const info = db.prepare(
      'INSERT INTO sessions (title, group_id, session_date, session_fee, notes) VALUES (?, ?, ?, ?, ?)'
    ).run(title.trim(), group_id || null, session_date, fee, notes || '');
    const created = db.prepare(`
      SELECT s.*, g.name AS group_name, 0 AS present_count, 0 AS total_revenue
      FROM sessions s
      LEFT JOIN groups g ON g.id = s.group_id
      WHERE s.id = ?
    `).get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    handleError(res, err);
  }
});

app.patch('/api/sessions/:id/fee', (req, res) => {
  try {
    const fee = Math.max(0, Number(req.body.session_fee) || 0);
    const session = db.prepare('SELECT id FROM sessions WHERE id = ?').get(req.params.id);
    if (!session) return res.status(404).json({ error: 'الحصة غير موجودة' });
    db.prepare('UPDATE sessions SET session_fee = ? WHERE id = ?').run(fee, req.params.id);
    if (req.body.applyToExisting) {
      db.prepare('UPDATE attendance SET fee_paid = ? WHERE session_id = ?').run(fee, req.params.id);
    }
    res.json({ ok: true, session_fee: fee });
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/sessions/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

app.patch('/api/sessions/:id/toggle-close', (req, res) => {
  try {
    const session = db.prepare('SELECT id, is_closed FROM sessions WHERE id = ?').get(req.params.id);
    if (!session) return res.status(404).json({ error: 'الحصة غير موجودة' });
    const nextState = session.is_closed ? 0 : 1;
    db.prepare('UPDATE sessions SET is_closed = ? WHERE id = ?').run(nextState, req.params.id);
    if (nextState === 1) {
      backupDatabase();
    }
    res.json({ ok: true, is_closed: nextState });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/sessions/:id/attendance', (req, res) => {
  try {
    const session = db.prepare(`
      SELECT s.*, g.name AS group_name,
        COALESCE((SELECT SUM(a.fee_paid) FROM attendance a WHERE a.session_id = s.id), 0) AS total_revenue
      FROM sessions s LEFT JOIN groups g ON g.id = s.group_id
      WHERE s.id = ?
    `).get(req.params.id);
    if (!session) return res.status(404).json({ error: 'الحصة غير موجودة' });

    const present = db.prepare(`
      SELECT a.*, st.full_name, st.barcode, st.parent_phone, st.student_phone,
        grp.name AS group_name, stg.name AS stage_name
      FROM attendance a
      JOIN students st ON st.id = a.student_id
      LEFT JOIN groups grp ON grp.id = st.group_id
      LEFT JOIN stages stg ON stg.id = st.stage_id
      WHERE a.session_id = ?
      ORDER BY a.scanned_at DESC, a.id DESC
    `).all(req.params.id);

    // Also return absent students if session is linked to a group
    let absent = [];
    if (session.group_id) {
      absent = db.prepare(`
        SELECT st.*, grp.name AS group_name, stg.name AS stage_name
        FROM students st
        LEFT JOIN groups grp ON grp.id = st.group_id
        LEFT JOIN stages stg ON stg.id = st.stage_id
        WHERE st.group_id = ? AND st.is_active = 1
          AND st.id NOT IN (SELECT student_id FROM attendance WHERE session_id = ?)
        ORDER BY st.full_name ASC
      `).all(session.group_id, req.params.id);
    }

    res.json({ session, present, absent });
  } catch (err) {
    handleError(res, err);
  }
});

// USB Barcode Scan endpoint
app.post('/api/attendance/scan', (req, res) => {
  try {
    const { session_id, barcode, status = 'present' } = req.body;
    if (!session_id || !barcode?.trim()) {
      return res.status(400).json({ error: 'رقم الحصة والباركود مطلوبان' });
    }

    const code = barcode.trim();
    const student = db.prepare(`
      SELECT s.*, st.name AS stage_name, g.name AS group_name
      FROM students s
      LEFT JOIN stages st ON st.id = s.stage_id
      LEFT JOIN groups g ON g.id = s.group_id
      WHERE s.barcode = ?
    `).get(code);

    if (!student) {
      return res.status(404).json({ error: `لم يتم العثور على طالب بالباركود: ${code}` });
    }

    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(session_id);
    if (!session) {
      return res.status(404).json({ error: 'الحصة المحددة غير موجودة' });
    }
    if (session.is_closed) {
      return res.status(403).json({ error: 'تم قفل تسجيل الحضور لهذه الحصة' });
    }

    const existing = db.prepare(
      'SELECT * FROM attendance WHERE session_id = ? AND student_id = ?'
    ).get(session_id, student.id);

    if (existing) {
      return res.status(200).json({
        alreadyScanned: true,
        message: `الطالب "${student.full_name}" مسجل حضور بالفعل في هذه الحصة`,
        student,
        attendance: existing,
        groupMismatch: session.group_id && student.group_id !== session.group_id,
      });
    }

    const feePaid = Math.max(0, Number(session.session_fee) || 0);
    const info = db.prepare(
      'INSERT INTO attendance (session_id, student_id, status, fee_paid) VALUES (?, ?, ?, ?)'
    ).run(session_id, student.id, status, feePaid);

    const record = db.prepare('SELECT * FROM attendance WHERE id = ?').get(info.lastInsertRowid);
    const sessionTotal = db.prepare(
      'SELECT COALESCE(SUM(fee_paid), 0) AS total_revenue, COUNT(*) AS present_count FROM attendance WHERE session_id = ?'
    ).get(session_id);

    // Fetch latest exam score for quick feedback on scan
    const lastExam = db.prepare(`
      SELECT r.score, e.max_score, e.title
      FROM exam_results r
      JOIN exams e ON e.id = r.exam_id
      WHERE r.student_id = ?
      ORDER BY e.exam_date DESC, r.id DESC
      LIMIT 1
    `).get(student.id);

    res.status(201).json({
      alreadyScanned: false,
      message: feePaid > 0
        ? `تم تسجيل حضور: ${student.full_name} (+${feePaid} ج.م)`
        : `تم تسجيل حضور: ${student.full_name}`,
      student,
      attendance: record,
      fee_paid: feePaid,
      session_fee: feePaid,
      session_total_revenue: sessionTotal.total_revenue,
      session_present_count: sessionTotal.present_count,
      lastExam,
      groupMismatch: Boolean(session.group_id && student.group_id !== session.group_id),
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/attendance/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM attendance WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== DAILY CLOSING (التقفيل اليومي) ====================
app.get('/api/daily-closing', (req, res) => {
  try {
    const today = new Date().toLocaleDateString('en-CA');
    const targetDate = (req.query.date || '').trim() || today;

    const sessions = db.prepare(`
      SELECT s.id, s.title, s.session_date, s.session_fee, s.is_closed, g.name AS group_name,
        COUNT(a.id) AS present_count,
        COALESCE(SUM(a.fee_paid), 0) AS session_revenue
      FROM sessions s
      LEFT JOIN groups g ON g.id = s.group_id
      LEFT JOIN attendance a ON a.session_id = s.id
      WHERE s.session_date = ?
      GROUP BY s.id
      ORDER BY s.id ASC
    `).all(targetDate);

    const totalRevenue = sessions.reduce((sum, s) => sum + (Number(s.session_revenue) || 0), 0);
    const totalPresent = sessions.reduce((sum, s) => sum + (Number(s.present_count) || 0), 0);

    const recentDays = db.prepare(`
      SELECT s.session_date,
        COUNT(DISTINCT s.id) AS sessions_count,
        COUNT(a.id) AS total_present,
        COALESCE(SUM(a.fee_paid), 0) AS total_revenue
      FROM sessions s
      LEFT JOIN attendance a ON a.session_id = s.id
      GROUP BY s.session_date
      ORDER BY s.session_date DESC
      LIMIT 14
    `).all();

    res.json({
      date: targetDate,
      today,
      sessions,
      sessions_count: sessions.length,
      total_present: totalPresent,
      total_revenue: totalRevenue,
      recent_days: recentDays,
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/daily-closing/pdf', async (req, res) => {
  try {
    const today = new Date().toLocaleDateString('en-CA');
    const targetDate = (req.query.date || '').trim() || today;

    const sessions = db.prepare(`
      SELECT s.id, s.title, s.session_date, s.session_fee, s.is_closed, g.name AS group_name,
        COUNT(a.id) AS present_count,
        COALESCE(SUM(a.fee_paid), 0) AS session_revenue
      FROM sessions s
      LEFT JOIN groups g ON g.id = s.group_id
      LEFT JOIN attendance a ON a.session_id = s.id
      WHERE s.session_date = ?
      GROUP BY s.id
      ORDER BY s.id ASC
    `).all(targetDate);

    const totalRevenue = sessions.reduce((sum, s) => sum + (Number(s.session_revenue) || 0), 0);
    const totalPresent = sessions.reduce((sum, s) => sum + (Number(s.present_count) || 0), 0);

    const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rowsHtml = sessions.map((s, i) => `
      <tr>
        <td class="center">${i + 1}</td>
        <td class="bold">${esc(s.title)}</td>
        <td>${esc(s.group_name || 'حصة عامة')}</td>
        <td class="center">${s.is_closed ? 'مقفولة' : 'مفتوحة'}</td>
        <td class="center">${Number(s.session_fee || 0)} ج.م</td>
        <td class="center">${s.present_count} طالب</td>
        <td class="center bold" style="color:#15803d">${Number(s.session_revenue || 0)} ج.م</td>
      </tr>
    `).join('');

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>التقفيل اليومي - ${esc(targetDate)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #0f172a; margin: 0; font-size: 12px; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #4f46e5; padding-bottom: 10px; margin-bottom: 16px; }
  .header h1 { margin: 0; font-size: 20px; color: #1e1b4b; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
  .stat { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; text-align: center; }
  .stat.total { background: #ecfdf5; border: 2px solid #16a34a; }
  .stat b { display: block; font-size: 17px; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th { background: #1e1b4b; color: #fff; padding: 8px; text-align: right; border: 1px solid #334155; font-size: 11px; }
  td { padding: 7px 8px; border: 1px solid #cbd5e1; font-size: 11.5px; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  tfoot td { background: #f0fdf4; font-weight: 800; font-size: 12.5px; }
  .center { text-align: center; }
  .bold { font-weight: 700; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>أكاديمية الماهر — التقفيل اليومي</h1>
      <div style="color:#475569;margin-top:3px;">مع مستر بدر • تاريخ: <b>${esc(targetDate)}</b></div>
    </div>
    <div style="font-size:11px;color:#475569;">وقت الإصدار: ${esc(new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }))}</div>
  </div>

  <div class="stats">
    <div class="stat total">توتال الفلوس (التقفيل اليومي)<b style="color:#15803d">${totalRevenue} ج.م</b></div>
    <div class="stat">عدد الحصص<b>${sessions.length} حصة</b></div>
    <div class="stat">إجمالي الحضور<b>${totalPresent} طالب</b></div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="center">#</th>
        <th>اسم الحصة</th>
        <th>المجموعة</th>
        <th class="center">الحالة</th>
        <th class="center">سعر الحصة</th>
        <th class="center">عدد الحضور</th>
        <th class="center">إيراد الحصة</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="7" class="center">لا توجد حصص مسجلة في هذا اليوم</td></tr>'}
    </tbody>
    ${sessions.length > 0 ? `
      <tfoot>
        <tr>
          <td colspan="5" style="text-align:left">إجمالي التقفيل اليومي (توتال الفلوس):</td>
          <td class="center">${totalPresent} طالب</td>
          <td class="center" style="color:#15803d">${totalRevenue} ج.م</td>
        </tr>
      </tfoot>
    ` : ''}
  </table>
</body>
</html>`;

    const candidates = [
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ];
    const browserPath = candidates.find((p) => fs.existsSync(p));
    if (!browserPath) {
      return res.status(500).json({ error: 'تعذر العثور على Edge أو Chrome لتوليد ملف PDF' });
    }

    const os = await import('node:os');
    const { execFileSync } = await import('node:child_process');
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const tmpHtml = path.join(os.default.tmpdir(), `center-closing-${stamp}.html`);
    const tmpPdf = path.join(os.default.tmpdir(), `center-closing-${stamp}.pdf`);
    const tmpProf = path.join(os.default.tmpdir(), `center-edge-${stamp}`);

    try {
      fs.writeFileSync(tmpHtml, html, 'utf8');
      const fileUrl = 'file:///' + tmpHtml.replace(/\\/g, '/');
      execFileSync(
        browserPath,
        [
          '--headless=new',
          '--disable-gpu',
          '--no-sandbox',
          `--user-data-dir=${tmpProf}`,
          '--no-pdf-header-footer',
          `--print-to-pdf=${tmpPdf}`,
          fileUrl,
        ],
        { timeout: 30000, windowsHide: true }
      );
      const pdfBuf = fs.readFileSync(tmpPdf);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="daily-closing-${targetDate}.pdf"`);
      res.send(pdfBuf);
    } finally {
      try { if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml); } catch {}
      try { if (fs.existsSync(tmpPdf)) fs.unlinkSync(tmpPdf); } catch {}
      try { if (fs.existsSync(tmpProf)) fs.rmSync(tmpProf, { recursive: true, force: true }); } catch {}
    }
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== EXAMS & RESULTS ====================
app.get('/api/exams', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT e.*, st.name AS stage_name, g.name AS group_name,
        (SELECT COUNT(*) FROM exam_results r WHERE r.exam_id = e.id) AS graded_count,
        (SELECT ROUND(AVG(r.score), 1) FROM exam_results r WHERE r.exam_id = e.id) AS avg_score
      FROM exams e
      LEFT JOIN stages st ON st.id = e.stage_id
      LEFT JOIN groups g ON g.id = e.group_id
      ORDER BY e.exam_date DESC, e.id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/exams', (req, res) => {
  try {
    const { title, exam_type = 'monthly', stage_id, group_id, exam_date, max_score = 100, passing_score = 50, notes = '' } = req.body;
    if (!title?.trim() || !exam_date) {
      return res.status(400).json({ error: 'اسم الامتحان وتاريخه مطلوبان' });
    }
    const info = db.prepare(`
      INSERT INTO exams (title, exam_type, stage_id, group_id, exam_date, max_score, passing_score, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      title.trim(),
      exam_type,
      stage_id || null,
      group_id || null,
      exam_date,
      Number(max_score) || 100,
      Number(passing_score) || 50,
      notes
    );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/exams/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM exams WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/exams/:id/results', (req, res) => {
  try {
    const exam = db.prepare(`
      SELECT e.*, st.name AS stage_name, g.name AS group_name
      FROM exams e
      LEFT JOIN stages st ON st.id = e.stage_id
      LEFT JOIN groups g ON g.id = e.group_id
      WHERE e.id = ?
    `).get(req.params.id);
    if (!exam) return res.status(404).json({ error: 'الامتحان غير موجود' });

    // Get all eligible students (filtered by group or stage if specified, else all active)
    const conditions = ['s.is_active = 1'];
    const params = [];
    if (exam.group_id) {
      conditions.push('s.group_id = ?');
      params.push(exam.group_id);
    } else if (exam.stage_id) {
      conditions.push('s.stage_id = ?');
      params.push(exam.stage_id);
    }

    const students = db.prepare(`
      SELECT s.id AS student_id, s.full_name, s.barcode, s.student_phone, s.parent_phone,
        grp.name AS group_name, stg.name AS stage_name,
        r.id AS result_id, r.score, r.notes AS result_notes, r.graded_at
      FROM students s
      LEFT JOIN groups grp ON grp.id = s.group_id
      LEFT JOIN stages stg ON stg.id = s.stage_id
      LEFT JOIN exam_results r ON r.student_id = s.id AND r.exam_id = ?
      WHERE ${conditions.join(' AND ')}
      ORDER BY r.score DESC NULLS LAST, s.full_name ASC
    `).all(req.params.id, ...params);

    res.json({ exam, students });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/exams/:id/results', (req, res) => {
  try {
    const { student_id, score, notes = '' } = req.body;
    if (!student_id || score === undefined || score === '') {
      return res.status(400).json({ error: 'الطالب والدرجة مطلوبان' });
    }

    db.prepare(`
      INSERT INTO exam_results (exam_id, student_id, score, notes, graded_at)
      VALUES (?, ?, ?, ?, datetime('now', 'localtime'))
      ON CONFLICT(exam_id, student_id) DO UPDATE SET
        score = excluded.score,
        notes = excluded.notes,
        graded_at = datetime('now', 'localtime')
    `).run(req.params.id, student_id, Number(score), notes);

    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== MONTHLY EVALUATIONS ====================
app.get('/api/evaluations', (req, res) => {
  try {
    const { month, group_id = '', stage_id = '' } = req.query;
    const evalMonth = month || new Date().toISOString().slice(0, 7);

    const conditions = ['s.is_active = 1'];
    const params = [evalMonth];
    if (group_id) {
      conditions.push('s.group_id = ?');
      params.push(Number(group_id));
    }
    if (stage_id) {
      conditions.push('s.stage_id = ?');
      params.push(Number(stage_id));
    }

    const rows = db.prepare(`
      SELECT s.id AS student_id, s.full_name, s.barcode, s.parent_phone,
        grp.name AS group_name, stg.name AS stage_name,
        ev.id AS eval_id, ev.eval_month,
        ev.behavior_rating, ev.homework_rating, ev.participation_rating,
        ev.level_summary, ev.teacher_comment,
        (SELECT COUNT(*) FROM attendance a
         JOIN sessions se ON se.id = a.session_id
         WHERE a.student_id = s.id AND substr(se.session_date, 1, 7) = ?) AS month_attendance,
        (SELECT COUNT(*) FROM sessions se
         WHERE substr(se.session_date, 1, 7) = ?
           AND (se.group_id IS NULL OR se.group_id = s.group_id)) AS month_total_sessions,
        (SELECT ROUND(AVG(r.score * 100.0 / e.max_score), 1)
         FROM exam_results r
         JOIN exams e ON e.id = r.exam_id
         WHERE r.student_id = s.id AND substr(e.exam_date, 1, 7) = ?) AS month_exam_avg,
        (SELECT group_concat(e.title || ': ' || r.score || '/' || e.max_score, ' | ')
         FROM exam_results r
         JOIN exams e ON e.id = r.exam_id
         WHERE r.student_id = s.id AND substr(e.exam_date, 1, 7) = ?) AS month_exams_summary
      FROM students s
      LEFT JOIN groups grp ON grp.id = s.group_id
      LEFT JOIN stages stg ON stg.id = s.stage_id
      LEFT JOIN monthly_evaluations ev ON ev.student_id = s.id AND ev.eval_month = ?
      WHERE ${conditions.join(' AND ')}
      ORDER BY s.full_name ASC
    `).all(evalMonth, evalMonth, evalMonth, evalMonth, ...params);

    res.json({ month: evalMonth, rows });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/evaluations', (req, res) => {
  try {
    const {
      student_id,
      eval_month,
      behavior_rating = 5,
      homework_rating = 5,
      participation_rating = 5,
      level_summary = 'ممتاز',
      teacher_comment = '',
    } = req.body;

    if (!student_id || !eval_month) {
      return res.status(400).json({ error: 'الطالب والشهر مطلوبان' });
    }

    db.prepare(`
      INSERT INTO monthly_evaluations (
        student_id, eval_month, behavior_rating, homework_rating,
        participation_rating, level_summary, teacher_comment
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(student_id, eval_month) DO UPDATE SET
        behavior_rating = excluded.behavior_rating,
        homework_rating = excluded.homework_rating,
        participation_rating = excluded.participation_rating,
        level_summary = excluded.level_summary,
        teacher_comment = excluded.teacher_comment
    `).run(
      student_id,
      eval_month,
      Number(behavior_rating),
      Number(homework_rating),
      Number(participation_rating),
      level_summary,
      teacher_comment
    );

    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== BACKUP & RESTORE ====================
app.get('/api/backup/list', (req, res) => {
  try {
    res.json({ backups: listBackups(), dbPath });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/backup/create', (req, res) => {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const info = backupDatabase(`manual-${stamp}.db`);
    if (!info) return res.status(500).json({ error: 'فشل إنشاء النسخة الاحتياطية' });
    res.json({ ok: true, fileName: info.fileName });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/backup/download', (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    res.download(dbPath, `al-maher-backup-${today}.db`);
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/backup/download/:filename', (req, res) => {
  try {
    const safeName = path.basename(req.params.filename);
    const target = path.join(dataDir, 'backups', safeName);
    if (!fs.existsSync(target)) {
      return res.status(404).json({ error: 'ملف النسخة الاحتياطية غير موجود' });
    }
    res.download(target, safeName);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/backup/restore', (req, res) => {
  try {
    const { dataBase64, fileName } = req.body;
    let buffer;
    if (dataBase64) {
      buffer = Buffer.from(dataBase64, 'base64');
    } else if (fileName) {
      const safeName = path.basename(fileName);
      const target = path.join(dataDir, 'backups', safeName);
      if (!fs.existsSync(target)) {
        return res.status(404).json({ error: 'ملف النسخة الاحتياطية غير موجود' });
      }
      buffer = fs.readFileSync(target);
    } else {
      return res.status(400).json({ error: 'يرجى اختيار ملف النسخة الاحتياطية' });
    }

    restoreDatabaseFromBuffer(buffer);
    res.json({ ok: true, message: 'تم استرجاع قاعدة البيانات بنجاح!' });
  } catch (err) {
    handleError(res, err);
  }
});

// Fallback for SPA routing in production
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Not found' });
  }
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

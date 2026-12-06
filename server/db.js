import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'center.db');

function openConnection() {
  const conn = new DatabaseSync(dbPath);
  conn.exec('PRAGMA foreign_keys = ON;');
  try {
    conn.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Ignore if not in WAL mode
  }
  conn.exec('PRAGMA journal_mode = DELETE;');
  conn.exec('PRAGMA synchronous = FULL;');
  return conn;
}

let currentDb = openConnection();

const db = new Proxy(
  {},
  {
    get(_target, prop) {
      const val = currentDb[prop];
      return typeof val === 'function' ? val.bind(currentDb) : val;
    },
  }
);

db.exec(`
  CREATE TABLE IF NOT EXISTS stages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    stage_id INTEGER REFERENCES stages(id) ON DELETE SET NULL,
    schedule TEXT DEFAULT '',
    monthly_fee REAL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    barcode TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    student_phone TEXT DEFAULT '',
    parent_phone TEXT NOT NULL,
    parent_name TEXT DEFAULT '',
    stage_id INTEGER REFERENCES stages(id) ON DELETE SET NULL,
    group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
    school_name TEXT DEFAULT '',
    address TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
    session_date TEXT NOT NULL,
    session_fee REAL NOT NULL DEFAULT 0,
    notes TEXT DEFAULT '',
    is_closed INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'present',
    fee_paid REAL NOT NULL DEFAULT 0,
    scanned_at TEXT DEFAULT (datetime('now', 'localtime')),
    notes TEXT DEFAULT '',
    UNIQUE(session_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    exam_type TEXT NOT NULL DEFAULT 'monthly',
    stage_id INTEGER REFERENCES stages(id) ON DELETE SET NULL,
    group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
    exam_date TEXT NOT NULL,
    max_score REAL NOT NULL DEFAULT 100,
    passing_score REAL NOT NULL DEFAULT 50,
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS exam_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score REAL NOT NULL,
    notes TEXT DEFAULT '',
    graded_at TEXT DEFAULT (datetime('now', 'localtime')),
    UNIQUE(exam_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS monthly_evaluations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    eval_month TEXT NOT NULL,
    behavior_rating INTEGER DEFAULT 5,
    homework_rating INTEGER DEFAULT 5,
    participation_rating INTEGER DEFAULT 5,
    level_summary TEXT DEFAULT 'ممتاز',
    teacher_comment TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    UNIQUE(student_id, eval_month)
  );

  CREATE INDEX IF NOT EXISTS idx_students_barcode ON students(barcode);
  CREATE INDEX IF NOT EXISTS idx_students_group ON students(group_id);
  CREATE INDEX IF NOT EXISTS idx_attendance_session ON attendance(session_id);
  CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
  CREATE INDEX IF NOT EXISTS idx_exam_results_exam ON exam_results(exam_id);
  CREATE INDEX IF NOT EXISTS idx_evaluations_month ON monthly_evaluations(eval_month);
`);

// Safe migration for existing databases
try {
  db.exec('ALTER TABLE sessions ADD COLUMN is_closed INTEGER DEFAULT 0;');
} catch {
  // Column already exists
}
try {
  db.exec('ALTER TABLE sessions ADD COLUMN session_fee REAL NOT NULL DEFAULT 0;');
} catch {
  // Column already exists
}
try {
  db.exec('ALTER TABLE attendance ADD COLUMN fee_paid REAL NOT NULL DEFAULT 0;');
} catch {
  // Column already exists
}

// Seed default stages if empty so the user has ready-to-use Egyptian school stages
const stageCount = db.prepare('SELECT COUNT(*) AS count FROM stages').get().count;
if (stageCount === 0) {
  const insertStage = db.prepare('INSERT INTO stages (name) VALUES (?)');
  const defaultStages = [
    'الصف الأول الإعدادي',
    'الصف الثاني الإعدادي',
    'الصف الثالث الإعدادي',
    'الصف الأول الثانوي',
    'الصف الثاني الثانوي',
    'الصف الثالث الثانوي',
  ];
  for (const name of defaultStages) {
    insertStage.run(name);
  }
}

export function generateNextBarcode() {
  const row = db
    .prepare("SELECT MAX(CAST(barcode AS INTEGER)) AS maxCode FROM students WHERE barcode GLOB '[0-9]*'")
    .get();
  let nextNum = Math.max(999, row?.maxCode || 999) + 1;
  while (db.prepare('SELECT 1 FROM students WHERE barcode = ?').get(String(nextNum))) {
    nextNum += 1;
  }
  return String(nextNum);
}

export function backupDatabase(customName = '') {
  try {
    const backupsDir = path.join(dataDir, 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }
    const today = new Date().toISOString().slice(0, 10);
    const fileName = customName || `center-${today}.db`;
    const dest = path.join(backupsDir, fileName);
    fs.copyFileSync(dbPath, dest);
    return { fileName, path: dest };
  } catch (err) {
    console.error('Backup warning:', err.message);
    return null;
  }
}

export function listBackups() {
  const backupsDir = path.join(dataDir, 'backups');
  if (!fs.existsSync(backupsDir)) return [];
  return fs
    .readdirSync(backupsDir)
    .filter((f) => f.endsWith('.db'))
    .map((fileName) => {
      const stat = fs.statSync(path.join(backupsDir, fileName));
      return {
        fileName,
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

export function restoreDatabaseFromBuffer(buffer) {
  const header = buffer.subarray(0, 16).toString('utf8');
  if (!header.startsWith('SQLite format 3')) {
    throw new Error('الملف المختار ليس قاعدة بيانات SQLite صالحة (.db)');
  }

  // Save safety backup of current database before overwriting
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  backupDatabase(`before-restore-${stamp}.db`);

  currentDb.close();
  try {
    fs.writeFileSync(dbPath, buffer);
    currentDb = openConnection();
  } catch (err) {
    currentDb = openConnection();
    throw err;
  }
}

backupDatabase();

export default db;

import { useState } from 'react';
import {
  LayoutDashboard,
  QrCode,
  Users,
  FileText,
  Star,
  Layers,
  GraduationCap,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import DashboardPage from './pages/DashboardPage';
import AttendancePage from './pages/AttendancePage';
import DailyClosingPage from './pages/DailyClosingPage';
import StudentsPage from './pages/StudentsPage';
import ExamsPage from './pages/ExamsPage';
import EvaluationsPage from './pages/EvaluationsPage';
import GroupsStagesPage from './pages/GroupsStagesPage';
import BackupPage from './pages/BackupPage';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
  { id: 'attendance', label: 'الحضور بالباركود', icon: QrCode },
  { id: 'daily-closing', label: 'التقفيل اليومي', icon: Wallet },
  { id: 'students', label: 'بيانات الطلاب', icon: Users },
  { id: 'exams', label: 'الامتحانات والدرجات', icon: FileText },
  { id: 'evaluations', label: 'التقييمات الشهرية', icon: Star },
  { id: 'groups', label: 'المجموعات والمراحل', icon: Layers },
  { id: 'backup', label: 'النسخ الاحتياطي', icon: ShieldCheck },
];

export default function App() {
  const [page, setPage] = useState('dashboard');

  return (
    <div className="app-layout">
      <aside className="sidebar no-print">
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={24} />
          </div>
          <div>
            <h1>أكاديمية الماهر</h1>
            <span>مع مستر بدر</span>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-btn ${page === item.id ? 'active' : ''}`}
                onClick={() => setPage(item.id)}
              >
                <Icon size={20} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="main-content">
        <div className="page-body">
          {page === 'dashboard' && <DashboardPage onNavigate={setPage} />}
          {page === 'attendance' && <AttendancePage />}
          {page === 'daily-closing' && <DailyClosingPage />}
          {page === 'students' && <StudentsPage />}
          {page === 'exams' && <ExamsPage />}
          {page === 'evaluations' && <EvaluationsPage />}
          {page === 'groups' && <GroupsStagesPage />}
          {page === 'backup' && <BackupPage />}
        </div>

        <footer className="app-footer no-print">
          <span>تصميم وتطوير</span>
          <a
            href="https://wa.me/201018761843"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-author"
          >
            المهندس أحمد السيد
          </a>
        </footer>
      </main>
    </div>
  );
}

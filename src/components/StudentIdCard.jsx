import BarcodeSvg from './BarcodeSvg';

export default function StudentIdCard({ student, slogan = 'الماهر للماهرون مع مستر بدر', showDetails = true }) {
  return (
    <div className="luxury-id-card">
      {/* Subtle decorative glowing arcs & corner accents */}
      <div className="luxury-card-glow" />
      <div className="luxury-card-arc luxury-card-arc-1" />
      <div className="luxury-card-arc luxury-card-arc-2" />
      <div className="luxury-card-inner-border" />

      {/* Top Emblem & Slogan */}
      <div className="luxury-card-top">
        <div className="luxury-emblem">
          <svg width="28" height="28" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="goldGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#d4af37" />
                <stop offset="100%" stopColor="#926c15" />
              </linearGradient>
            </defs>
            <path
              d="M18 3L31 8.5V17.5C31 25.2 25.4 31.6 18 33.5C10.6 31.6 5 25.2 5 17.5V8.5L18 3Z"
              stroke="url(#goldGrad)"
              strokeWidth="2"
              fill="rgba(212, 175, 55, 0.12)"
            />
            <path
              d="M11 21L13.5 13L18 16.5L22.5 13L25 21H11Z"
              fill="url(#goldGrad)"
            />
            <circle cx="18" cy="10.5" r="1.5" fill="#fde68a" />
          </svg>
        </div>

        <div className="luxury-slogan-row">
          <span className="luxury-line" />
          <span className="luxury-slogan-text">{slogan}</span>
          <span className="luxury-line" />
        </div>
      </div>

      {/* Student Info */}
      {showDetails && (
        <div className="luxury-student-info">
          <div className="luxury-student-name">{student.full_name}</div>
          <div className="luxury-student-meta">
            {student.stage_name || 'طالب'}
            {student.group_name ? ` • ${student.group_name}` : ''}
          </div>
        </div>
      )}

      {/* High-contrast White Barcode Pill */}
      <div className="luxury-barcode-pill">
        <BarcodeSvg value={student.barcode} height={52} width={2.3} fontSize={14} margin={12} />
      </div>
    </div>
  );
}

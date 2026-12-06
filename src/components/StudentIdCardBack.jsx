import { Phone } from 'lucide-react';

export default function StudentIdCardBack({
  academyName = 'أكاديمية الماهر ',
  teacherName = 'مستر بدر',
  teacherPhone = '01000000000',
}) {
  return (
    <div className="luxury-id-card luxury-id-card-back">
      <img src="/mr-badr-bg.jpg?v=2" alt={teacherName} className="luxury-back-bg" />
      <div className="luxury-back-overlay" />
      <div className="luxury-card-inner-border" />

      <div className="luxury-back-content">
        <div className="luxury-emblem">
          <svg width="32" height="32" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="goldGradBack" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#d4af37" />
                <stop offset="100%" stopColor="#926c15" />
              </linearGradient>
            </defs>
            <path
              d="M18 4L32 10L18 16L4 10L18 4Z"
              fill="url(#goldGradBack)"
            />
            <path
              d="M9 14V22C9 25 13 28 18 28C23 28 27 25 27 22V14L18 18L9 14Z"
              fill="url(#goldGradBack)"
              opacity="0.85"
            />
            <path d="M31 11V21" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <div className="luxury-back-academy">• {academyName} •</div>
        <div className="luxury-back-teacher">{teacherName}</div>

        {teacherPhone && (
          <div className="luxury-back-phone" dir="ltr">
            <span className="luxury-phone-icon">
              <Phone size={13} />
            </span>
            <span>{teacherPhone}</span>
          </div>
        )}
      </div>
    </div>
  );
}

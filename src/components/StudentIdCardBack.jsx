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
      <svg
        className="luxury-back-math-bg"
        viewBox="0 0 340 215"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <g fill="rgba(255,255,255,0.09)" fontFamily="Cairo, Segoe UI, serif" fontWeight="700">
          <text x="200" y="34" fontSize="22">√x</text>
          <text x="275" y="42" fontSize="20">π</text>
          <text x="310" y="28" fontSize="16">∞</text>
          <text x="165" y="74" fontSize="17">∑ⁿ</text>
          <text x="242" y="66" fontSize="14">√(a²+b²)</text>
          <text x="305" y="88" fontSize="20">Δ</text>
          <text x="172" y="132" fontSize="21">∫</text>
          <text x="292" y="142" fontSize="16">cos θ</text>
          <text x="195" y="178" fontSize="15">x² + y² = r²</text>
          <text x="295" y="192" fontSize="20">√2</text>
          <text x="152" y="198" fontSize="16">±</text>
        </g>
        <g stroke="rgba(239,68,68,0.16)" strokeWidth="1.2">
          <polygon points="295,48 326,74 295,74" />
          <circle cx="225" cy="192" r="14" strokeDasharray="3 3" />
          <path d="M180 105 L210 105 M195 90 L195 120" opacity="0.5" />
        </g>
      </svg>
      <div className="luxury-card-inner-border" />

      <div className="luxury-back-content">
        <div className="luxury-emblem">
          <svg width="32" height="32" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="goldGradBack" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fecaca" />
                <stop offset="50%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#991b1b" />
              </linearGradient>
            </defs>
            <path
              d="M18 4L32 10L18 16L4 10L18 4Z"
              fill="url(#goldGradBack)"
            />
            <path
              d="M9 14V22C9 25 13 28 18 28C23 28 27 25 27 22V14L18 18L9 14Z"
              fill="url(#goldGradBack)"
              opacity="0.88"
            />
            <path d="M31 11V21" stroke="#fecaca" strokeWidth="2" strokeLinecap="round" />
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

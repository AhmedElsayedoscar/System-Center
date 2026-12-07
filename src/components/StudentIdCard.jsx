import BarcodeSvg from './BarcodeSvg';

export default function StudentIdCard({ student, showDetails = true }) {
  return (
    <div className="luxury-id-card luxury-id-card-front">
      <div className="front-inner-frame" />
      <div className="front-banner-wrap">
        <img src="/card-front-bg.jpg?v=1" alt="الماهر في الرياضيات" className="front-banner-img" />
      </div>
      <div className="front-divider" />

      <div className="front-bottom-body">
        {showDetails && (
          <div className="front-student-info">
            <div className="front-student-name">{student.full_name}</div>
            <div className="front-student-meta">
              {student.stage_name || 'طالب'}
              {student.group_name ? ` • ${student.group_name}` : ''}
            </div>
          </div>
        )}

        <div className="front-barcode-pill">
          <span className="scan-corner tl" />
          <span className="scan-corner tr" />
          <span className="scan-corner bl" />
          <span className="scan-corner br" />
          <BarcodeSvg value={student.barcode} height={32} width={1.85} fontSize={11} margin={4} />
        </div>
      </div>
    </div>
  );
}

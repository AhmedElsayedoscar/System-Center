import { useRef, useState } from 'react';
import { HardDriveDownload, Upload, Download } from 'lucide-react';
import { api } from '../api';

export default function BackupPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (
      !confirm(
        `هل أنت متأكد من استرجاع قاعدة البيانات من الملف (${file.name})؟\nسيتم استبدال البيانات الحالية بالنسخة المختارة.`
      )
    ) {
      return;
    }

    setError('');
    setMessage('');
    setBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const dataBase64 = btoa(binary);
      const res = await api.restoreBackup({ dataBase64 });
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">النسخ الاحتياطي واسترجاع البيانات</h2>
          <p className="page-subtitle">
            احفظ نسخة من كل بيانات الطلاب والحضور والامتحانات على فلاشة أو Drive لاسترجاعها لو الويندوز وقع
          </p>
        </div>
      </div>

      {message && (
        <div className="scan-feedback ok" style={{ marginBottom: '16px' }}>
          <strong>{message}</strong>
        </div>
      )}
      {error && (
        <div className="scan-feedback err" style={{ marginBottom: '16px' }}>
          <strong>{error}</strong>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '18px',
        }}
      >
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <HardDriveDownload size={24} color="#4f46e5" />
            <h3 style={{ fontWeight: 800 }}>1. تحميل نسخة احتياطية</h3>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
            حمّل ملف قاعدة البيانات الكامل واحفظه على فلاشة USB أو Google Drive أو بارتيشن D.
          </p>
          <a href="/api/backup/download" download className="btn btn-primary" style={{ textDecoration: 'none' }}>
            <Download size={18} />
            تحميل النسخة الاحتياطية الآن (.db)
          </a>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <Upload size={24} color="#059669" />
            <h3 style={{ fontWeight: 800 }}>2. استرجاع البيانات من ملف</h3>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
            لو نزلت ويندوز جديد، افتح البرنامج واضغط هنا لاختيار ملف النسخة الاحتياطية (`.db`) لاسترجاع كل بياناتك فوراً.
          </p>
          <input ref={fileRef} type="file" accept=".db,.sqlite" style={{ display: 'none' }} onChange={handleFileUpload} />
          <button className="btn btn-success" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload size={18} />
            رفع واسترجاع ملف (.db)
          </button>
        </div>
      </div>
    </div>
  );
}

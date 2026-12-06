function openPrintPdfWindow(title, bodyHtml) {
  const win = window.open('', '_blank', 'width=1000,height=750');
  if (!win) {
    alert('يرجى السماح بفتح النوافذ المنبثقة (Pop-ups) لتصدير ملف PDF');
    return;
  }

  win.document.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
      color: #0f172a;
      background: #fff;
      padding: 24px;
      direction: rtl;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #4f46e5;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .header h1 { font-size: 20px; font-weight: 800; color: #1e1b4b; }
    .header p { font-size: 13px; color: #475569; margin-top: 2px; }
    .meta-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 18px;
      display: flex;
      flex-wrap: wrap;
      gap: 18px;
      font-size: 13px;
    }
    .meta-box strong { color: #1e293b; }
    h2.section-title {
      font-size: 15px;
      font-weight: 800;
      margin: 18px 0 8px;
      color: #0f172a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
      margin-bottom: 16px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 7px 10px;
      text-align: right;
    }
    th {
      background: #eef2ff;
      color: #1e1b4b;
      font-weight: 700;
    }
    tr:nth-child(even) td { background: #f8fafc; }
    .badge-ok { color: #059669; font-weight: 700; }
    .badge-no { color: #dc2626; font-weight: 700; }
    .print-actions {
      margin-bottom: 16px;
      display: flex;
      gap: 10px;
    }
    .print-btn {
      background: #4f46e5;
      color: #fff;
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-family: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      .print-actions { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="print-actions">
    <button class="print-btn" onclick="window.print()">حفظ PDF / طباعة</button>
  </div>
  ${bodyHtml}
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 350);
    };
  </script>
</body>
</html>`);
  win.document.close();
}

export function exportSessionAttendancePdf(sessionData) {
  if (!sessionData?.session) return;
  const { session, present = [], absent = [] } = sessionData;
  const title = `حضور-${session.session_date}-${session.title}`;

  const presentRows = present
    .map(
      (p, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td style="font-family: monospace;">${p.barcode}</td>
        <td><strong>${p.full_name}</strong></td>
        <td>${p.group_name || '-'}</td>
        <td>${p.parent_phone || '-'}</td>
        <td>${p.scanned_at ? p.scanned_at.slice(11, 16) : '-'}</td>
      </tr>`
    )
    .join('');

  const absentSection = session.group_id
    ? `
      <h2 class="section-title" style="color:#dc2626;">كشف الغياب (${absent.length})</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>الباركود</th>
            <th>اسم الطالب</th>
            <th>هاتف ولي الأمر</th>
          </tr>
        </thead>
        <tbody>
          ${
            absent.length
              ? absent
                  .map(
                    (a, idx) => `
                    <tr>
                      <td>${idx + 1}</td>
                      <td style="font-family: monospace;">${a.barcode}</td>
                      <td><strong>${a.full_name}</strong></td>
                      <td>${a.parent_phone || '-'}</td>
                    </tr>`
                  )
                  .join('')
              : '<tr><td colspan="4" style="text-align:center;">لا يوجد غياب — جميع طلاب المجموعة حاضرون</td></tr>'
          }
        </tbody>
      </table>`
    : '';

  const html = `
    <div class="header">
      <div>
        <h1>أكاديمية الماهر - مع مستر بدر</h1>
        <p>كشف حضور وغياب الحصة</p>
      </div>
      <div style="text-align:left; font-size:12px; color:#64748b;">
        تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}
      </div>
    </div>
    <div class="meta-box">
      <div><strong>الحصة:</strong> ${session.title}</div>
      <div><strong>التاريخ:</strong> ${session.session_date}</div>
      <div><strong>المجموعة:</strong> ${session.group_name || 'عام'}</div>
      <div><strong>الحضور:</strong> <span class="badge-ok">${present.length} طالب</span></div>
      ${session.group_id ? `<div><strong>الغياب:</strong> <span class="badge-no">${absent.length} طالب</span></div>` : ''}
    </div>

    <h2 class="section-title">كشف الحضور (${present.length})</h2>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>الباركود</th>
          <th>اسم الطالب</th>
          <th>المجموعة</th>
          <th>هاتف ولي الأمر</th>
          <th>وقت التسجيل</th>
        </tr>
      </thead>
      <tbody>
        ${presentRows || '<tr><td colspan="6" style="text-align:center;">لا يوجد حضور مسجل</td></tr>'}
      </tbody>
    </table>
    ${absentSection}
  `;

  openPrintPdfWindow(title, html);
}

export function exportStudentsPdf(students = []) {
  const title = `قائمة-الطلاب-${new Date().toISOString().slice(0, 10)}`;

  const rowsHtml = students
    .map(
      (st, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td style="font-family: monospace;">${st.barcode}</td>
        <td><strong>${st.full_name}</strong></td>
        <td>${st.stage_name || '-'}</td>
        <td>${st.group_name || '-'}</td>
        <td>${st.student_phone || '-'}</td>
        <td>${st.parent_phone || '-'}</td>
        <td>${st.is_active ? '<span class="badge-ok">نشط</span>' : '<span class="badge-no">غير نشط</span>'}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <h1>أكاديمية الماهر - مع مستر بدر</h1>
        <p>كشف بيانات الطلاب المسجلين</p>
      </div>
      <div style="text-align:left; font-size:12px; color:#64748b;">
        تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}
      </div>
    </div>
    <div class="meta-box">
      <div><strong>إجمالي الطلاب بالكشف:</strong> ${students.length} طالب</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>الباركود</th>
          <th>اسم الطالب</th>
          <th>المرحلة</th>
          <th>المجموعة</th>
          <th>هاتف الطالب</th>
          <th>هاتف ولي الأمر</th>
          <th>الحالة</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="8" style="text-align:center;">لا يوجد طلاب</td></tr>'}
      </tbody>
    </table>
  `;

  openPrintPdfWindow(title, html);
}

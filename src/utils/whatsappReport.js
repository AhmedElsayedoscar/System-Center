import { formatEgyptPhoneForWhatsApp } from './cardExport';

export function sendMonthlyEvaluationToParent(row, draft, month) {
  const phone = formatEgyptPhoneForWhatsApp(row.parent_phone);
  if (!phone) {
    throw new Error('رقم هاتف ولي الأمر غير مسجل أو غير صالح');
  }

  const lines = [
    `أكاديمية الماهر - مع مستر بدر`,
    `التقرير الشهري لولي الأمر`,
    `-------------------------`,
    `الطالب: ${row.full_name}`,
    `الشهر: ${month}`,
  ];

  if (row.stage_name || row.group_name) {
    lines.push(`الصف / المجموعة: ${row.stage_name || '-'} ${row.group_name ? `(${row.group_name})` : ''}`);
  }

  lines.push(``);
  lines.push(`الحضور الشهري: ${row.month_attendance} من ${row.month_total_sessions || row.month_attendance} حصة`);

  if (row.month_exams_summary) {
    lines.push(`الامتحانات الشهرية: ${row.month_exams_summary}`);
    if (row.month_exam_avg !== null && row.month_exam_avg !== undefined) {
      lines.push(`متوسط الامتحانات: ${row.month_exam_avg}%`);
    }
  } else {
    lines.push(`الامتحانات الشهرية: لا توجد امتحانات مسجلة هذا الشهر`);
  }

  lines.push(``);
  lines.push(`التقييم الشهري والمستوى:`);
  lines.push(`- السلوك والانضباط: ${draft.behavior_rating ?? 5} / 5`);
  lines.push(`- الواجبات والمذاكرة: ${draft.homework_rating ?? 5} / 5`);
  lines.push(`- المشاركة والتفاعل: ${draft.participation_rating ?? 5} / 5`);
  lines.push(`- التقدير العام للمستوى: ${draft.level_summary || 'ممتاز'}`);

  if (draft.teacher_comment?.trim()) {
    lines.push(``);
    lines.push(`ملاحظات مستر بدر: ${draft.teacher_comment.trim()}`);
  }

  const text = encodeURIComponent(lines.join('\n'));
  window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
}

export function sendExamScoreToStudent(exam, studentRow, score, notes = '') {
  const rawPhone = studentRow.student_phone || studentRow.parent_phone;
  const phone = formatEgyptPhoneForWhatsApp(rawPhone);
  if (!phone) {
    throw new Error('لا يوجد رقم هاتف مسجل للطالب أو ولي الأمر');
  }

  const numScore = Number(score);
  const passed = numScore >= exam.passing_score;

  const lines = [
    `اسم الامتحان: ${exam.title}`,
    `الطالب: ${studentRow.full_name}`,
    `الدرجة: ${numScore} من ${exam.max_score}`,
    `الحالة: ${passed ? 'ناجح' : 'راسب'}`,
  ];

  if (notes?.trim()) {
    lines.push(`ملاحظات: ${notes.trim()}`);
  }

  const text = encodeURIComponent(lines.join('\n'));
  window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
}

export function sendFullReportToParent(reportData) {
  const { student, attendance, totalApplicableSessions, exams, evaluations } = reportData;
  const phone = formatEgyptPhoneForWhatsApp(student.parent_phone);
  if (!phone) {
    throw new Error('رقم هاتف ولي الأمر غير مسجل أو غير صالح');
  }

  const lines = [
    `أكاديمية الماهر - مع مستر بدر`,
    `التقرير الشامل للطالب`,
    `-------------------------`,
    `الطالب: ${student.full_name}`,
    `الصف / المجموعة: ${student.stage_name || '-'} ${student.group_name ? `(${student.group_name})` : ''}`,
    `إجمالي الحضور: ${attendance.length} من ${totalApplicableSessions} حصة`,
  ];

  if (exams.length > 0) {
    lines.push(``);
    lines.push(`نتائج الامتحانات:`);
    for (const ex of exams.slice(0, 6)) {
      const pct = Math.round((ex.score / ex.max_score) * 100);
      lines.push(`- ${ex.exam_title}: ${ex.score}/${ex.max_score} (${pct}%)`);
    }
  }

  if (evaluations.length > 0) {
    const latest = evaluations[0];
    lines.push(``);
    lines.push(`آخر تقييم شهري (${latest.eval_month}):`);
    lines.push(`- السلوك: ${latest.behavior_rating}/5 | الواجبات: ${latest.homework_rating}/5 | المشاركة: ${latest.participation_rating}/5`);
    lines.push(`- المستوى العام: ${latest.level_summary}`);
    if (latest.teacher_comment?.trim()) {
      lines.push(`ملاحظات: ${latest.teacher_comment.trim()}`);
    }
  }

  const text = encodeURIComponent(lines.join('\n'));
  window.open(`https://wa.me/${phone}?text=${text}`, '_blank', 'noopener,noreferrer');
}

import JsBarcode from 'jsbarcode';

export function formatEgyptPhoneForWhatsApp(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = '2' + digits;
  }
  return digits;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// 500 DPI CR80 standard ID card dimensions (85.6mm x 54mm)
const CARD_W = 1712;
const CARD_H = 1080;

export async function renderCardToPngBlob(
  student,
  { slogan = 'أكاديمية الماهر مع مستر بدر', showDetails = true } = {}
) {
  const W = CARD_W;
  const H = CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  drawRoundedRect(ctx, 0, 0, W, H, 68);
  ctx.clip();

  const bgGrad = ctx.createRadialGradient(W * 0.2, H * 0.15, 30, W * 0.45, H * 0.5, W * 0.9);
  bgGrad.addColorStop(0, '#172554');
  bgGrad.addColorStop(0.55, '#0b1120');
  bgGrad.addColorStop(1, '#050811');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(100, 100, 15, 100, 100, 440);
  glow.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(W - 130, H + 200, 600, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
  ctx.beginPath();
  ctx.arc(130, -170, 500, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 3, 3, W - 6, H - 6, 65);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 48);
  ctx.stroke();

  ctx.save();
  ctx.translate(W / 2 - 70, 68);
  ctx.scale(3.9, 3.9);
  const goldGrad = ctx.createLinearGradient(0, 0, 36, 36);
  goldGrad.addColorStop(0, '#fde68a');
  goldGrad.addColorStop(0.5, '#d4af37');
  goldGrad.addColorStop(1, '#926c15');

  ctx.beginPath();
  ctx.moveTo(18, 3);
  ctx.lineTo(31, 8.5);
  ctx.lineTo(31, 17.5);
  ctx.bezierCurveTo(31, 25.2, 25.4, 31.6, 18, 33.5);
  ctx.bezierCurveTo(10.6, 31.6, 5, 25.2, 5, 17.5);
  ctx.lineTo(5, 8.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(212, 175, 55, 0.14)';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(11, 21);
  ctx.lineTo(13.5, 13);
  ctx.lineTo(18, 16.5);
  ctx.lineTo(22.5, 13);
  ctx.lineTo(25, 21);
  ctx.closePath();
  ctx.fillStyle = goldGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(18, 10.5, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fde68a';
  ctx.fill();
  ctx.restore();

  const textGrad = ctx.createLinearGradient(W * 0.25, 0, W * 0.75, 0);
  textGrad.addColorStop(0, '#fef08a');
  textGrad.addColorStop(0.5, '#eab308');
  textGrad.addColorStop(1, '#ca8a04');

  ctx.fillStyle = textGrad;
  ctx.font = '800 54px Cairo, "Segoe UI", Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(slogan, W / 2, 275);

  const textWidth = ctx.measureText(slogan).width;
  const lineGap = 40;
  const lineLen = Math.max(80, Math.min(240, (W - 220 - textWidth) / 2 - lineGap));
  if (lineLen > 30) {
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - textWidth / 2 - lineGap, 275);
    ctx.lineTo(W / 2 - textWidth / 2 - lineGap - lineLen, 275);
    ctx.moveTo(W / 2 + textWidth / 2 + lineGap, 275);
    ctx.lineTo(W / 2 + textWidth / 2 + lineGap + lineLen, 275);
    ctx.stroke();
  }

  if (showDetails) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 56px Cairo, "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(student.full_name || '', W / 2, 405);

    const meta = `${student.stage_name || 'طالب'}${student.group_name ? ` • ${student.group_name}` : ''}`;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 38px Cairo, "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(meta, W / 2, 485);
  }

  const bcCanvas = document.createElement('canvas');
  JsBarcode(bcCanvas, String(student.barcode), {
    format: 'CODE128',
    lineColor: '#000000',
    background: '#ffffff',
    width: 9,
    height: 220,
    displayValue: true,
    fontSize: 56,
    margin: 36,
  });

  const pillW = Math.min(W - 100, Math.max(1080, bcCanvas.width + 60));
  const pillH = bcCanvas.height + 36;
  const pillX = (W - pillW) / 2;
  const pillY = showDetails ? 575 : 430;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 42);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
  ctx.lineWidth = 4.5;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 42);
  ctx.stroke();

  const bcDrawW = Math.min(pillW - 50, bcCanvas.width);
  const bcDrawH = (bcCanvas.height * bcDrawW) / bcCanvas.width;
  ctx.drawImage(
    bcCanvas,
    pillX + (pillW - bcDrawW) / 2,
    pillY + (pillH - bcDrawH) / 2,
    bcDrawW,
    bcDrawH
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}

export async function downloadCardPng(student, options) {
  const blob = await renderCardToPngBlob(student, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `كارنيه-${student.barcode}-${student.full_name}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function sendCardToWhatsApp(student, rawPhone, options) {
  const formatted = formatEgyptPhoneForWhatsApp(rawPhone);
  if (!formatted) {
    throw new Error('رقم الهاتف غير صالح للإرسال على واتساب');
  }

  const blob = await renderCardToPngBlob(student, options);
  let copied = false;

  if (navigator.clipboard && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `كارنيه-${student.barcode}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const message = encodeURIComponent(
    `أهلاً بك يا ${student.full_name}\nهذا هو كارنيه الحضور الخاص بك (${options?.slogan || 'مع مستر بدر'}).\nكود الطالب: ${student.barcode}`
  );
  window.open(`https://wa.me/${formatted}?text=${message}`, '_blank', 'noopener,noreferrer');

  return { copied };
}

export async function renderBackCardToPngBlob({
  academyName = 'أكاديمية الماهر',
  teacherName = 'مستر بدر',
  teacherPhone = '01000000000',
} = {}) {
  const W = CARD_W;
  const H = CARD_H;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  drawRoundedRect(ctx, 0, 0, W, H, 68);
  ctx.clip();

  ctx.fillStyle = '#0b0f19';
  ctx.fillRect(0, 0, W, H);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = '/mr-badr-bg.jpg?v=2';
  });

  const targetW = W * 0.50;
  const scale = Math.max(targetW / img.width, H / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const drawX = (targetW - drawW) / 2;
  const drawY = (H - drawH) * 0.12;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  const overlay = ctx.createLinearGradient(W, 0, 0, 0);
  overlay.addColorStop(0, 'rgba(11, 15, 25, 0.98)');
  overlay.addColorStop(0.48, 'rgba(11, 15, 25, 0.94)');
  overlay.addColorStop(0.60, 'rgba(11, 15, 25, 0.55)');
  overlay.addColorStop(0.78, 'rgba(11, 15, 25, 0.05)');
  overlay.addColorStop(1, 'rgba(11, 15, 25, 0)');
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.4)';
  ctx.lineWidth = 4.5;
  drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 48);
  ctx.stroke();

  const centerX = W * 0.68;

  ctx.save();
  ctx.translate(centerX - 70, 180);
  ctx.scale(4.0, 4.0);
  const goldGrad = ctx.createLinearGradient(0, 0, 36, 36);
  goldGrad.addColorStop(0, '#fef08a');
  goldGrad.addColorStop(0.5, '#d4af37');
  goldGrad.addColorStop(1, '#926c15');

  ctx.beginPath();
  ctx.moveTo(18, 4);
  ctx.lineTo(32, 10);
  ctx.lineTo(18, 16);
  ctx.lineTo(4, 10);
  ctx.closePath();
  ctx.fillStyle = goldGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(9, 14);
  ctx.lineTo(9, 22);
  ctx.quadraticCurveTo(18, 28, 27, 22);
  ctx.lineTo(27, 14);
  ctx.lineTo(18, 18);
  ctx.closePath();
  ctx.fillStyle = 'rgba(212, 175, 55, 0.85)';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 46px Cairo, "Segoe UI", Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`• ${academyName} •`, centerX, 400);

  const textGrad = ctx.createLinearGradient(centerX - 300, 0, centerX + 300, 0);
  textGrad.addColorStop(0, '#fef08a');
  textGrad.addColorStop(0.5, '#eab308');
  textGrad.addColorStop(1, '#ca8a04');
  ctx.fillStyle = textGrad;
  ctx.font = '800 112px Cairo, "Segoe UI", Tahoma, sans-serif';
  ctx.fillText(teacherName, centerX, 555);

  if (teacherPhone) {
    const pillW = 540;
    const pillH = 100;
    const pillX = centerX - pillW / 2;
    const pillY = 695;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 50);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 54px Cairo, "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(teacherPhone, centerX, pillY + pillH / 2 + 4);
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}

export async function downloadBackCardPng(options) {
  const blob = await renderBackCardToPngBlob(options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ظهر-كارنيه-${options?.teacherName || 'مستر-بدر'}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

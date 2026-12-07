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
  { showDetails = true } = {}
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

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#eff0f2');
  bgGrad.addColorStop(0.58, '#eff0f2');
  bgGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const bannerImg = new Image();
  bannerImg.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    bannerImg.onload = resolve;
    bannerImg.onerror = reject;
    bannerImg.src = '/card-front-bg.jpg?v=1';
  });

  const bannerH = Math.round(H * 0.56);
  const scale = Math.max(W / bannerImg.width, bannerH / bannerImg.height);
  const drawW = bannerImg.width * scale;
  const drawH = bannerImg.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, bannerH);
  ctx.clip();
  ctx.drawImage(bannerImg, (W - drawW) / 2, (bannerH - drawH) / 2, drawW, drawH);
  ctx.restore();

  const divGrad = ctx.createLinearGradient(0, 0, W, 0);
  divGrad.addColorStop(0, '#7f1d1d');
  divGrad.addColorStop(0.5, '#dc2626');
  divGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = divGrad;
  ctx.fillRect(0, bannerH, W, 8);

  ctx.strokeStyle = 'rgba(185, 28, 28, 0.3)';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 3, 3, W - 6, H - 6, 65);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(185, 28, 28, 0.14)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 26, 26, W - 52, H - 52, 48);
  ctx.stroke();

  if (showDetails) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 54px Cairo, "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(student.full_name || '', W / 2, bannerH + 68);

    const meta = `${student.stage_name || 'طالب'}${student.group_name ? ` • ${student.group_name}` : ''}`;
    ctx.font = '700 32px Cairo, "Segoe UI", Tahoma, sans-serif';
    const metaW = ctx.measureText(meta).width + 72;
    const metaH = 54;
    const metaX = (W - metaW) / 2;
    const metaY = bannerH + 106;
    drawRoundedRect(ctx, metaX, metaY, metaW, metaH, 27);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.fillText(meta, W / 2, metaY + metaH / 2 + 2);
  }

  const bcCanvas = document.createElement('canvas');
  JsBarcode(bcCanvas, String(student.barcode), {
    format: 'CODE128',
    lineColor: '#000000',
    background: '#ffffff',
    width: 7.5,
    height: 145,
    displayValue: true,
    fontSize: 44,
    margin: 18,
  });

  const pillW = Math.min(W - 360, Math.max(660, bcCanvas.width + 120));
  const pillH = bcCanvas.height + 36;
  const pillX = (W - pillW) / 2;
  const pillY = showDetails ? bannerH + 178 : bannerH + 85;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 34);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(185, 28, 28, 0.25)';
  ctx.lineWidth = 3.5;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 34);
  ctx.stroke();

  // Draw sleek red scan-corner brackets inside barcode pill
  const cPad = 18;
  const cLen = 28;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Top-left
  ctx.moveTo(pillX + cPad, pillY + cPad + cLen);
  ctx.lineTo(pillX + cPad, pillY + cPad);
  ctx.lineTo(pillX + cPad + cLen, pillY + cPad);
  // Top-right
  ctx.moveTo(pillX + pillW - cPad - cLen, pillY + cPad);
  ctx.lineTo(pillX + pillW - cPad, pillY + cPad);
  ctx.lineTo(pillX + pillW - cPad, pillY + cPad + cLen);
  // Bottom-left
  ctx.moveTo(pillX + cPad, pillY + pillH - cPad - cLen);
  ctx.lineTo(pillX + cPad, pillY + pillH - cPad);
  ctx.lineTo(pillX + cPad + cLen, pillY + pillH - cPad);
  // Bottom-right
  ctx.moveTo(pillX + pillW - cPad - cLen, pillY + pillH - cPad);
  ctx.lineTo(pillX + pillW - cPad, pillY + pillH - cPad);
  ctx.lineTo(pillX + pillW - cPad, pillY + pillH - cPad - cLen);
  ctx.stroke();

  const bcDrawW = Math.min(pillW - 80, bcCanvas.width);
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

  // Subtle Math & Square-Roots Watermark Background
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mathItems = [
    { t: '√x', x: W * 0.60, y: H * 0.16, s: 96 },
    { t: 'π', x: W * 0.81, y: H * 0.19, s: 90 },
    { t: '∞', x: W * 0.91, y: H * 0.13, s: 72 },
    { t: '∑ⁿ', x: W * 0.52, y: H * 0.34, s: 78 },
    { t: '√(a²+b²)', x: W * 0.72, y: H * 0.31, s: 64 },
    { t: 'Δ', x: W * 0.90, y: H * 0.41, s: 88 },
    { t: '∫', x: W * 0.52, y: H * 0.61, s: 96 },
    { t: 'cos θ', x: W * 0.87, y: H * 0.66, s: 68 },
    { t: 'x² + y² = r²', x: W * 0.60, y: H * 0.83, s: 64 },
    { t: '√2', x: W * 0.87, y: H * 0.88, s: 88 },
    { t: '±', x: W * 0.48, y: H * 0.91, s: 72 },
  ];
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (const m of mathItems) {
    ctx.font = `700 ${m.s}px Cairo, "Segoe UI", serif`;
    ctx.fillText(m.t, m.x, m.y);
  }
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.16)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W * 0.86, H * 0.22);
  ctx.lineTo(W * 0.95, H * 0.34);
  ctx.lineTo(W * 0.86, H * 0.34);
  ctx.closePath();
  ctx.stroke();

  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(W * 0.66, H * 0.88, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
  ctx.lineWidth = 4.5;
  drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 48);
  ctx.stroke();

  const centerX = W * 0.68;

  ctx.save();
  ctx.translate(centerX - 70, 180);
  ctx.scale(4.0, 4.0);
  const goldGrad = ctx.createLinearGradient(0, 0, 36, 36);
  goldGrad.addColorStop(0, '#fecaca');
  goldGrad.addColorStop(0.5, '#ef4444');
  goldGrad.addColorStop(1, '#991b1b');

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
  ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 46px Cairo, "Segoe UI", Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`• ${academyName} •`, centerX, 400);

  const textGrad = ctx.createLinearGradient(centerX - 300, 0, centerX + 300, 0);
  textGrad.addColorStop(0, '#ffffff');
  textGrad.addColorStop(0.5, '#fecaca');
  textGrad.addColorStop(1, '#ef4444');
  ctx.fillStyle = textGrad;
  ctx.font = '800 112px Cairo, "Segoe UI", Tahoma, sans-serif';
  ctx.fillText(teacherName, centerX, 555);

  if (teacherPhone) {
    const pillW = 540;
    const pillH = 100;
    const pillX = centerX - pillW / 2;
    const pillY = 695;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 50);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.7)';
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

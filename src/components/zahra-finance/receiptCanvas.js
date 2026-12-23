export const REF_WIDTH = 1080;

export const FIELD_ORDER = [
  'donor_name',
  'amount',
  'receipt_no',
  'donation_date',
  'batch',
];

export const FONT_OPTIONS = [
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Modern Sans', value: 'system-ui, -apple-system, sans-serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", sans-serif' },
  { label: 'Monospace', value: '"Courier New", monospace' },
];

export const DEFAULT_RECEIPT_CONFIG = {
  template_url: '',
  fields: {
    donor_name: {
      label: 'Donor Name',
      enabled: true,
      x: 50,
      y: 44,
      fontSize: 46,
      color: '#3B2618',
      fontWeight: '700',
      fontFamily: 'Georgia, serif',
      align: 'center',
    },
    amount: {
      label: 'Amount',
      enabled: true,
      x: 50,
      y: 66,
      fontSize: 52,
      color: '#FFFFFF',
      fontWeight: '800',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      align: 'center',
    },
    receipt_no: {
      label: 'Receipt No',
      enabled: true,
      x: 80,
      y: 21,
      fontSize: 24,
      color: '#3B2618',
      fontWeight: '600',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      align: 'center',
    },
    donation_date: {
      label: 'Date',
      enabled: true,
      x: 80,
      y: 25,
      fontSize: 24,
      color: '#3B2618',
      fontWeight: '600',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      align: 'center',
    },
    batch: {
      label: 'Batch',
      enabled: false,
      x: 50,
      y: 49,
      fontSize: 26,
      color: '#6B4C35',
      fontWeight: '500',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      align: 'center',
    },
  },
};

export function mergeReceiptConfig(saved) {
  const safe = saved && typeof saved === 'object' ? saved : {};
  const mergedFields = {};
  FIELD_ORDER.forEach((key) => {
    mergedFields[key] = {
      ...DEFAULT_RECEIPT_CONFIG.fields[key],
      ...(safe.fields?.[key] || {}),
    };
  });
  return {
    template_url: safe.template_url || '',
    fields: mergedFields,
  };
}

export function formatReceiptDate(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return String(dateStr);
  const dd = String(parts[2]).padStart(2, '0');
  const mm = String(parts[1]).padStart(2, '0');
  const yyyy = parts[0];
  return `${dd}/${mm}/${yyyy}`;
}

export function formatReceiptAmount(amount) {
  const num = Number(amount) || 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: Number.isInteger(num) ? 0 : 2,
  }).format(num);
  return `₹ ${formatted}`;
}

export function getNormalizedPhone(rawPhone) {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  if (!digits || digits.length < 8) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildReceiptWhatsAppMessage(donation) {
  const name = donation.donor_name || 'Donor';
  const amountText = formatReceiptAmount(donation.amount);
  const receiptNo = donation.receipt_no || '—';
  const dateText = formatReceiptDate(donation.donation_date);

  return [
    `Assalamu Alaikum *${name}*,`,
    '',
    `JazakAllahu Khairan for your generous contribution of *${amountText}* towards the *Zahra Centre* at Alqamar near NIT Calicut.`,
    '',
    `Receipt No: ${receiptNo}`,
    `Date: ${dateText}`,
    '',
    'May Allah accept your contribution and make it a source of continuous Sadaqah Jariyah. Ameen.',
    '',
    '— _SDC-NITC Campus Unit_',
  ].join('\n');
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('blob:') && !url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load receipt template image.'));
    img.src = url;
  });
}

function getFieldText(key, donation) {
  switch (key) {
    case 'donor_name':
      return donation?.donor_name || 'Donor Name';
    case 'amount':
      return formatReceiptAmount(donation?.amount ?? 0);
    case 'receipt_no':
      return donation?.receipt_no || '';
    case 'donation_date':
      return formatReceiptDate(donation?.donation_date);
    case 'batch':
      return donation?.batch || '';
    default:
      return '';
  }
}

export function drawReceiptToCanvas(canvas, img, rawConfig, donation, options = {}) {
  if (!canvas || !img) return;
  const config = mergeReceiptConfig(rawConfig);

  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  const maxWidth = options.maxWidth || 1800;
  const targetW = naturalW > maxWidth ? maxWidth : naturalW;
  const targetH = Math.round((naturalH / naturalW) * targetW);

  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const scale = targetW / REF_WIDTH;
  const showGuides = Boolean(options.showGuides);
  const activeKey = options.activeFieldKey || null;

  FIELD_ORDER.forEach((key) => {
    const field = config.fields[key];
    if (!field?.enabled) return;

    const text = getFieldText(key, donation);
    if (!text) return;

    const fontSize = Math.max(10, Math.round((Number(field.fontSize) || 28) * scale));
    const fontWeight = field.fontWeight || '700';
    const fontFamily = field.fontFamily || 'system-ui, -apple-system, sans-serif';
    const align = field.align || 'center';

    ctx.save();
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.fillStyle = field.color || '#3B2618';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';

    const x = (Math.min(100, Math.max(0, Number(field.x) || 50)) / 100) * targetW;
    const y = (Math.min(100, Math.max(0, Number(field.y) || 50)) / 100) * targetH;

    let maxTextWidth = targetW * 0.88;
    if (align === 'left') maxTextWidth = Math.max(targetW * 0.15, targetW - x - 16 * scale);
    if (align === 'right') maxTextWidth = Math.max(targetW * 0.15, x - 16 * scale);

    ctx.fillText(text, x, y, maxTextWidth);

    if (showGuides) {
      const measuredW = Math.min(ctx.measureText(text).width, maxTextWidth);
      const padX = 12 * scale;
      const padY = 8 * scale;
      const boxH = fontSize + padY * 2;
      let boxX = x - measuredW / 2 - padX;
      if (align === 'left') boxX = x - padX;
      if (align === 'right') boxX = x - measuredW - padX;
      const boxY = y - boxH / 2;

      const isActive = key === activeKey;
      ctx.strokeStyle = isActive ? '#16A34A' : 'rgba(67, 40, 24, 0.45)';
      ctx.lineWidth = Math.max(1.5, (isActive ? 3.5 : 1.5) * scale);
      ctx.setLineDash([8 * scale, 6 * scale]);
      ctx.strokeRect(boxX, boxY, measuredW + padX * 2, boxH);

      if (isActive) {
        ctx.setLineDash([]);
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(4, 6 * scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  });
}

export async function renderReceiptBlob(rawConfig, donation) {
  const config = mergeReceiptConfig(rawConfig);
  if (!config.template_url) {
    throw new Error('No receipt template uploaded yet. Upload one in Receipt Format first.');
  }
  const img = await loadImage(config.template_url);
  const canvas = document.createElement('canvas');
  drawReceiptToCanvas(canvas, img, config, donation, { showGuides: false, maxWidth: 1800 });

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Could not generate PNG image.'));
        else resolve(blob);
      },
      'image/png',
      1.0
    );
  });
}
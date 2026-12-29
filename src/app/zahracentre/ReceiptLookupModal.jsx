'use client';

import { useEffect, useRef, useState } from 'react';
import {
  X,
  Search,
  Download,
  Phone,
  Mail,
  MessageCircle,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

const DEFAULT_ADMIN_CONTACTS = {
  phones: ['+919947869318', '+919562470788'],
  displayPhones: ['+91 99478 69318', '+91 95624 70788'],
  email: 'ssfnitcalicut@gmail.com',
};

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function cleanDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Draws using zahra_finance_settings.receipt_format if available, else a crisp branded fallback
async function renderReceipt(canvas, receipt, receiptFormat) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { tainted: false };

  const templateUrl = receiptFormat?.template_url;
  const fieldValues = {
    donor_name: receipt.donor_name || 'Well-Wisher',
    name: receipt.donor_name || 'Well-Wisher',
    amount: formatINR(receipt.amount),
    amount_raw: String(receipt.amount || 0),
    receipt_no: receipt.receipt_no || '—',
    receipt_number: receipt.receipt_no || '—',
    donation_date: formatDate(receipt.donated_at),
    donated_at: formatDate(receipt.donated_at),
    date: formatDate(receipt.donated_at),
    payment_mode: receipt.payment_mode || 'UPI',
    mobile_number: receipt.mobile_number || '',
  };

  if (templateUrl) {
    try {
      const img = await loadImage(templateUrl);
      canvas.width = img.naturalWidth || 1200;
      canvas.height = img.naturalHeight || 800;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const fields = receiptFormat?.fields || receiptFormat?.positions || {};
      for (const [key, cfg] of Object.entries(fields)) {
        if (!cfg || typeof cfg !== 'object') continue;
        if (cfg.visible === false || cfg.enabled === false) continue;
        const text = fieldValues[key];
        if (!text) continue;

        const fontSize = Number(cfg.fontSize || cfg.size || 28);
        const fontWeight = cfg.fontWeight || (cfg.bold ? '700' : '600');
        const fontFamily = cfg.fontFamily || 'Inter, system-ui, sans-serif';
        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        ctx.fillStyle = cfg.color || '#0b3b2e';
        ctx.textAlign = cfg.align || 'left';
        ctx.textBaseline = 'middle';

        const x = Number(cfg.x || 0);
        const y = Number(cfg.y || 0);
        ctx.fillText(String(text), x, y);
      }

      return { tainted: false };
    } catch {
      // Fall through to clean branded receipt if remote template fails to load
    }
  }

  // Fallback branded E-Receipt
  const w = 1200;
  const h = 760;
  canvas.width = w;
  canvas.height = h;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#07281f');
  grad.addColorStop(1, '#14533f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#c8a24b';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  ctx.fillStyle = '#faf8f4';
  ctx.fillRect(62, 168, w - 124, h - 252);

  ctx.fillStyle = '#f7e4b1';
  ctx.textAlign = 'left';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText('STUDENTS’ DEVELOPMENT CELL · NIT CALICUT', 64, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 42px Inter, system-ui, sans-serif';
  ctx.fillText('Zahra Centre E-Receipt', 64, 138);

  ctx.fillStyle = '#f7e4b1';
  ctx.textAlign = 'right';
  ctx.font = '700 24px Inter, system-ui, sans-serif';
  ctx.fillText(`No: ${fieldValues.receipt_no}`, w - 64, 128);

  const drawField = (label, value, x, y, valueSize = 30) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5f7069';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(label.toUpperCase(), x, y);
    ctx.fillStyle = '#0b3b2e';
    ctx.font = `800 ${valueSize}px Inter, system-ui, sans-serif`;
    ctx.fillText(String(value), x, y + 40);
  };

  drawField('Received With Thanks From', fieldValues.donor_name, 110, 240, 36);
  drawField('Amount Contributed', fieldValues.amount, 110, 360, 44);
  drawField('Date', fieldValues.donation_date, 680, 360, 30);
  drawField('Payment Mode', fieldValues.payment_mode, 110, 488, 28);
  drawField('Mobile Number', receipt.mobile_number || '—', 680, 488, 28);

  ctx.strokeStyle = 'rgba(11, 59, 46, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 578);
  ctx.lineTo(w - 110, 578);
  ctx.stroke();

  ctx.fillStyle = '#52635c';
  ctx.font = '600 20px Inter, system-ui, sans-serif';
  ctx.fillText('Thank you for supporting Zahra Centre at NIT Calicut.', 110, 622);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9e7828';
  ctx.font = '700 19px Inter, system-ui, sans-serif';
  ctx.fillText('sdcnitc.vercel.app/zahracentre', w - 110, 622);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 17px Inter, system-ui, sans-serif';
  ctx.fillText(
    'Computer-generated receipt · SDC Secretariat, Alqamar, Companymukk, Kerala - 673601',
    w / 2,
    h - 48
  );

  return { tainted: false };
}

export default function ReceiptLookupModal({ open, onClose, contacts }) {
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notFoundMsg, setNotFoundMsg] = useState('');
  const [receipts, setReceipts] = useState([]);
  const [receiptFormat, setReceiptFormat] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const canvasRef = useRef(null);
  const activeReceipt = receipts[selectedIndex] || null;

  const adminContacts = {
    phones:
      Array.isArray(contacts?.phones) && contacts.phones.length > 0
        ? contacts.phones
        : DEFAULT_ADMIN_CONTACTS.phones,
    displayPhones:
      Array.isArray(contacts?.displayPhones) && contacts.displayPhones.length > 0
        ? contacts.displayPhones
        : DEFAULT_ADMIN_CONTACTS.displayPhones,
    email: contacts?.email || DEFAULT_ADMIN_CONTACTS.email,
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !activeReceipt || !canvasRef.current) return;
    let cancelled = false;
    setRendering(true);
    setDownloaded(false);

    renderReceipt(canvasRef.current, activeReceipt, receiptFormat).finally(() => {
      if (!cancelled) setRendering(false);
    });

    return () => {
      cancelled = true;
    };
  }, [open, activeReceipt, receiptFormat]);

  if (!open) return null;

  async function handleLookup(e) {
    e.preventDefault();
    setErrorMsg('');
    setNotFoundMsg('');
    setReceipts([]);
    setSelectedIndex(0);
    setDownloaded(false);

    const digits = cleanDigits(mobile);
    if (digits.length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/zahra/public/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 404) {
        setNotFoundMsg(
          data?.message ||
            'No receipt was found for this mobile number. Please contact the admins, as your mobile number may not have been entered in the database yet.'
        );
        return;
      }

      if (!res.ok) {
        setErrorMsg(data?.error || 'Could not fetch receipt right now. Please try again.');
        return;
      }

      setReceiptFormat(data.receiptFormat || null);
      setReceipts(data.receipts || []);
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!canvasRef.current || !activeReceipt) return;
    try {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const link = document.createElement('a');
      const safeNo = String(activeReceipt.receipt_no || 'receipt').replace(/[^a-zA-Z0-9-_]/g, '');
      link.download = `Zahra-Centre-Receipt-${safeNo}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 3000);
    } catch {
      setErrorMsg(
        'Could not export this receipt image due to template image permissions. Please contact the admins for a copy.'
      );
    }
  }

  const primaryPhoneHref = adminContacts.phones[0] || DEFAULT_ADMIN_CONTACTS.phones[0];
  const primaryDisplayPhone =
    adminContacts.displayPhones[0] || DEFAULT_ADMIN_CONTACTS.displayPhones[0];
  const waHref = `https://wa.me/${cleanDigits(primaryPhoneHref)}?text=${encodeURIComponent(
    `Assalamu Alaikum, I tried downloading my Zahra Centre donation receipt for mobile number ${mobile}, but it was not found in the database. Could you please check and update it?`
  )}`;

  return (
    <div
      className="zc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zc-receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="zc-modal">
        <div className="zc-modal-head">
          <h3 id="zc-receipt-modal-title">Download Your E-Receipt</h3>
          <button type="button" className="zc-close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: '#52635c' }}>
          Enter the mobile number you shared while donating to Zahra Centre to view and download
          your receipt.
        </p>

        <form onSubmit={handleLookup}>
          <div className="zc-input-group">
            <input
              type="tel"
              inputMode="tel"
              autoFocus
              className="zc-phone-input"
              placeholder="e.g. 9876543210"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              aria-label="Mobile number"
            />
            <button
              type="submit"
              className="zc-btn zc-btn-primary"
              disabled={loading}
              style={{ minWidth: 140 }}
            >
              {loading ? <Loader2 size={17} className="zc-spin" /> : <Search size={17} />}
              {loading ? 'Checking…' : 'Find Receipt'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 12,
              background: '#fdf4f4',
              color: '#9f2d2d',
              fontSize: '0.85rem',
              marginTop: 8,
            }}
          >
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {notFoundMsg && (
          <div className="zc-notfound-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 800,
                color: '#8e2424',
                fontSize: '0.92rem',
              }}
            >
              <AlertCircle size={18} />
              Mobile number not found
            </div>
            <p>{notFoundMsg}</p>
            <div className="zc-contact-btns">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="zc-btn zc-btn-primary zc-btn-sm"
              >
                <MessageCircle size={15} />
                WhatsApp Admin
              </a>
              <a href={`tel:${primaryPhoneHref}`} className="zc-btn zc-btn-outline zc-btn-sm">
                <Phone size={15} />
                {primaryDisplayPhone}
              </a>
              <a
                href={`mailto:${adminContacts.email}`}
                className="zc-btn zc-btn-outline zc-btn-sm"
              >
                <Mail size={15} />
                Email SDC
              </a>
            </div>
          </div>
        )}

        {receipts.length > 0 && (
          <div style={{ marginTop: 14 }}>
            {receipts.length > 1 && (
              <>
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: '#52635c',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  {receipts.length} receipts found — select one:
                </div>
                <div className="zc-receipt-list">
                  {receipts.map((item, idx) => (
                    <button
                      type="button"
                      key={item.id || `${item.receipt_no}-${idx}`}
                      className={`zc-receipt-item ${idx === selectedIndex ? 'active' : ''}`}
                      onClick={() => setSelectedIndex(idx)}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: '#0b3b2e', fontSize: '0.92rem' }}>
                          {item.donor_name}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#52635c' }}>
                          #{item.receipt_no || '—'} · {formatDate(item.donated_at)}
                        </div>
                      </div>
                      <div
                        className="zc-tabular"
                        style={{ fontWeight: 800, color: '#0b3b2e', fontSize: '0.95rem' }}
                      >
                        {formatINR(item.amount)}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="zc-canvas-wrap">
              <canvas ref={canvasRef} aria-label="Zahra Centre donation receipt preview" />
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 14,
              }}
            >
              <div style={{ fontSize: '0.8rem', color: '#52635c' }}>
                {rendering ? 'Preparing receipt…' : `Receipt #${activeReceipt?.receipt_no || '—'}`}
              </div>
              <button
                type="button"
                className="zc-btn zc-btn-primary"
                onClick={handleDownload}
                disabled={rendering}
              >
                {downloaded ? <CheckCircle2 size={17} /> : <Download size={17} />}
                {downloaded ? 'Downloaded!' : 'Download Receipt PNG'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
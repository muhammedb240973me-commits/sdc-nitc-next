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
import {
  loadImage,
  drawReceiptToCanvas,
  renderReceiptBlob,
  formatReceiptAmount,
  formatReceiptDate,
} from '@/components/zahra-finance/receiptCanvas';

const DEFAULT_ADMIN_CONTACTS = {
  phones: ['+919947869318', '+919562470788'],
  displayPhones: ['+91 99478 69318', '+91 95624 70788'],
  email: 'ssfnitcalicut@gmail.com',
};

function cleanDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function buildSafeFilename(donation) {
  const cleanName = (donation?.donor_name || 'Donor')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const receiptPart = (donation?.receipt_no || 'ZC').replace(/[^a-zA-Z0-9-]+/g, '');
  return `${receiptPart}-${cleanName || 'Receipt'}.png`;
}

export default function ReceiptLookupModal({ open, onClose, contacts }) {
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notFoundMsg, setNotFoundMsg] = useState('');
  const [receipts, setReceipts] = useState([]);
  const [receiptConfig, setReceiptConfig] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [templateImg, setTemplateImg] = useState(null);
  const [imgError, setImgError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const canvasRef = useRef(null);
  const activeReceipt = receipts[selectedIndex] || null;
  const templateUrl = receiptConfig?.template_url || '';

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

  // Preload template using the exact same loader as zahracentre/finance/receipts
  useEffect(() => {
    let active = true;
    setImgError('');
    if (!templateUrl) {
      setTemplateImg(null);
      return;
    }
    loadImage(templateUrl)
      .then((img) => {
        if (active) setTemplateImg(img);
      })
      .catch((err) => {
        if (active) {
          setTemplateImg(null);
          setImgError(err.message || 'Could not load receipt template image.');
        }
      });
    return () => {
      active = false;
    };
  }, [templateUrl]);

  // Draw preview using the exact same canvas renderer & options as zahracentre/finance/receipts
  useEffect(() => {
    if (open && activeReceipt && templateImg && canvasRef.current) {
      setDownloaded(false);
      drawReceiptToCanvas(canvasRef.current, templateImg, receiptConfig, activeReceipt, {
        showGuides: false,
        maxWidth: 1080,
      });
    }
  }, [open, activeReceipt, templateImg, receiptConfig]);

  if (!open) return null;

  async function handleLookup(e) {
    e.preventDefault();
    setErrorMsg('');
    setNotFoundMsg('');
    setImgError('');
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

      setReceiptConfig(data.receiptConfig || data.receiptFormat || null);
      setReceipts(data.receipts || []);
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload() {
    if (!activeReceipt || !templateUrl) return;
    setDownloading(true);
    setErrorMsg('');
    try {
      const blob = await renderReceiptBlob(receiptConfig, activeReceipt);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = buildSafeFilename(activeReceipt);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 3000);
    } catch (err) {
      setErrorMsg(
        err.message ||
          'Could not generate receipt PNG. Please contact the admins for a copy.'
      );
    } finally {
      setDownloading(false);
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
                          {item.receipt_no || '—'} · {formatReceiptDate(item.donation_date) || '—'}
                        </div>
                      </div>
                      <div
                        className="zc-tabular"
                        style={{ fontWeight: 800, color: '#0b3b2e', fontSize: '0.95rem' }}
                      >
                        {formatReceiptAmount(item.amount)}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {!templateUrl ? (
              <div className="zc-notfound-box" style={{ background: '#FEF3C7', borderColor: '#FDE68A' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontWeight: 700,
                    color: '#92400E',
                    fontSize: '0.88rem',
                  }}
                >
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  Receipt template is not available yet. Please contact the admins.
                </div>
              </div>
            ) : (
              <>
                <div className="zc-canvas-wrap" style={{ lineHeight: 0 }}>
                  {imgError ? (
                    <div
                      style={{
                        padding: '24px 16px',
                        textAlign: 'center',
                        color: '#9f2d2d',
                        fontSize: '0.86rem',
                        lineHeight: 1.4,
                      }}
                    >
                      {imgError}
                    </div>
                  ) : templateImg ? (
                    <canvas ref={canvasRef} aria-label="Zahra Centre donation receipt preview" />
                  ) : (
                    <div
                      style={{
                        padding: '44px 20px',
                        textAlign: 'center',
                        color: '#52635c',
                        fontSize: '0.88rem',
                        lineHeight: 1.5,
                      }}
                    >
                      <Loader2 size={22} className="zc-spin" style={{ margin: '0 auto 8px' }} />
                      <div>Rendering your E-Receipt…</div>
                    </div>
                  )}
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
                    {!templateImg && !imgError
                      ? 'Preparing receipt…'
                      : `Receipt ${activeReceipt?.receipt_no || '—'}`}
                  </div>
                  <button
                    type="button"
                    className="zc-btn zc-btn-primary"
                    onClick={handleDownload}
                    disabled={downloading || !templateImg}
                  >
                    {downloading ? (
                      <Loader2 size={17} className="zc-spin" />
                    ) : downloaded ? (
                      <CheckCircle2 size={17} />
                    ) : (
                      <Download size={17} />
                    )}
                    {downloading ? 'Preparing PNG…' : downloaded ? 'Downloaded!' : 'Download Receipt PNG'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
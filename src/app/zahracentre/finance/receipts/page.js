'use client';
import { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Search,
  Download,
  Share2,
  Eye,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Phone,
  Calendar,
  GraduationCap,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useZahraFinance } from '@/components/zahra-finance/ZahraFinanceShell';
import { formatINR, formatDate, formatSqFt } from '@/components/zahra-finance/format';
import {
  loadImage,
  drawReceiptToCanvas,
  renderReceiptBlob,
  getNormalizedPhone,
  buildReceiptWhatsAppMessage,
} from '@/components/zahra-finance/receiptCanvas';

function buildSafeFilename(donation) {
  const cleanName = (donation.donor_name || 'Donor')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const receiptPart = (donation.receipt_no || 'ZC').replace(/[^a-zA-Z0-9-]+/g, '');
  return `${receiptPart}-${cleanName || 'Receipt'}.png`;
}

export default function ZahraReceiptsPage() {
  const { donations, setDonations, receiptConfig, loadingData, isAdmin } = useZahraFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('All'); // All | Pending | Sent | HasMobile | NoMobile
  const [banner, setBanner] = useState(null);

  const [busyId, setBusyId] = useState(null); // `${id}-dl` | `${id}-wa` | `${id}-sent`
  const [previewDonation, setPreviewDonation] = useState(null);
  const [templateImg, setTemplateImg] = useState(null);
  const previewCanvasRef = useRef(null);

  const hasTemplate = Boolean(receiptConfig?.template_url);

  const showBanner = (type, message) => {
    setBanner({ type, message });
    setTimeout(() => setBanner(null), 5000);
  };

  // Preload template once for fast preview & export
  useEffect(() => {
    let active = true;
    if (!receiptConfig?.template_url) {
      setTemplateImg(null);
      return;
    }
    loadImage(receiptConfig.template_url)
      .then((img) => {
        if (active) setTemplateImg(img);
      })
      .catch(() => {
        if (active) setTemplateImg(null);
      });
    return () => {
      active = false;
    };
  }, [receiptConfig?.template_url]);

  // Draw preview canvas whenever modal opens
  useEffect(() => {
    if (previewDonation && templateImg && previewCanvasRef.current) {
      drawReceiptToCanvas(previewCanvasRef.current, templateImg, receiptConfig, previewDonation, {
        showGuides: false,
        maxWidth: 1080,
      });
    }
  }, [previewDonation, templateImg, receiptConfig]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && previewDonation) setPreviewDonation(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewDonation]);

  const counts = useMemo(() => {
    const sent = donations.filter((d) => d.whatsapp_sent).length;
    const withMobile = donations.filter((d) => Boolean(getNormalizedPhone(d.mobile_number))).length;
    return {
      all: donations.length,
      sent,
      pending: donations.length - sent,
      withMobile,
      noMobile: donations.length - withMobile,
    };
  }, [donations]);

  const filteredDonations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return donations.filter((d) => {
      const matchesQuery =
        !q ||
        (d.donor_name || '').toLowerCase().includes(q) ||
        (d.receipt_no || '').toLowerCase().includes(q) ||
        (d.mobile_number || '').toLowerCase().includes(q) ||
        (d.batch || '').toLowerCase().includes(q);
      if (!matchesQuery) return false;

      const hasMobile = Boolean(getNormalizedPhone(d.mobile_number));
      if (filter === 'Sent') return d.whatsapp_sent;
      if (filter === 'Pending') return !d.whatsapp_sent;
      if (filter === 'HasMobile') return hasMobile;
      if (filter === 'NoMobile') return !hasMobile;
      return true;
    });
  }, [donations, searchQuery, filter]);

  const triggerBlobDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownload = async (donation) => {
    if (!hasTemplate) {
      showBanner(
        'error',
        isAdmin
          ? 'Please upload a template in Receipt Format first.'
          : 'No receipt template has been uploaded by an admin yet.'
      );
      return;
    }
    setBusyId(`${donation.id}-dl`);
    try {
      const blob = await renderReceiptBlob(receiptConfig, donation);
      triggerBlobDownload(blob, buildSafeFilename(donation));
    } catch (err) {
      showBanner('error', err.message || 'Could not generate receipt PNG.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWhatsAppShare = async (donation) => {
    const phone = getNormalizedPhone(donation.mobile_number);
    const message = buildReceiptWhatsAppMessage(donation);

    setBusyId(`${donation.id}-wa`);
    try {
      let blob = null;
      if (hasTemplate) {
        blob = await renderReceiptBlob(receiptConfig, donation);
      }

      // On mobile browsers that support sharing files natively (attaches PNG + text!)
      if (blob && typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([blob], buildSafeFilename(donation), { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `Zahra Centre E-Receipt ${donation.receipt_no || ''}`,
              text: message,
            });
            showBanner(
              'success',
              `Shared receipt for ${donation.donor_name}. Tap "Mark Sent" once confirmed.`
            );
            return;
          } catch (shareErr) {
            if (shareErr?.name === 'AbortError') return;
          }
        }
      }

      // Desktop / fallback: download PNG + open WhatsApp Web/App with pre-filled text
      if (blob) {
        triggerBlobDownload(blob, buildSafeFilename(donation));
      }

      const waUrl = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');

      showBanner(
        'success',
        blob
          ? `PNG downloaded & WhatsApp opened for ${donation.donor_name}. Attach the image and hit "Mark Sent".`
          : `WhatsApp opened for ${donation.donor_name}. Hit "Mark Sent" once delivered.`
      );
    } catch (err) {
      showBanner('error', err.message || 'Could not share receipt.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSent = async (donation) => {
    const nextSent = !donation.whatsapp_sent;
    setBusyId(`${donation.id}-sent`);
    try {
      const res = await fetch('/api/zahra/donations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: donation.id, whatsapp_sent: nextSent }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update receipt status.');

      setDonations((prev) => prev.map((item) => (item.id === donation.id ? data.donation : item)));
      if (previewDonation?.id === donation.id) setPreviewDonation(data.donation);
    } catch (err) {
      showBanner('error', err.message || 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.4rem, 4vw, 1.85rem)', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
            E-Receipts
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--zf-muted)', margin: '4px 0 0' }}>
            Download individual PNG receipts, share on WhatsApp, and mark them as sent.
          </p>
        </div>

        <Link href="/zahracentre/finance/receipt-format" className="zf-btn zf-btn-outline">
          <SlidersHorizontal size={15} /> {isAdmin ? 'Edit Receipt Format' : 'View Receipt Format'}
        </Link>
      </div>

      {/* Warning if no template uploaded */}
      {!hasTemplate && !loadingData && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            padding: '14px 16px',
            borderRadius: '12px',
            background: '#FEF3C7',
            border: '1px solid #FDE68A',
            color: '#92400E',
          }}
        >
          <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>
            <strong>Receipt template not set yet.</strong>{' '}
            {isAdmin
              ? 'Upload your blank E-Receipt design and align the fields first.'
              : 'Ask an admin to upload the blank E-Receipt design and align the fields first.'}
          </div>
          {isAdmin && (
            <Link href="/zahracentre/finance/receipt-format" className="zf-btn zf-btn-primary" style={{ padding: '8px 13px', fontSize: '0.8rem' }}>
              Set Up Receipt Format
            </Link>
          )}
        </div>
      )}

      {/* Feedback Banner */}
      {banner && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '11px 14px',
            borderRadius: '10px',
            fontSize: '0.85rem',
            fontWeight: 600,
            background: banner.type === 'success' ? 'var(--zf-success-bg)' : 'var(--zf-danger-bg)',
            color: banner.type === 'success' ? 'var(--zf-success)' : 'var(--zf-danger)',
            border: `1px solid ${banner.type === 'success' ? '#BBF7D0' : '#FECACA'}`,
          }}
        >
          {banner.type === 'success' ? <CheckCircle2 size={17} style={{ flexShrink: 0 }} /> : <AlertCircle size={17} style={{ flexShrink: 0 }} />}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Search & Filter Tabs */}
      <div className="zf-card" style={{ padding: '14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 0 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--zf-muted)', pointerEvents: 'none' }}
            />
            <input
              type="text"
              className="zf-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search donor name, receipt no, mobile, or batch..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {[
              { id: 'All', label: `All (${counts.all})` },
              { id: 'Pending', label: `Pending (${counts.pending})` },
              { id: 'Sent', label: `Sent (${counts.sent})` },
              { id: 'HasMobile', label: `With Mobile (${counts.withMobile})` },
              { id: 'NoMobile', label: `No Mobile (${counts.noMobile})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`zf-btn ${filter === tab.id ? 'zf-btn-primary' : 'zf-btn-outline'}`}
                style={{ padding: '7px 11px', fontSize: '0.76rem' }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {loadingData && donations.length === 0 ? (
        <div className="zf-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--zf-muted)' }}>
          <Loader2 size={24} className="zf-spin" style={{ margin: '0 auto 8px', color: 'var(--zf-olive)' }} />
          <div>Loading E-Receipts...</div>
        </div>
      ) : filteredDonations.length === 0 ? (
        <div className="zf-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--zf-muted)' }}>
          No matching donation records found.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '14px' }}>
          {filteredDonations.map((d) => {
            const hasMobile = Boolean(getNormalizedPhone(d.mobile_number));
            const isDlBusy = busyId === `${d.id}-dl`;
            const isWaBusy = busyId === `${d.id}-wa`;
            const isSentBusy = busyId === `${d.id}-sent`;

            return (
              <div
                key={d.id}
                className="zf-card"
                style={{
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  borderColor: d.whatsapp_sent ? '#BBF7D0' : 'var(--zf-border)',
                }}
              >
                {/* Top row: Receipt no + status badge */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--zf-muted)', letterSpacing: '0.04em' }}>
                    {d.receipt_no || '—'}
                  </span>
                  <span className={`zf-badge ${d.whatsapp_sent ? 'zf-badge-success' : 'zf-badge-pending'}`}>
                    {d.whatsapp_sent ? (
                      <>
                        <Check size={12} /> Sent
                      </>
                    ) : (
                      'Pending'
                    )}
                  </span>
                </div>

                {/* Donor Name + Amount */}
                <div>
                  <div style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--zf-primary)', lineHeight: 1.25, wordBreak: 'break-word' }}>
                    {d.donor_name}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.35rem', fontWeight: 900, color: 'var(--zf-olive)' }}>
                      {formatINR(d.amount)}
                    </span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--zf-muted)' }}>
                      ({formatSqFt(d.amount)} Sq. Ft.)
                    </span>
                  </div>
                </div>

                {/* Metadata */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.79rem', color: 'var(--zf-muted)', paddingTop: '8px', borderTop: '1px solid var(--zf-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Calendar size={13} /> {formatDate(d.donation_date)}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Phone size={13} />
                    {hasMobile ? d.mobile_number : <span style={{ fontStyle: 'italic' }}>No mobile number provided</span>}
                  </div>
                  {d.batch && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <GraduationCap size={13} /> {d.batch}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setPreviewDonation(d)}
                      disabled={!hasTemplate}
                      className="zf-btn zf-btn-outline"
                      style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                    >
                      <Eye size={14} /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(d)}
                      disabled={!hasTemplate || isDlBusy}
                      className="zf-btn zf-btn-primary"
                      style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                    >
                      {isDlBusy ? <Loader2 size={14} className="zf-spin" /> : <Download size={14} />}
                      Download
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => handleWhatsAppShare(d)}
                      disabled={isWaBusy || (!hasMobile && !hasTemplate)}
                      className={`zf-btn ${hasMobile ? 'zf-btn-whatsapp' : 'zf-btn-outline'}`}
                      style={{ flex: 1.3, padding: '8px', fontSize: '0.8rem' }}
                      title={hasMobile ? `Share to ${d.mobile_number} on WhatsApp` : 'Open share sheet manually'}
                    >
                      {isWaBusy ? <Loader2 size={14} className="zf-spin" /> : <Share2 size={14} />}
                      {hasMobile ? 'WhatsApp' : 'Share'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleSent(d)}
                      disabled={isSentBusy}
                      className={`zf-btn ${d.whatsapp_sent ? 'zf-btn-olive' : 'zf-btn-outline'}`}
                      style={{ flex: 1, padding: '8px', fontSize: '0.8rem' }}
                    >
                      {isSentBusy ? (
                        <Loader2 size={14} className="zf-spin" />
                      ) : d.whatsapp_sent ? (
                        <>
                          <Check size={14} /> Sent
                        </>
                      ) : (
                        'Mark Sent'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewDonation && (
        <div
          onClick={() => setPreviewDonation(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(28, 18, 11, 0.65)',
            backdropFilter: 'blur(2px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 95,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '540px',
              maxHeight: '94vh',
              overflowY: 'auto',
              background: 'var(--zf-surface)',
              borderRadius: '18px',
              padding: '20px',
              border: '1px solid var(--zf-border)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.3)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
                  {previewDonation.donor_name}
                </h2>
                <div style={{ fontSize: '0.78rem', color: 'var(--zf-muted)' }}>
                  {previewDonation.receipt_no} • {formatINR(previewDonation.amount)}
                </div>
              </div>
              <button
                type="button"
                className="zf-icon-btn"
                onClick={() => setPreviewDonation(null)}
                aria-label="Close preview"
                style={{ width: '34px', height: '34px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--zf-border)', background: '#EFE9DE', lineHeight: 0 }}>
              {templateImg ? (
                <canvas ref={previewCanvasRef} style={{ width: '100%', height: 'auto', display: 'block' }} />
              ) : (
                <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--zf-muted)', lineHeight: 1.4 }}>
                  <Loader2 size={24} className="zf-spin" style={{ margin: '0 auto 8px' }} />
                  <div>Rendering receipt...</div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px' }}>
              <button
                type="button"
                onClick={() => handleDownload(previewDonation)}
                disabled={busyId === `${previewDonation.id}-dl`}
                className="zf-btn zf-btn-primary"
                style={{ flex: 1 }}
              >
                <Download size={14} /> Download PNG
              </button>
              <button
                type="button"
                onClick={() => handleWhatsAppShare(previewDonation)}
                disabled={busyId === `${previewDonation.id}-wa`}
                className="zf-btn zf-btn-whatsapp"
                style={{ flex: 1 }}
              >
                <Share2 size={14} /> WhatsApp
              </button>
              <button
                type="button"
                onClick={() => handleToggleSent(previewDonation)}
                disabled={busyId === `${previewDonation.id}-sent`}
                className={`zf-btn ${previewDonation.whatsapp_sent ? 'zf-btn-olive' : 'zf-btn-outline'}`}
                style={{ flex: '1 1 100%' }}
              >
                {previewDonation.whatsapp_sent ? (
                  <>
                    <Check size={14} /> Marked as Sent (Click to Undo)
                  </>
                ) : (
                  'Mark as Sent'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
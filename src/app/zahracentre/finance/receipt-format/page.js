'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Upload,
  Save,
  Download,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Lock,
} from 'lucide-react';
import { useZahraFinance } from '@/components/zahra-finance/ZahraFinanceShell';
import {
  DEFAULT_RECEIPT_CONFIG,
  FIELD_ORDER,
  FONT_OPTIONS,
  mergeReceiptConfig,
  loadImage,
  drawReceiptToCanvas,
  renderReceiptBlob,
} from '@/components/zahra-finance/receiptCanvas';

const WEIGHT_OPTIONS = [
  { label: 'Normal (400)', value: '400' },
  { label: 'Medium (500)', value: '500' },
  { label: 'SemiBold (600)', value: '600' },
  { label: 'Bold (700)', value: '700' },
  { label: 'ExtraBold (800)', value: '800' },
  { label: 'Black (900)', value: '900' },
];

export default function ZahraReceiptFormatPage() {
  const { receiptConfig, setReceiptConfig, loadingData, isAdmin } = useZahraFinance();

  const [draft, setDraft] = useState(() => mergeReceiptConfig(receiptConfig));
  const [hasInitialized, setHasInitialized] = useState(false);
  const [hasUnsaved, setHasUnsaved] = useState(false);

  const [activeFieldKey, setActiveFieldKey] = useState('donor_name');
  const [showGuides, setShowGuides] = useState(true);
  const [sample, setSample] = useState({
    donor_name: 'Muhammed Rafi',
    amount: 4500,
    receipt_no: 'ZC-2026-0001',
    donation_date: new Date().toISOString().slice(0, 10),
    batch: '2018 Mech',
  });

  const [templateImg, setTemplateImg] = useState(null);
  const [imgLoading, setImgLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloadingSample, setIsDownloadingSample] = useState(false);
  const [banner, setBanner] = useState(null);

  const canvasRef = useRef(null);
  const isDraggingRef = useRef(false);

  const showBanner = (type, message) => {
    setBanner({ type, message });
    setTimeout(() => setBanner(null), 4000);
  };

  useEffect(() => {
    if (receiptConfig && !hasInitialized) {
      setDraft(mergeReceiptConfig(receiptConfig));
      setHasInitialized(true);
    }
  }, [receiptConfig, hasInitialized]);

  useEffect(() => {
    let active = true;
    if (!draft.template_url) {
      setTemplateImg(null);
      return;
    }
    setImgLoading(true);
    loadImage(draft.template_url)
      .then((img) => {
        if (active) setTemplateImg(img);
      })
      .catch((err) => {
        if (active) {
          setTemplateImg(null);
          showBanner('error', err.message);
        }
      })
      .finally(() => {
        if (active) setImgLoading(false);
      });
    return () => {
      active = false;
    };
  }, [draft.template_url]);

  useEffect(() => {
    if (!canvasRef.current || !templateImg) return;
    drawReceiptToCanvas(canvasRef.current, templateImg, draft, sample, {
      showGuides,
      activeFieldKey,
      maxWidth: 1200,
    });
  }, [templateImg, draft, sample, showGuides, activeFieldKey]);

  const updateField = (key, patch) => {
    if (!isAdmin) return;
    setHasUnsaved(true);
    setDraft((prev) => ({
      ...prev,
      fields: {
        ...prev.fields,
        [key]: {
          ...prev.fields[key],
          ...patch,
        },
      },
    }));
  };

  const resetActiveField = () => {
    if (!isAdmin) return;
    updateField(activeFieldKey, { ...DEFAULT_RECEIPT_CONFIG.fields[activeFieldKey] });
  };

  const handleTemplateUpload = async (e) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showBanner('error', 'Please upload a PNG or JPG image of the blank E-Receipt template.');
      e.target.value = '';
      return;
    }

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
    if (!cloudName || !uploadPreset) {
      showBanner('error', 'Cloudinary env variables are missing.');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', uploadPreset);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Cloudinary upload failed.');

      const updated = { ...draft, template_url: data.secure_url };
      setDraft(updated);
      setHasUnsaved(true);
      showBanner('success', 'Template uploaded! Position your fields and click Save Format.');
    } catch (err) {
      showBanner('error', err.message || 'Template upload failed.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    if (!isAdmin) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/zahra/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: draft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save receipt format.');
      setReceiptConfig(data.config);
      setDraft(mergeReceiptConfig(data.config));
      setHasUnsaved(false);
      showBanner('success', 'Receipt format saved! E-Receipts will now use this layout.');
    } catch (err) {
      showBanner('error', err.message || 'Failed to save format.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadSample = async () => {
    if (!draft.template_url) return;
    setIsDownloadingSample(true);
    try {
      const blob = await renderReceiptBlob(draft, sample);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'zahra-sample-receipt.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      showBanner('error', err.message || 'Could not render sample receipt.');
    } finally {
      setIsDownloadingSample(false);
    }
  };

  const moveActiveFieldToPointer = (e) => {
    if (!isAdmin) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const x = Math.round(Math.min(100, Math.max(0, rawX)) * 2) / 2;
    const y = Math.round(Math.min(100, Math.max(0, rawY)) * 2) / 2;
    updateField(activeFieldKey, { x, y, enabled: true });
  };

  const handlePointerDown = (e) => {
    if (!templateImg || !isAdmin) return;
    isDraggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    moveActiveFieldToPointer(e);
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current || !isAdmin) return;
    moveActiveFieldToPointer(e);
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const activeField = draft.fields[activeFieldKey];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.4rem, 4vw, 1.85rem)', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
            Receipt Format
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--zf-muted)', margin: '4px 0 0' }}>
            {isAdmin
              ? 'Upload your blank E-Receipt design, tap or drag directly on the preview to align fields, and save.'
              : 'Inspect the saved E-Receipt layout, preview with sample text, and download a sample PNG.'}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          {isAdmin && hasUnsaved && (
            <span className="zf-badge zf-badge-pending">Unsaved changes</span>
          )}
          <button
            type="button"
            onClick={handleDownloadSample}
            disabled={!draft.template_url || isDownloadingSample}
            className="zf-btn zf-btn-outline"
          >
            {isDownloadingSample ? <Loader2 size={15} className="zf-spin" /> : <Download size={15} />}
            Sample PNG
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="zf-btn zf-btn-olive"
            >
              {isSaving ? <Loader2 size={15} className="zf-spin" /> : <Save size={15} />}
              Save Format
            </button>
          )}
        </div>
      </div>

      {/* Viewer Read-Only Notice */}
      {!isAdmin && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            padding: '11px 14px',
            borderRadius: '10px',
            fontSize: '0.85rem',
            fontWeight: 600,
            background: 'var(--zf-olive-soft)',
            color: 'var(--zf-primary)',
            border: '1px solid var(--zf-border)',
          }}
        >
          <Lock size={16} style={{ flexShrink: 0, color: 'var(--zf-olive)' }} />
          <span>
            Read-only preview: Only an admin can upload a new template or modify receipt field positions and styles.
          </span>
        </div>
      )}

      {/* Status Banner */}
      {banner && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '11px 14px',
            borderRadius: '10px',
            fontSize: '0.86rem',
            fontWeight: 600,
            background: banner.type === 'success' ? 'var(--zf-success-bg)' : 'var(--zf-danger-bg)',
            color: banner.type === 'success' ? 'var(--zf-success)' : 'var(--zf-danger)',
            border: `1px solid ${banner.type === 'success' ? '#BBF7D0' : '#FECACA'}`,
          }}
        >
          {banner.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Template Upload Bar */}
      <div className="zf-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--zf-primary)' }}>
            1. Blank E-Receipt Template Image
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--zf-muted)', marginTop: '2px' }}>
            {isAdmin
              ? 'Upload a clean PNG or JPG without donor text (recommended ratio: 4:5 portrait, e.g. 1080×1350).'
              : draft.template_url
                ? 'Active template configured by admin.'
                : 'No template has been uploaded yet.'}
          </div>
        </div>
        {isAdmin ? (
          <label
            className={`zf-btn ${isUploading ? 'zf-btn-outline' : 'zf-btn-primary'}`}
            style={{ cursor: isUploading ? 'not-allowed' : 'pointer' }}
          >
            {isUploading ? (
              <>
                <Loader2 size={15} className="zf-spin" /> Uploading...
              </>
            ) : (
              <>
                <Upload size={15} /> {draft.template_url ? 'Replace Template' : 'Upload Template'}
              </>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleTemplateUpload}
              disabled={isUploading}
              style={{ display: 'none' }}
            />
          </label>
        ) : (
          <span className="zf-badge zf-badge-neutral">Read Only</span>
        )}
      </div>

      {/* Main Editor Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '18px', alignItems: 'start' }}>
        {/* Left: Live Canvas Preview */}
        <div className="zf-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--zf-primary)' }}>
              2. Live Alignment Preview
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, color: 'var(--zf-muted)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
              />
              Show Guides
            </label>
          </div>

          {!draft.template_url ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', border: '2px dashed var(--zf-border)', borderRadius: '12px', color: 'var(--zf-muted)', background: 'var(--zf-surface-alt)' }}>
              <ImageIcon size={36} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>No template uploaded yet</div>
              <div style={{ fontSize: '0.78rem', marginTop: '4px' }}>
                {isAdmin
                  ? 'Upload your blank E-Receipt image above to start aligning fields.'
                  : 'Ask an admin to upload the blank E-Receipt image.'}
              </div>
            </div>
          ) : imgLoading || loadingData ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--zf-muted)' }}>
              <Loader2 size={26} className="zf-spin" style={{ margin: '0 auto 8px', color: 'var(--zf-olive)' }} />
              <div>Loading preview...</div>
            </div>
          ) : (
            <>
              <div style={{ fontSize: '0.76rem', color: 'var(--zf-muted)', marginBottom: '8px' }}>
                {isAdmin ? (
                  <>
                    Tip: Tap or drag anywhere on the image to move <strong style={{ color: 'var(--zf-olive)' }}>{activeField.label}</strong>.
                  </>
                ) : (
                  <>
                    Highlighting <strong style={{ color: 'var(--zf-olive)' }}>{activeField.label}</strong> position (read-only).
                  </>
                )}
              </div>
              <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--zf-border)', background: '#EEE7DC', lineHeight: 0 }}>
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    touchAction: isAdmin ? 'none' : 'auto',
                    cursor: isAdmin ? 'crosshair' : 'default',
                  }}
                />
              </div>
            </>
          )}
        </div>

        {/* Right: Field Controls */}
        <div className="zf-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--zf-primary)', marginBottom: '10px' }}>
              {isAdmin ? '3. Select Field to Align' : '3. Inspect Field Settings'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {FIELD_ORDER.map((key) => {
                const f = draft.fields[key];
                const isActive = key === activeFieldKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveFieldKey(key)}
                    className={`zf-btn ${isActive ? 'zf-btn-olive' : 'zf-btn-outline'}`}
                    style={{
                      padding: '7px 11px',
                      fontSize: '0.78rem',
                      opacity: f.enabled || isActive ? 1 : 0.6,
                    }}
                  >
                    {f.label} {!f.enabled ? '(Off)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <fieldset
            disabled={!isAdmin}
            style={{
              border: 'none',
              padding: '14px 0 0',
              margin: 0,
              minWidth: 0,
              borderTop: '1px solid var(--zf-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              opacity: isAdmin ? 1 : 0.72,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', fontWeight: 800, color: 'var(--zf-primary)', cursor: isAdmin ? 'pointer' : 'not-allowed' }}>
                <input
                  type="checkbox"
                  checked={Boolean(activeField.enabled)}
                  onChange={(e) => updateField(activeFieldKey, { enabled: e.target.checked })}
                />
                Show &ldquo;{activeField.label}&rdquo; on Receipt
              </label>
              <button
                type="button"
                onClick={resetActiveField}
                className="zf-btn zf-btn-outline"
                style={{ padding: '5px 10px', fontSize: '0.74rem' }}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>

            {/* X / Y Position Sliders */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="zf-label">X Position ({activeField.x}%)</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={activeField.x}
                  onChange={(e) => updateField(activeFieldKey, { x: Number(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label className="zf-label">Y Position ({activeField.y}%)</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={activeField.y}
                  onChange={(e) => updateField(activeFieldKey, { y: Number(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            {/* Font Size & Color */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '12px', alignItems: 'end' }}>
              <div>
                <label className="zf-label">Font Size ({activeField.fontSize}px)</label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="range"
                    min="10"
                    max="110"
                    step="1"
                    value={activeField.fontSize}
                    onChange={(e) => updateField(activeFieldKey, { fontSize: Number(e.target.value) })}
                    style={{ flex: 1 }}
                  />
                  <input
                    type="number"
                    min="10"
                    max="150"
                    className="zf-input"
                    style={{ width: '68px', padding: '7px 8px', textAlign: 'center' }}
                    value={activeField.fontSize}
                    onChange={(e) => updateField(activeFieldKey, { fontSize: Number(e.target.value) || 24 })}
                  />
                </div>
              </div>

              <div>
                <label className="zf-label">Color</label>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <input
                    type="color"
                    value={activeField.color}
                    onChange={(e) => updateField(activeFieldKey, { color: e.target.value })}
                    style={{ width: '40px', height: '38px', border: '1px solid var(--zf-border)', borderRadius: '8px', padding: '2px', background: '#FFF', cursor: isAdmin ? 'pointer' : 'not-allowed' }}
                  />
                  <input
                    type="text"
                    className="zf-input"
                    style={{ padding: '8px', fontSize: '0.8rem' }}
                    value={activeField.color}
                    onChange={(e) => updateField(activeFieldKey, { color: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Font Family & Weight */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
              <div>
                <label className="zf-label">Font Style</label>
                <select
                  className="zf-select"
                  value={activeField.fontFamily}
                  onChange={(e) => updateField(activeFieldKey, { fontFamily: e.target.value })}
                >
                  {FONT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="zf-label">Font Weight</label>
                <select
                  className="zf-select"
                  value={activeField.fontWeight}
                  onChange={(e) => updateField(activeFieldKey, { fontWeight: e.target.value })}
                >
                  {WEIGHT_OPTIONS.map((w) => (
                    <option key={w.value} value={w.value}>{w.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Alignment */}
            <div>
              <label className="zf-label">Text Alignment</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                {[
                  { id: 'left', icon: AlignLeft, label: 'Left' },
                  { id: 'center', icon: AlignCenter, label: 'Center' },
                  { id: 'right', icon: AlignRight, label: 'Right' },
                ].map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updateField(activeFieldKey, { align: id })}
                    className={`zf-btn ${activeField.align === id ? 'zf-btn-primary' : 'zf-btn-outline'}`}
                    style={{ flex: 1, padding: '8px' }}
                  >
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>
            </div>
          </fieldset>

          {/* Sample Text Testing */}
          <div style={{ paddingTop: '14px', borderTop: '1px solid var(--zf-border)' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--zf-primary)', marginBottom: '10px' }}>
              Test Preview Text (Not Saved)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
              <input
                type="text"
                className="zf-input"
                style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                placeholder="Sample donor name"
                value={sample.donor_name}
                onChange={(e) => setSample({ ...sample, donor_name: e.target.value })}
              />
              <input
                type="number"
                className="zf-input"
                style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                placeholder="Sample amount"
                value={sample.amount}
                onChange={(e) => setSample({ ...sample, amount: e.target.value })}
              />
              <input
                type="text"
                className="zf-input"
                style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                placeholder="Sample receipt no"
                value={sample.receipt_no}
                onChange={(e) => setSample({ ...sample, receipt_no: e.target.value })}
              />
              <input
                type="text"
                className="zf-input"
                style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                placeholder="Sample batch"
                value={sample.batch}
                onChange={(e) => setSample({ ...sample, batch: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
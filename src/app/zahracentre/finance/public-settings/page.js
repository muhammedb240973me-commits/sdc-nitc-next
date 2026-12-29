'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DEFAULT_PUBLIC_SETTINGS } from '@/lib/zahraPublicDefaults';
import './public-settings.css';

export default function PublicPageSettings() {
  const [form, setForm] = useState(DEFAULT_PUBLIC_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/zahra/public-settings?t=${Date.now()}`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Could not load settings');
        }
        setForm({
          ...DEFAULT_PUBLIC_SETTINGS,
          ...(data.settings || {}),
          offers:
            Array.isArray(data.settings?.offers) && data.settings.offers.length > 0
              ? data.settings.offers
              : DEFAULT_PUBLIC_SETTINGS.offers,
        });
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateOffer(index, field, value) {
    setForm((prev) => {
      const next = [...(prev.offers || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, offers: next };
    });
  }

  function addOffer() {
    setForm((prev) => ({
      ...prev,
      offers: [...(prev.offers || []), { title: '', description: '' }],
    }));
  }

  function removeOffer(index) {
    setForm((prev) => ({
      ...prev,
      offers: (prev.offers || []).filter((_, idx) => idx !== index),
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/zahra/public-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save settings');
      }
      setForm({
        ...DEFAULT_PUBLIC_SETTINGS,
        ...(data.settings || {}),
        offers: Array.isArray(data.settings?.offers)
          ? data.settings.offers
          : form.offers || DEFAULT_PUBLIC_SETTINGS.offers,
      });
      setMessage({ type: 'success', text: 'Public page settings saved and live.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="zps-page">
        <div className="zps-loading">Loading Public Page Settings…</div>
      </div>
    );
  }

  return (
    <div className="zps-page">
      <div className="zps-container">
        <header className="zps-header">
          <div>
            <Link href="/zahracentre/finance" className="zps-back">
              ← Back to Finance Portal
            </Link>
            <h1 className="zps-title">Public Page Settings</h1>
            <p className="zps-sub">
              Control everything shown on <code className="zps-code">/zahracentre</code>. Individual
              donations sync automatically from your Donations ledger.
            </p>
          </div>
          <a
            href="/zahracentre"
            target="_blank"
            rel="noopener noreferrer"
            className="zps-btn zps-btn-outline"
          >
            View Public Page ↗
          </a>
        </header>

        {message && (
          <div className={`zps-alert ${message.type === 'success' ? 'success' : 'error'}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleSave} className="zps-form">
          <section className="zps-card">
            <h2 className="zps-card-title">Fundraising Figures &amp; Status</h2>

            <div className="zps-grid-3">
              <div>
                <label className="zps-label">Target Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="zps-input"
                  value={form.target_amount ?? 0}
                  onChange={(e) => updateField('target_amount', e.target.value)}
                />
                <p className="zps-help">Set to 0 to hide the progress percentage bar.</p>
              </div>
              <div>
                <label className="zps-label">Opening / Pre-Portal Collected (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="zps-input"
                  value={form.opening_collected ?? 0}
                  onChange={(e) => updateField('opening_collected', e.target.value)}
                />
                <p className="zps-help">
                  Added to the sum of <code className="zps-code">zahra_donations</code>.
                </p>
              </div>
              <div>
                <label className="zps-label">Opening / Pre-Portal Expense (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="zps-input"
                  value={form.opening_expense ?? 0}
                  onChange={(e) => updateField('opening_expense', e.target.value)}
                />
                <p className="zps-help">
                  Added to the sum of <code className="zps-code">zahra_expenses</code>.
                </p>
              </div>
            </div>

            <div className="zps-grid-2 zps-mt-14">
              <div>
                <label className="zps-label">Status Badge</label>
                <input
                  type="text"
                  className="zps-input"
                  value={form.status_label ?? ''}
                  onChange={(e) => updateField('status_label', e.target.value)}
                  placeholder="Fundraising Active"
                />
              </div>
              <div>
                <label className="zps-label">Live Announcement Banner (Optional)</label>
                <input
                  type="text"
                  className="zps-input"
                  value={form.announcement_banner ?? ''}
                  onChange={(e) => updateField('announcement_banner', e.target.value)}
                  placeholder="Leave blank to hide banner"
                />
              </div>
            </div>

            <div className="zps-mt-14">
              <label className="zps-label">Public Note Below Summary (Optional)</label>
              <input
                type="text"
                className="zps-input"
                value={form.public_note ?? ''}
                onChange={(e) => updateField('public_note', e.target.value)}
                placeholder="e.g. Figures exclude pledged amounts awaiting bank confirmation."
              />
            </div>
          </section>

          <section className="zps-card">
            <h2 className="zps-card-title">Visibility Controls</h2>
            <div className="zps-toggle-grid">
              {[
                ['show_individual_donations', 'Show individual donation amounts list'],
                ['show_donor_names', 'Show donor names (off = show "Well-Wisher")'],
                ['show_total_expense', 'Show Total Expense summary card (sum only)'],
                ['show_available_balance', 'Show Available Balance summary card'],
                ['allow_receipt_lookup', 'Show E-Receipt lookup section'],
              ].map(([key, label]) => (
                <label key={key} className="zps-toggle-card">
                  <input
                    type="checkbox"
                    checked={Boolean(form[key])}
                    onChange={(e) => updateField(key, e.target.checked)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="zps-card">
            <h2 className="zps-card-title">Bank, UPI &amp; Contact Details</h2>
            <div className="zps-grid-2">
              <div>
                <label className="zps-label">Account Holder Name</label>
                <input
                  className="zps-input"
                  value={form.bank_account_name ?? ''}
                  onChange={(e) => updateField('bank_account_name', e.target.value)}
                />
              </div>
              <div>
                <label className="zps-label">Account Number</label>
                <input
                  className="zps-input"
                  value={form.bank_account_no ?? ''}
                  onChange={(e) => updateField('bank_account_no', e.target.value)}
                />
              </div>
              <div>
                <label className="zps-label">IFSC Code</label>
                <input
                  className="zps-input"
                  value={form.bank_ifsc ?? ''}
                  onChange={(e) => updateField('bank_ifsc', e.target.value)}
                />
              </div>
              <div>
                <label className="zps-label">UPI ID (Optional)</label>
                <input
                  className="zps-input"
                  value={form.upi_id ?? ''}
                  onChange={(e) => updateField('upi_id', e.target.value)}
                  placeholder="name@okaxis"
                />
              </div>
              <div>
                <label className="zps-label">Payment / WhatsApp Confirmation Phone</label>
                <input
                  className="zps-input"
                  value={form.bank_phone ?? ''}
                  onChange={(e) => updateField('bank_phone', e.target.value)}
                />
              </div>
              <div className="zps-grid-phone">
                <div>
                  <label className="zps-label">Coordinator Phone 1</label>
                  <input
                    className="zps-input"
                    value={form.contact_phone_1 ?? ''}
                    onChange={(e) => updateField('contact_phone_1', e.target.value)}
                  />
                </div>
                <div>
                  <label className="zps-label">Coordinator Phone 2</label>
                  <input
                    className="zps-input"
                    value={form.contact_phone_2 ?? ''}
                    onChange={(e) => updateField('contact_phone_2', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="zps-card">
            <h2 className="zps-card-title">Page Copy &amp; Vision</h2>
            <div className="zps-stack">
              <div className="zps-grid-2">
                <div>
                  <label className="zps-label">Title</label>
                  <input
                    className="zps-input"
                    value={form.title ?? ''}
                    onChange={(e) => updateField('title', e.target.value)}
                  />
                </div>
                <div>
                  <label className="zps-label">Subtitle</label>
                  <input
                    className="zps-input"
                    value={form.subtitle ?? ''}
                    onChange={(e) => updateField('subtitle', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="zps-label">Our Vision</label>
                <textarea
                  rows={3}
                  className="zps-textarea"
                  value={form.vision_text ?? ''}
                  onChange={(e) => updateField('vision_text', e.target.value)}
                />
              </div>
              <div>
                <label className="zps-label">Why Zahra Centre</label>
                <textarea
                  rows={3}
                  className="zps-textarea"
                  value={form.why_text ?? ''}
                  onChange={(e) => updateField('why_text', e.target.value)}
                />
              </div>
              <div>
                <label className="zps-label">With Gratitude Message</label>
                <textarea
                  rows={3}
                  className="zps-textarea"
                  value={form.gratitude_text ?? ''}
                  onChange={(e) => updateField('gratitude_text', e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="zps-card">
            <div className="zps-card-head">
              <h2 className="zps-card-title">What Zahra Centre Offers</h2>
              <button
                type="button"
                onClick={addOffer}
                className="zps-btn zps-btn-primary zps-btn-sm"
              >
                + Add Item
              </button>
            </div>
            <div className="zps-offers-list">
              {(form.offers || []).map((offer, idx) => (
                <div key={idx} className="zps-offer-row">
                  <input
                    className="zps-input"
                    placeholder="Title"
                    value={offer.title ?? ''}
                    onChange={(e) => updateOffer(idx, 'title', e.target.value)}
                  />
                  <input
                    className="zps-input"
                    placeholder="Short description"
                    value={offer.description ?? ''}
                    onChange={(e) => updateOffer(idx, 'description', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removeOffer(idx)}
                    className="zps-btn zps-btn-danger"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="zps-card">
            <h2 className="zps-card-title">Image Paths / Cloudinary URLs</h2>
            <div className="zps-stack">
              <div>
                <label className="zps-label">Hero Banner Image</label>
                <input
                  className="zps-input"
                  value={form.hero_image_url ?? ''}
                  onChange={(e) => updateField('hero_image_url', e.target.value)}
                />
              </div>
              <div>
                <label className="zps-label">Exterior Image</label>
                <input
                  className="zps-input"
                  value={form.exterior_image_url ?? ''}
                  onChange={(e) => updateField('exterior_image_url', e.target.value)}
                />
              </div>
              <div>
                <label className="zps-label">Library &amp; Ablution Image</label>
                <input
                  className="zps-input"
                  value={form.library_image_url ?? ''}
                  onChange={(e) => updateField('library_image_url', e.target.value)}
                />
              </div>
            </div>
          </section>

          <div className="zps-sticky-bar">
            <button
              type="button"
              onClick={() => setForm(DEFAULT_PUBLIC_SETTINGS)}
              className="zps-btn zps-btn-outline"
            >
              Reset Brochure Defaults
            </button>
            <button type="submit" disabled={saving} className="zps-btn zps-btn-primary">
              {saving ? 'Saving…' : 'Save Public Page Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
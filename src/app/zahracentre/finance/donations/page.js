'use client';
import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Phone,
  Calendar,
  GraduationCap,
} from 'lucide-react';
import { useZahraFinance } from '@/components/zahra-finance/ZahraFinanceShell';
import { formatINR, formatDate, formatSqFt } from '@/components/zahra-finance/format';

const QUICK_AMOUNTS = [
  { label: '1 Sq. Ft.', value: 1500 },
  { label: '3 Sq. Ft.', value: 4500 },
  { label: '5 Sq. Ft.', value: 7500 },
  { label: '10 Sq. Ft.', value: 15000 },
];

const PAYMENT_MODES = ['UPI', 'Bank Transfer', 'Cash', 'Other'];

const EMPTY_FORM = () => ({
  donor_name: '',
  amount: '',
  donation_date: new Date().toISOString().slice(0, 10),
  mobile_number: '',
  batch: '',
  payment_mode: 'UPI',
  notes: '',
});

export default function ZahraDonationsPage() {
  const { donations, loadingData, refreshDonations, isAdmin } = useZahraFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // All | Sent | Pending | NoMobile
  const [statusBanner, setStatusBanner] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isModalOpen) setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const showBanner = (type, message) => {
    setStatusBanner({ type, message });
    setTimeout(() => setStatusBanner(null), 4000);
  };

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
      if (statusFilter === 'Sent') return d.whatsapp_sent;
      if (statusFilter === 'Pending') return !d.whatsapp_sent;
      if (statusFilter === 'NoMobile') return !d.mobile_number;
      return true;
    });
  }, [donations, searchQuery, statusFilter]);

  const filteredTotal = useMemo(
    () => filteredDonations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
    [filteredDonations]
  );

  const openAddModal = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setForm(EMPTY_FORM());
    setIsModalOpen(true);
  };

  const openEditModal = (donation) => {
    if (!isAdmin) return;
    setEditingId(donation.id);
    setForm({
      donor_name: donation.donor_name || '',
      amount: String(donation.amount ?? ''),
      donation_date: donation.donation_date || new Date().toISOString().slice(0, 10),
      mobile_number: donation.mobile_number || '',
      batch: donation.batch || '',
      payment_mode: donation.payment_mode || 'UPI',
      notes: donation.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    const numericAmount = Number(form.amount);
    if (!form.donor_name.trim()) {
      showBanner('error', 'Please enter the donor name.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showBanner('error', 'Please enter a valid donation amount greater than 0.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        donor_name: form.donor_name.trim(),
        amount: numericAmount,
        donation_date: form.donation_date,
        mobile_number: form.mobile_number.trim() || null,
        batch: form.batch.trim() || null,
        payment_mode: form.payment_mode || 'UPI',
        notes: form.notes.trim() || null,
      };

      const res = await fetch('/api/zahra/donations', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save donation.');

      await refreshDonations();
      setIsModalOpen(false);
      showBanner(
        'success',
        editingId
          ? `Updated donation for ${payload.donor_name}.`
          : `Added ${formatINR(numericAmount)} from ${payload.donor_name} (${data.donation?.receipt_no || 'Receipt created'}).`
      );
    } catch (err) {
      showBanner('error', err.message || 'Failed to save donation.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (donation) => {
    if (!isAdmin) return;
    if (!confirm(`Delete donation from "${donation.donor_name}" (${formatINR(donation.amount)})? This cannot be undone.`)) {
      return;
    }

    setDeletingId(donation.id);
    try {
      const res = await fetch(`/api/zahra/donations?id=${encodeURIComponent(donation.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete donation.');
      await refreshDonations();
      showBanner('success', `Deleted donation entry for ${donation.donor_name}.`);
    } catch (err) {
      showBanner('error', err.message || 'Could not delete donation.');
    } finally {
      setDeletingId(null);
    }
  };

  const pageStyles = `
    .zd-table-wrap {
      overflow-x: auto;
      border-radius: var(--zf-radius);
      border: 1px solid var(--zf-border);
      background: var(--zf-surface);
      box-shadow: var(--zf-shadow);
    }
    .zd-table {
      width: 100%;
      border-collapse: collapse;
      min-width: 780px;
    }
    .zd-table th {
      text-align: left;
      font-size: 0.72rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--zf-muted);
      background: var(--zf-surface-alt);
      padding: 13px 14px;
      border-bottom: 1px solid var(--zf-border);
      white-space: nowrap;
    }
    .zd-table td {
      padding: 13px 14px;
      border-bottom: 1px solid var(--zf-border);
      font-size: 0.88rem;
      vertical-align: middle;
    }
    .zd-table tr:last-child td {
      border-bottom: none;
    }
    .zd-table tbody tr:hover {
      background: #FCF9F4;
    }
    .zd-mobile-cards {
      display: none;
      flex-direction: column;
      gap: 12px;
    }
    .zd-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(28, 18, 11, 0.55);
      backdrop-filter: blur(2px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 90;
    }
    .zd-modal-box {
      width: 100%;
      max-width: 540px;
      max-height: 92vh;
      overflow-y: auto;
      background: var(--zf-surface);
      border-radius: 18px;
      border: 1px solid var(--zf-border);
      padding: 24px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.25);
    }
    @media (max-width: 780px) {
      .zd-table-wrap { display: none; }
      .zd-mobile-cards { display: flex; }
      .zd-modal-box { padding: 18px; }
    }
  `;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <style dangerouslySetInnerHTML={{ __html: pageStyles }} />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.4rem, 4vw, 1.85rem)', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
            Donations
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--zf-muted)', margin: '4px 0 0' }}>
            {isAdmin
              ? 'Track alumni contributions. Mobile number and batch are optional for UPI / GPay entries.'
              : 'View alumni contributions. Adding, editing, or deleting entries requires an admin account.'}
          </p>
        </div>
        {isAdmin && (
          <button type="button" onClick={openAddModal} className="zf-btn zf-btn-olive">
            <Plus size={16} /> Add Donation
          </button>
        )}
      </div>

      {/* Banner */}
      {statusBanner && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '11px 14px',
            borderRadius: '10px',
            fontSize: '0.86rem',
            fontWeight: 600,
            background: statusBanner.type === 'success' ? 'var(--zf-success-bg)' : 'var(--zf-danger-bg)',
            color: statusBanner.type === 'success' ? 'var(--zf-success)' : 'var(--zf-danger)',
            border: `1px solid ${statusBanner.type === 'success' ? '#BBF7D0' : '#FECACA'}`,
          }}
        >
          {statusBanner.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          <span>{statusBanner.message}</span>
        </div>
      )}

      {/* Search + Filter Bar */}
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
              { id: 'All', label: `All (${donations.length})` },
              { id: 'Pending', label: `Pending (${donations.filter((d) => !d.whatsapp_sent).length})` },
              { id: 'Sent', label: `Sent (${donations.filter((d) => d.whatsapp_sent).length})` },
              { id: 'NoMobile', label: `No Mobile (${donations.filter((d) => !d.mobile_number).length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`zf-btn ${statusFilter === tab.id ? 'zf-btn-primary' : 'zf-btn-outline'}`}
                style={{ padding: '7px 11px', fontSize: '0.76rem' }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--zf-border)', fontSize: '0.82rem', color: 'var(--zf-muted)' }}>
          <span>
            Showing <strong style={{ color: 'var(--zf-primary)' }}>{filteredDonations.length}</strong>{' '}
            {filteredDonations.length === 1 ? 'record' : 'records'}
          </span>
          <span>
            Filtered Total: <strong style={{ color: 'var(--zf-olive)' }}>{formatINR(filteredTotal)}</strong>{' '}
            ({formatSqFt(filteredTotal)} Sq. Ft.)
          </span>
        </div>
      </div>

      {/* Content */}
      {loadingData && donations.length === 0 ? (
        <div className="zf-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--zf-muted)' }}>
          <Loader2 size={24} className="zf-spin" style={{ margin: '0 auto 8px', color: 'var(--zf-olive)' }} />
          <div>Loading donations...</div>
        </div>
      ) : filteredDonations.length === 0 ? (
        <div className="zf-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--zf-muted)' }}>
          <p style={{ fontWeight: 700, margin: isAdmin ? '0 0 12px' : 0 }}>No donations found.</p>
          {isAdmin && (
            <button type="button" onClick={openAddModal} className="zf-btn zf-btn-olive">
              <Plus size={15} /> Add First Donation
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="zd-table-wrap">
            <table className="zd-table">
              <thead>
                <tr>
                  <th style={{ width: '64px' }}>Sl No.</th>
                  <th>Name of Donor</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Mobile Number</th>
                  <th>Batch</th>
                  <th>Receipt</th>
                  {isAdmin && <th style={{ textAlign: 'right', width: '110px' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredDonations.map((d, idx) => (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 700, color: 'var(--zf-muted)' }}>{idx + 1}</td>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--zf-primary)' }}>{d.donor_name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--zf-muted)', marginTop: '2px' }}>
                        {d.receipt_no || '—'} {d.payment_mode ? `• ${d.payment_mode}` : ''}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 800, color: 'var(--zf-olive)' }}>{formatINR(d.amount)}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--zf-muted)' }}>{formatSqFt(d.amount)} Sq. Ft.</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(d.donation_date)}</td>
                    <td style={{ whiteSpace: 'nowrap', color: d.mobile_number ? 'var(--zf-text)' : 'var(--zf-muted)' }}>
                      {d.mobile_number || '—'}
                    </td>
                    <td style={{ color: d.batch ? 'var(--zf-text)' : 'var(--zf-muted)' }}>{d.batch || '—'}</td>
                    <td>
                      <span className={`zf-badge ${d.whatsapp_sent ? 'zf-badge-success' : 'zf-badge-pending'}`}>
                        {d.whatsapp_sent ? 'Sent' : 'Pending'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(d)}
                            className="zf-btn zf-btn-outline"
                            style={{ padding: '6px 9px' }}
                            title="Edit donation"
                            aria-label={`Edit ${d.donor_name}`}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(d)}
                            disabled={deletingId === d.id}
                            className="zf-btn zf-btn-danger"
                            style={{ padding: '6px 9px' }}
                            title="Delete donation"
                            aria-label={`Delete ${d.donor_name}`}
                          >
                            {deletingId === d.id ? <Loader2 size={14} className="zf-spin" /> : <Trash2 size={14} />}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <div className="zd-mobile-cards">
            {filteredDonations.map((d, idx) => (
              <div key={d.id} className="zf-card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--zf-muted)', letterSpacing: '0.03em' }}>
                      #{idx + 1} • {d.receipt_no || '—'}
                    </div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', marginTop: '2px', wordBreak: 'break-word' }}>
                      {d.donor_name}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--zf-olive)' }}>
                      {formatINR(d.amount)}
                    </div>
                    <span className={`zf-badge ${d.whatsapp_sent ? 'zf-badge-success' : 'zf-badge-pending'}`} style={{ marginTop: '3px' }}>
                      {d.whatsapp_sent ? 'Sent' : 'Pending'}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '0.8rem', color: 'var(--zf-muted)', paddingTop: '8px', borderTop: '1px solid var(--zf-border)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={13} /> {formatDate(d.donation_date)}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Phone size={13} /> {d.mobile_number || 'No mobile'}
                  </span>
                  {d.batch && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <GraduationCap size={13} /> {d.batch}
                    </span>
                  )}
                </div>

                {isAdmin && (
                  <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                    <button type="button" onClick={() => openEditModal(d)} className="zf-btn zf-btn-outline" style={{ flex: 1, padding: '8px' }}>
                      <Edit2 size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(d)}
                      disabled={deletingId === d.id}
                      className="zf-btn zf-btn-danger"
                      style={{ flex: 1, padding: '8px' }}
                    >
                      {deletingId === d.id ? <Loader2 size={14} className="zf-spin" /> : <Trash2 size={14} />}
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Donation Modal */}
      {isAdmin && isModalOpen && (
        <div className="zd-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="zd-modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
                {editingId ? 'Edit Donation' : 'Add New Donation'}
              </h2>
              <button
                type="button"
                className="zf-icon-btn"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                style={{ width: '34px', height: '34px' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label htmlFor="dn-name" className="zf-label">Name of Donor *</label>
                <input
                  id="dn-name"
                  type="text"
                  required
                  className="zf-input"
                  placeholder="e.g., Muhammed Rafi"
                  value={form.donor_name}
                  onChange={(e) => setForm({ ...form, donor_name: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="dn-amount" className="zf-label">Amount (INR) *</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {QUICK_AMOUNTS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setForm({ ...form, amount: String(preset.value) })}
                      className={`zf-btn ${Number(form.amount) === preset.value ? 'zf-btn-olive' : 'zf-btn-outline'}`}
                      style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                    >
                      {preset.label} • ₹{preset.value.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
                <input
                  id="dn-amount"
                  type="number"
                  min="1"
                  step="any"
                  required
                  className="zf-input"
                  placeholder="Enter custom amount in ₹"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div>
                  <label htmlFor="dn-date" className="zf-label">Date *</label>
                  <input
                    id="dn-date"
                    type="date"
                    required
                    className="zf-input"
                    value={form.donation_date}
                    onChange={(e) => setForm({ ...form, donation_date: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="dn-mode" className="zf-label">Payment Mode</label>
                  <select
                    id="dn-mode"
                    className="zf-select"
                    value={form.payment_mode}
                    onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div>
                  <label htmlFor="dn-mobile" className="zf-label">Mobile Number (Optional)</label>
                  <input
                    id="dn-mobile"
                    type="tel"
                    className="zf-input"
                    placeholder="e.g., 9876543210 or +971..."
                    value={form.mobile_number}
                    onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="dn-batch" className="zf-label">Batch (Optional)</label>
                  <input
                    id="dn-batch"
                    type="text"
                    className="zf-input"
                    placeholder="e.g., 2018 Mech"
                    value={form.batch}
                    onChange={(e) => setForm({ ...form, batch: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="dn-notes" className="zf-label">Notes / Reference (Optional)</label>
                <input
                  id="dn-notes"
                  type="text"
                  className="zf-input"
                  placeholder="UTR / GPay note"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="zf-btn zf-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={isSaving} className="zf-btn zf-btn-olive">
                  {isSaving ? (
                    <>
                      <Loader2 size={15} className="zf-spin" /> Saving...
                    </>
                  ) : editingId ? (
                    'Update Donation'
                  ) : (
                    'Save Donation'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
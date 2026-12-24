'use client';
import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Eye,
  ExternalLink,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  Paperclip,
} from 'lucide-react';
import { useZahraFinance } from '@/components/zahra-finance/ZahraFinanceShell';
import { EXPENSE_CATEGORIES, formatINR, formatDate } from '@/components/zahra-finance/format';

const EMPTY_FORM = () => ({
  expense_date: new Date().toISOString().slice(0, 10),
  title: '',
  category: EXPENSE_CATEGORIES[0],
  amount: '',
  notes: '',
  bill_url: '',
});

async function uploadBillToCloudinary(file) {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    throw new Error('Cloudinary env variables (NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME / UPLOAD_PRESET) are missing.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Cloudinary bill upload failed.');
  }
  return data.secure_url;
}

export default function ZahraExpensesPage() {
  const { expenses, loadingData, refreshExpenses, isAdmin } = useZahraFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusBanner, setStatusBanner] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [billFile, setBillFile] = useState(null);
  const [billPreview, setBillPreview] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [viewingBill, setViewingBill] = useState(null); // expense object

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (viewingBill) setViewingBill(null);
        else if (isModalOpen) setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, viewingBill]);

  useEffect(() => {
    return () => {
      if (billPreview && billPreview.startsWith('blob:')) {
        URL.revokeObjectURL(billPreview);
      }
    };
  }, [billPreview]);

  const showBanner = (type, message) => {
    setStatusBanner({ type, message });
    setTimeout(() => setStatusBanner(null), 4000);
  };

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((e) => {
      const matchesCat = categoryFilter === 'All' || e.category === categoryFilter;
      const matchesQuery =
        !q ||
        (e.title || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [expenses, searchQuery, categoryFilter]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [filteredExpenses]
  );

  const billsCount = useMemo(
    () => filteredExpenses.filter((e) => Boolean(e.bill_url)).length,
    [filteredExpenses]
  );

  const clearBillSelection = () => {
    if (billPreview && billPreview.startsWith('blob:')) {
      URL.revokeObjectURL(billPreview);
    }
    setBillFile(null);
    setBillPreview('');
    setForm((prev) => ({ ...prev, bill_url: '' }));
    const el = document.getElementById('zf-bill-input');
    if (el) el.value = '';
  };

  const openAddModal = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setForm(EMPTY_FORM());
    setBillFile(null);
    if (billPreview && billPreview.startsWith('blob:')) URL.revokeObjectURL(billPreview);
    setBillPreview('');
    setIsModalOpen(true);
  };

  const openEditModal = (expense) => {
    if (!isAdmin) return;
    setEditingId(expense.id);
    setForm({
      expense_date: expense.expense_date || new Date().toISOString().slice(0, 10),
      title: expense.title || '',
      category: expense.category || EXPENSE_CATEGORIES[0],
      amount: String(expense.amount ?? ''),
      notes: expense.notes || '',
      bill_url: expense.bill_url || '',
    });
    setBillFile(null);
    if (billPreview && billPreview.startsWith('blob:')) URL.revokeObjectURL(billPreview);
    setBillPreview(expense.bill_url || '');
    setIsModalOpen(true);
  };

  const handleBillChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showBanner('error', 'Please select an image file (JPG, PNG, WEBP) for the bill.');
      e.target.value = '';
      return;
    }
    if (billPreview && billPreview.startsWith('blob:')) {
      URL.revokeObjectURL(billPreview);
    }
    setBillFile(file);
    setBillPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    const numericAmount = Number(form.amount);
    if (!form.title.trim()) {
      showBanner('error', 'Please enter an expense title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showBanner('error', 'Please enter a valid expense amount greater than 0.');
      return;
    }

    setIsSaving(true);
    try {
      let finalBillUrl = form.bill_url || null;
      if (billFile) {
        finalBillUrl = await uploadBillToCloudinary(billFile);
      }

      const payload = {
        ...(editingId ? { id: editingId } : {}),
        expense_date: form.expense_date,
        title: form.title.trim(),
        category: form.category,
        amount: numericAmount,
        bill_url: finalBillUrl,
        notes: form.notes.trim() || null,
      };

      const res = await fetch('/api/zahra/expenses', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save expense.');

      await refreshExpenses();
      setIsModalOpen(false);
      showBanner('success', editingId ? `Updated "${payload.title}".` : `Logged expense "${payload.title}" (${formatINR(numericAmount)}).`);
    } catch (err) {
      showBanner('error', err.message || 'Failed to save expense.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (expense) => {
    if (!isAdmin) return;
    if (!confirm(`Delete expense "${expense.title}" (${formatINR(expense.amount)})?`)) return;
    setDeletingId(expense.id);
    try {
      const res = await fetch(`/api/zahra/expenses?id=${encodeURIComponent(expense.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete expense.');
      await refreshExpenses();
      showBanner('success', `Deleted expense "${expense.title}".`);
    } catch (err) {
      showBanner('error', err.message || 'Could not delete expense.');
    } finally {
      setDeletingId(null);
    }
  };

  const pageStyles = `
    .ze-table-wrap {
      overflow-x: auto;
      border-radius: var(--zf-radius);
      border: 1px solid var(--zf-border);
      background: var(--zf-surface);
      box-shadow: var(--zf-shadow);
    }
    .ze-table {
      width: 100%;
      border-collapse: collapse;
      min-width: 760px;
    }
    .ze-table th {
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
    .ze-table td {
      padding: 13px 14px;
      border-bottom: 1px solid var(--zf-border);
      font-size: 0.88rem;
      vertical-align: middle;
    }
    .ze-table tr:last-child td { border-bottom: none; }
    .ze-table tbody tr:hover { background: #FCF9F4; }
    .ze-mobile-cards {
      display: none;
      flex-direction: column;
      gap: 12px;
    }
    .ze-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(28, 18, 11, 0.6);
      backdrop-filter: blur(2px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 90;
    }
    .ze-modal-box {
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
    @media (max-width: 760px) {
      .ze-table-wrap { display: none; }
      .ze-mobile-cards { display: flex; }
      .ze-modal-box { padding: 18px; }
    }
  `;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <style dangerouslySetInnerHTML={{ __html: pageStyles }} />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.4rem, 4vw, 1.85rem)', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
            Expenses
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--zf-muted)', margin: '4px 0 0' }}>
            {isAdmin
              ? 'Log construction expenses and optionally attach bill photos (stored on Cloudinary).'
              : 'View construction expenses and attached bill images. Adding, editing, or deleting entries requires an admin account.'}
          </p>
        </div>
        {isAdmin && (
          <button type="button" onClick={openAddModal} className="zf-btn zf-btn-primary">
            <Plus size={16} /> Add Expense
          </button>
        )}
      </div>

      {/* Status Banner */}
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

      {/* Search + Category Filter */}
      <div className="zf-card" style={{ padding: '14px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--zf-muted)', pointerEvents: 'none' }}
            />
            <input
              type="text"
              className="zf-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search title, category, or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            className="zf-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="All">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--zf-border)', fontSize: '0.82rem', color: 'var(--zf-muted)' }}>
          <span>
            Showing <strong style={{ color: 'var(--zf-primary)' }}>{filteredExpenses.length}</strong> entries •{' '}
            <strong style={{ color: 'var(--zf-olive)' }}>{billsCount}</strong> bills attached
          </span>
          <span>
            Filtered Total: <strong style={{ color: 'var(--zf-danger)' }}>{formatINR(filteredTotal)}</strong>
          </span>
        </div>
      </div>

      {/* List / Table */}
      {loadingData && expenses.length === 0 ? (
        <div className="zf-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--zf-muted)' }}>
          <Loader2 size={24} className="zf-spin" style={{ margin: '0 auto 8px', color: 'var(--zf-olive)' }} />
          <div>Loading expenses...</div>
        </div>
      ) : filteredExpenses.length === 0 ? (
        <div className="zf-card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--zf-muted)' }}>
          <p style={{ fontWeight: 700, margin: isAdmin ? '0 0 12px' : 0 }}>No expenses logged yet.</p>
          {isAdmin && (
            <button type="button" onClick={openAddModal} className="zf-btn zf-btn-primary">
              <Plus size={15} /> Log First Expense
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="ze-table-wrap">
            <table className="ze-table">
              <thead>
                <tr>
                  <th style={{ width: '64px' }}>Sl No.</th>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Bill</th>
                  {isAdmin && <th style={{ textAlign: 'right', width: '110px' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.map((e, idx) => (
                  <tr key={e.id}>
                    <td style={{ fontWeight: 700, color: 'var(--zf-muted)' }}>{idx + 1}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(e.expense_date)}</td>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--zf-primary)' }}>{e.title}</div>
                      {e.notes && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--zf-muted)', marginTop: '2px' }}>{e.notes}</div>
                      )}
                    </td>
                    <td>
                      <span className="zf-badge zf-badge-neutral">{e.category}</span>
                    </td>
                    <td style={{ fontWeight: 800, color: 'var(--zf-danger)', whiteSpace: 'nowrap' }}>
                      {formatINR(e.amount)}
                    </td>
                    <td>
                      {e.bill_url ? (
                        <button
                          type="button"
                          onClick={() => setViewingBill(e)}
                          className="zf-btn zf-btn-outline"
                          style={{ padding: '6px 10px', fontSize: '0.76rem' }}
                        >
                          <Eye size={13} /> View Bill
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.8rem', color: 'var(--zf-muted)' }}>—</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(e)}
                            className="zf-btn zf-btn-outline"
                            style={{ padding: '6px 9px' }}
                            title="Edit expense"
                            aria-label={`Edit ${e.title}`}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(e)}
                            disabled={deletingId === e.id}
                            className="zf-btn zf-btn-danger"
                            style={{ padding: '6px 9px' }}
                            title="Delete expense"
                            aria-label={`Delete ${e.title}`}
                          >
                            {deletingId === e.id ? <Loader2 size={14} className="zf-spin" /> : <Trash2 size={14} />}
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
          <div className="ze-mobile-cards">
            {filteredExpenses.map((e, idx) => (
              <div key={e.id} className="zf-card" style={{ padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--zf-muted)' }}>
                      #{idx + 1} • {e.category}
                    </div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', marginTop: '2px', wordBreak: 'break-word' }}>
                      {e.title}
                    </div>
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--zf-danger)', flexShrink: 0 }}>
                    {formatINR(e.amount)}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '0.8rem', color: 'var(--zf-muted)', paddingTop: '8px', borderTop: '1px solid var(--zf-border)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={13} /> {formatDate(e.expense_date)}
                  </span>
                  {e.bill_url && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--zf-olive)', fontWeight: 700 }}>
                      <Paperclip size={13} /> Bill Attached
                    </span>
                  )}
                </div>
                {e.notes && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--zf-muted)', marginTop: '6px' }}>{e.notes}</div>
                )}

                {(e.bill_url || isAdmin) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                    {e.bill_url && (
                      <button
                        type="button"
                        onClick={() => setViewingBill(e)}
                        className="zf-btn zf-btn-olive"
                        style={{ flex: '1 1 100%', padding: '8px' }}
                      >
                        <Eye size={14} /> View Bill
                      </button>
                    )}
                    {isAdmin && (
                      <>
                        <button type="button" onClick={() => openEditModal(e)} className="zf-btn zf-btn-outline" style={{ flex: 1, padding: '8px' }}>
                          <Edit2 size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(e)}
                          disabled={deletingId === e.id}
                          className="zf-btn zf-btn-danger"
                          style={{ flex: 1, padding: '8px' }}
                        >
                          {deletingId === e.id ? <Loader2 size={14} className="zf-spin" /> : <Trash2 size={14} />}
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Expense Modal */}
      {isAdmin && isModalOpen && (
        <div className="ze-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="ze-modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
                {editingId ? 'Edit Expense' : 'Add Expense'}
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
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div>
                  <label htmlFor="ex-date" className="zf-label">Date *</label>
                  <input
                    id="ex-date"
                    type="date"
                    required
                    className="zf-input"
                    value={form.expense_date}
                    onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="ex-amount" className="zf-label">Expense Amount (INR) *</label>
                  <input
                    id="ex-amount"
                    type="number"
                    min="1"
                    step="any"
                    required
                    className="zf-input"
                    placeholder="e.g., 4500"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ex-title" className="zf-label">Title *</label>
                <input
                  id="ex-title"
                  type="text"
                  required
                  className="zf-input"
                  placeholder="e.g., Prayer hall carpet advance"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="ex-category" className="zf-label">Category *</label>
                <select
                  id="ex-category"
                  className="zf-select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Optional Bill Image Upload */}
              <div>
                <label htmlFor="zf-bill-input" className="zf-label">Attach Bill Image (Optional)</label>
                <input
                  id="zf-bill-input"
                  type="file"
                  accept="image/*"
                  onChange={handleBillChange}
                  className="zf-input"
                  style={{ padding: '8px' }}
                />
                {billPreview && (
                  <div style={{ marginTop: '10px', border: '1px solid var(--zf-border)', borderRadius: '10px', padding: '10px', background: 'var(--zf-surface-alt)', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <img
                      src={billPreview}
                      alt="Bill preview"
                      style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--zf-border)', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0, fontSize: '0.8rem', color: 'var(--zf-muted)' }}>
                      <div style={{ fontWeight: 700, color: 'var(--zf-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {billFile ? billFile.name : 'Current attached bill'}
                      </div>
                      <div style={{ fontSize: '0.72rem', marginTop: '2px' }}>
                        {billFile ? 'Will upload to Cloudinary on save' : 'Already stored on Cloudinary'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearBillSelection}
                      className="zf-btn zf-btn-danger"
                      style={{ padding: '6px 9px' }}
                      title="Remove bill"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="ex-notes" className="zf-label">Notes (Optional)</label>
                <input
                  id="ex-notes"
                  type="text"
                  className="zf-input"
                  placeholder="Shop name or extra detail"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="zf-btn zf-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={isSaving} className="zf-btn zf-btn-primary">
                  {isSaving ? (
                    <>
                      <Loader2 size={15} className="zf-spin" />
                      {billFile ? 'Uploading Bill...' : 'Saving...'}
                    </>
                  ) : editingId ? (
                    'Update Expense'
                  ) : (
                    <>
                      <Upload size={15} /> Save Expense
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Bill Modal */}
      {viewingBill && (
        <div className="ze-modal-backdrop" onClick={() => setViewingBill(null)}>
          <div className="ze-modal-box" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '14px' }}>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
                  {viewingBill.title}
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--zf-muted)', margin: '3px 0 0' }}>
                  {formatDate(viewingBill.expense_date)} • {viewingBill.category} •{' '}
                  <strong style={{ color: 'var(--zf-danger)' }}>{formatINR(viewingBill.amount)}</strong>
                </p>
              </div>
              <button
                type="button"
                className="zf-icon-btn"
                onClick={() => setViewingBill(null)}
                aria-label="Close bill viewer"
                style={{ width: '34px', height: '34px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ background: '#F3EDE4', border: '1px solid var(--zf-border)', borderRadius: '12px', padding: '10px', textAlign: 'center', maxHeight: '65vh', overflow: 'auto' }}>
              <img
                src={viewingBill.bill_url}
                alt={`Bill for ${viewingBill.title}`}
                style={{ maxWidth: '100%', maxHeight: '60vh', objectFit: 'contain', borderRadius: '6px', display: 'inline-block' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
              <a
                href={viewingBill.bill_url}
                target="_blank"
                rel="noopener noreferrer"
                className="zf-btn zf-btn-olive"
              >
                <ExternalLink size={14} /> Open Original
              </a>
              <button type="button" onClick={() => setViewingBill(null)} className="zf-btn zf-btn-outline">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
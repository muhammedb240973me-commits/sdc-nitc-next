export const GOAL_AMOUNT = 300000;
export const RATE_PER_SQFT = 1500;
export const TARGET_SQFT = 200;

export const EXPENSE_CATEGORIES = [
  'Civil & Construction',
  'Prayer Hall & Carpet',
  'Ablution & Plumbing',
  'Electrical & Lighting',
  'Library & Furniture',
  'Interior & Decor',
  'Miscellaneous',
];

export function formatINR(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(num) ? 0 : 2,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const parts = String(dateStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatSqFt(amount) {
  const sqFt = (Number(amount) || 0) / RATE_PER_SQFT;
  return Number.isInteger(sqFt) ? String(sqFt) : sqFt.toFixed(2).replace(/\.?0+$/, '');
}

export function buildSummaryMessage({
  totalReceived,
  totalSpent,
  balance,
  donorCount,
  sentCount,
  pendingCount,
}) {
  const remaining = Math.max(0, GOAL_AMOUNT - totalReceived);
  const progressPct = Math.min(100, (totalReceived / GOAL_AMOUNT) * 100).toFixed(1);
  const sqFt = formatSqFt(totalReceived);
  const updatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return [
    '*ZAHRA CENTRE — FINANCIAL SUMMARY*',
    '_SDC-NITC Campus Unit_',
    `Updated: ${updatedOn}`,
    '',
    `• *Total Received:* ${formatINR(totalReceived)} (${sqFt} / ${TARGET_SQFT} Sq. Ft.)`,
    `• *Total Expenses:* ${formatINR(totalSpent)}`,
    `• *Available Balance:* ${formatINR(balance)}`,
    '',
    `Target Progress: ${progressPct}% of ${formatINR(GOAL_AMOUNT)}`,
    remaining > 0 ? `Remaining to Target: ${formatINR(remaining)}` : 'Target Achieved! Alhamdulillah',
    `Contributors: ${donorCount} | Receipts Sent: ${sentCount} | Pending: ${pendingCount}`,
  ].join('\n');
}

function escapeCSV(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadLedgerCSV(donations, expenses) {
  const totalReceived = donations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  const totalSpent = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const balance = totalReceived - totalSpent;

  const lines = [
    ['ZAHRA CENTRE FINANCE LEDGER'],
    ['Generated On', new Date().toLocaleDateString('en-IN')],
    ['Total Received (INR)', totalReceived],
    ['Total Spent (INR)', totalSpent],
    ['Balance (INR)', balance],
    [],
    ['DONATIONS'],
    ['Sl No', 'Receipt No', 'Donor Name', 'Amount (INR)', 'Date', 'Mobile Number', 'Batch', 'Payment Mode', 'WhatsApp Status', 'Notes'],
    ...donations.map((d, idx) => [
      idx + 1,
      d.receipt_no || '',
      d.donor_name || '',
      Number(d.amount) || 0,
      d.donation_date || '',
      d.mobile_number || '',
      d.batch || '',
      d.payment_mode || '',
      d.whatsapp_sent ? 'Sent' : 'Pending',
      d.notes || '',
    ]),
    [],
    ['EXPENSES'],
    ['Sl No', 'Date', 'Title', 'Category', 'Amount (INR)', 'Bill URL', 'Notes'],
    ...expenses.map((e, idx) => [
      idx + 1,
      e.expense_date || '',
      e.title || '',
      e.category || '',
      Number(e.amount) || 0,
      e.bill_url || '',
      e.notes || '',
    ]),
  ];

  const csvContent = '\uFEFF' + lines.map((row) => row.map(escapeCSV).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `zahra-centre-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
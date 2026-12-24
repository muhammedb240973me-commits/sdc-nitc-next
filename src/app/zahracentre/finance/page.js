'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  Wallet,
  Receipt,
  FileCheck2,
  Share2,
  Copy,
  Check,
  Download,
  RefreshCw,
  Plus,
  Paperclip,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useZahraFinance } from '@/components/zahra-finance/ZahraFinanceShell';
import {
  GOAL_AMOUNT,
  RATE_PER_SQFT,
  TARGET_SQFT,
  formatINR,
  formatDate,
  formatSqFt,
  buildSummaryMessage,
  downloadLedgerCSV,
} from '@/components/zahra-finance/format';

const CATEGORY_COLORS = ['#556B45', '#B0894F', '#432818', '#0D9488', '#D97706', '#6B7280', '#9F1239'];

export default function ZahraFinanceDashboard() {
  const { donations, expenses, loadingData, refreshAll, isAdmin } = useZahraFinance();
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    const totalReceived = donations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    const totalSpent = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const balance = totalReceived - totalSpent;
    const progressPct = Math.min(100, (totalReceived / GOAL_AMOUNT) * 100);
    const remaining = Math.max(0, GOAL_AMOUNT - totalReceived);
    const sentCount = donations.filter((d) => d.whatsapp_sent).length;
    const pendingCount = donations.length - sentCount;

    // 1. Overview Bar Chart data
    const overviewChart = [
      { name: 'Received', amount: totalReceived, fill: '#556B45' },
      { name: 'Expenses', amount: totalSpent, fill: '#B91C1C' },
      { name: 'Balance', amount: Math.max(0, balance), fill: '#B0894F' },
    ];

    // 2. Expense Category Donut Chart data
    const categoryTotals = expenses.reduce((acc, e) => {
      const key = e.category || 'Miscellaneous';
      acc[key] = (acc[key] || 0) + (Number(e.amount) || 0);
      return acc;
    }, {});
    const categoryChart = Object.entries(categoryTotals)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // 3. Monthly Income vs Expense Trend data
    const monthlyMap = {};
    donations.forEach((d) => {
      const key = String(d.donation_date || '').slice(0, 7);
      if (!key) return;
      if (!monthlyMap[key]) monthlyMap[key] = { key, received: 0, spent: 0 };
      monthlyMap[key].received += Number(d.amount) || 0;
    });
    expenses.forEach((e) => {
      const key = String(e.expense_date || '').slice(0, 7);
      if (!key) return;
      if (!monthlyMap[key]) monthlyMap[key] = { key, received: 0, spent: 0 };
      monthlyMap[key].spent += Number(e.amount) || 0;
    });
    const monthlyChart = Object.values(monthlyMap)
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((item) => {
        const [yr, mo] = item.key.split('-').map(Number);
        const label = new Date(yr, mo - 1, 1).toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit',
        });
        return { month: label, Received: item.received, Expenses: item.spent };
      });

    return {
      totalReceived,
      totalSpent,
      balance,
      progressPct,
      remaining,
      sentCount,
      pendingCount,
      overviewChart,
      categoryChart,
      monthlyChart,
    };
  }, [donations, expenses]);

  const summaryText = buildSummaryMessage({
    totalReceived: stats.totalReceived,
    totalSpent: stats.totalSpent,
    balance: stats.balance,
    donorCount: donations.length,
    sentCount: stats.sentCount,
    pendingCount: stats.pendingCount,
  });

  const handleShareWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      alert('Unable to copy automatically. Use the WhatsApp Share button instead.');
    }
  };

  const recentDonations = donations.slice(0, 5);
  const recentExpenses = expenses.slice(0, 5);

  const inrTooltip = (val) => formatINR(val);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header & Global Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(1.45rem, 4vw, 1.9rem)', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
            Dashboard
          </h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--zf-muted)', margin: '4px 0 0' }}>
            Zahra Centre Construction • Target {formatINR(GOAL_AMOUNT)} ({TARGET_SQFT} Sq. Ft. @ {formatINR(RATE_PER_SQFT)}/sq.ft.)
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button type="button" onClick={handleShareWhatsApp} className="zf-btn zf-btn-whatsapp">
            <Share2 size={15} /> Share Summary
          </button>
          <button type="button" onClick={handleCopySummary} className="zf-btn zf-btn-outline">
            {copied ? <Check size={15} color="#15803D" /> : <Copy size={15} />}
            {copied ? 'Copied!' : 'Copy Summary'}
          </button>
          <button
            type="button"
            onClick={() => downloadLedgerCSV(donations, expenses)}
            className="zf-btn zf-btn-outline"
            disabled={donations.length === 0 && expenses.length === 0}
          >
            <Download size={15} /> Export CSV
          </button>
          <button
            type="button"
            onClick={refreshAll}
            className="zf-btn zf-btn-outline"
            disabled={loadingData}
            title="Refresh data"
          >
            <RefreshCw size={15} className={loadingData ? 'zf-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {isAdmin && (
          <>
            <Link href="/zahracentre/finance/donations" className="zf-btn zf-btn-olive">
              <Plus size={15} /> Add Donation
            </Link>
            <Link href="/zahracentre/finance/expenses" className="zf-btn zf-btn-primary">
              <Plus size={15} /> Add Expense
            </Link>
          </>
        )}
        <Link href="/zahracentre/finance/receipts" className="zf-btn zf-btn-outline">
          <FileCheck2 size={15} /> {isAdmin ? 'Issue E-Receipts' : 'View & Send E-Receipts'}
        </Link>
        <Link href="/zahracentre/finance/receipt-format" className="zf-btn zf-btn-outline">
          {isAdmin ? 'Receipt Format' : 'View Receipt Format'}
        </Link>
      </div>

      {loadingData && donations.length === 0 && expenses.length === 0 ? (
        <div className="zf-card" style={{ textAlign: 'center', padding: '56px 20px', color: 'var(--zf-muted)' }}>
          <Loader2 size={28} className="zf-spin" style={{ margin: '0 auto 10px', color: 'var(--zf-olive)' }} />
          <div style={{ fontWeight: 700 }}>Loading financial overview...</div>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div className="zf-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--zf-muted)', textTransform: 'uppercase' }}>
                  Total Received
                </span>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--zf-olive-soft)', color: 'var(--zf-olive)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <TrendingUp size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 900, color: 'var(--zf-olive)' }}>
                {formatINR(stats.totalReceived)}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--zf-muted)', marginTop: '6px' }}>
                {donations.length} {donations.length === 1 ? 'contribution' : 'contributions'} • {formatSqFt(stats.totalReceived)} / {TARGET_SQFT} Sq. Ft.
              </div>
            </div>

            <div className="zf-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--zf-muted)', textTransform: 'uppercase' }}>
                  Total Expenses
                </span>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--zf-danger-bg)', color: 'var(--zf-danger)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Receipt size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 900, color: 'var(--zf-danger)' }}>
                {formatINR(stats.totalSpent)}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--zf-muted)', marginTop: '6px' }}>
                {expenses.length} {expenses.length === 1 ? 'expense entry' : 'expense entries'}
              </div>
            </div>

            <div className="zf-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--zf-muted)', textTransform: 'uppercase' }}>
                  Available Balance
                </span>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: '#FAF0DE', color: 'var(--zf-gold)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Wallet size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 900, color: stats.balance >= 0 ? 'var(--zf-primary)' : 'var(--zf-danger)' }}>
                {formatINR(stats.balance)}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--zf-muted)', marginTop: '6px' }}>
                Received minus spent
              </div>
            </div>

            <div className="zf-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--zf-muted)', textTransform: 'uppercase' }}>
                  E-Receipt Status
                </span>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: '#DCFCE7', color: '#15803D', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileCheck2 size={18} />
                </div>
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 900, color: 'var(--zf-primary)' }}>
                {stats.sentCount} <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--zf-muted)' }}>/ {donations.length}</span>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--zf-muted)', marginTop: '6px' }}>
                <span style={{ color: '#15803D', fontWeight: 700 }}>{stats.sentCount} Sent</span>
                {' • '}
                <span style={{ color: '#B45309', fontWeight: 700 }}>{stats.pendingCount} Pending</span>
              </div>
            </div>
          </div>

          {/* Target Progress Card */}
          <div className="zf-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
              <div>
                <h2 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', margin: 0 }}>
                  Square Feet Challenge Progress
                </h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--zf-muted)', margin: '2px 0 0' }}>
                  {formatINR(stats.totalReceived)} raised of {formatINR(GOAL_AMOUNT)} goal
                </p>
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--zf-olive)' }}>
                {stats.progressPct.toFixed(1)}%
              </div>
            </div>

            <div style={{ width: '100%', height: '14px', background: '#EFE8DC', borderRadius: '999px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${stats.progressPct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #556B45 0%, #B0894F 100%)',
                  borderRadius: '999px',
                  transition: 'width 0.4s ease',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginTop: '10px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--zf-muted)' }}>
              <span>{formatSqFt(stats.totalReceived)} / {TARGET_SQFT} Sq. Ft. covered</span>
              <span>
                {stats.remaining > 0 ? `${formatINR(stats.remaining)} remaining` : 'Target reached!'}
              </span>
            </div>
          </div>

          {/* Charts Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
            {/* Chart 1: Overview Bar Chart */}
            <div className="zf-card">
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', margin: '0 0 14px' }}>
                Received vs Expense vs Balance
              </h3>
              <div style={{ width: '100%', height: '270px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.overviewChart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5DBCE" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#766659', fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#766659', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                    <Tooltip formatter={inrTooltip} contentStyle={{ borderRadius: '10px', border: '1px solid #E5DBCE', fontSize: '0.85rem' }} />
                    <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={68}>
                      {stats.overviewChart.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {stats.balance < 0 && (
                <div style={{ fontSize: '0.78rem', color: 'var(--zf-danger)', fontWeight: 700, marginTop: '6px' }}>
                  Note: Expenses currently exceed donations by {formatINR(Math.abs(stats.balance))}.
                </div>
              )}
            </div>

            {/* Chart 2: Expense Breakdown Donut */}
            <div className="zf-card">
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', margin: '0 0 14px' }}>
                Expenses by Category
              </h3>
              {stats.categoryChart.length > 0 ? (
                <div style={{ width: '100%', height: '270px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.categoryChart}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={2}
                      >
                        {stats.categoryChart.map((entry, idx) => (
                          <Cell key={entry.name} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={inrTooltip} contentStyle={{ borderRadius: '10px', border: '1px solid #E5DBCE', fontSize: '0.85rem' }} />
                      <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ height: '270px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--zf-muted)', fontSize: '0.88rem', border: '1px dashed var(--zf-border)', borderRadius: '10px' }}>
                  No expenses logged yet.
                </div>
              )}
            </div>
          </div>

          {/* Chart 3: Monthly Cash Flow Trend */}
          <div className="zf-card">
            <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', margin: '0 0 14px' }}>
              Monthly Donations vs Expenses
            </h3>
            {stats.monthlyChart.length > 0 ? (
              <div style={{ width: '100%', height: '270px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.monthlyChart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5DBCE" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: '#766659', fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#766659', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                    <Tooltip formatter={inrTooltip} contentStyle={{ borderRadius: '10px', border: '1px solid #E5DBCE', fontSize: '0.85rem' }} />
                    <Legend wrapperStyle={{ fontSize: '0.8rem' }} />
                    <Bar dataKey="Received" fill="#556B45" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    <Bar dataKey="Expenses" fill="#B91C1C" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div style={{ height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--zf-muted)', fontSize: '0.88rem', border: '1px dashed var(--zf-border)', borderRadius: '10px' }}>
                {isAdmin
                  ? 'Add donations or expenses to see the monthly trend.'
                  : 'No donations or expenses recorded yet.'}
              </div>
            )}
          </div>

          {/* Recent Activity Lists */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
            {/* Recent Donations */}
            <div className="zf-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', margin: 0 }}>
                  Recent Donations
                </h3>
                <Link href="/zahracentre/finance/donations" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--zf-olive)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              {recentDonations.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {recentDonations.map((d) => (
                    <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 0', borderBottom: '1px solid var(--zf-border)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--zf-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {d.donor_name}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--zf-muted)', marginTop: '2px' }}>
                          {formatDate(d.donation_date)}{d.batch ? ` • ${d.batch}` : ''}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--zf-olive)' }}>
                          {formatINR(d.amount)}
                        </div>
                        <span className={`zf-badge ${d.whatsapp_sent ? 'zf-badge-success' : 'zf-badge-pending'}`} style={{ marginTop: '2px' }}>
                          {d.whatsapp_sent ? 'Sent' : 'Pending'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: '24px 10px', textAlign: 'center', color: 'var(--zf-muted)', fontSize: '0.85rem' }}>
                  No donations recorded yet.
                </div>
              )}
            </div>

            {/* Recent Expenses */}
            <div className="zf-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--zf-primary)', margin: 0 }}>
                  Recent Expenses
                </h3>
                <Link href="/zahracentre/finance/expenses" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--zf-olive)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              {recentExpenses.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {recentExpenses.map((e) => (
                    <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 0', borderBottom: '1px solid var(--zf-border)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--zf-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {e.title}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--zf-muted)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span>{formatDate(e.expense_date)} • {e.category}</span>
                          {e.bill_url && (
                            <span style={{ color: 'var(--zf-olive)', display: 'inline-flex', alignItems: 'center', gap: '2px', fontWeight: 700 }}>
                              <Paperclip size={11} /> Bill
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--zf-danger)', flexShrink: 0 }}>
                        {formatINR(e.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: '24px 10px', textAlign: 'center', color: 'var(--zf-muted)', fontSize: '0.85rem' }}>
                  No expenses logged yet.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
'use client';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  HeartHandshake,
  Receipt,
  FileText,
  SlidersHorizontal,
  LogOut,
  Menu,
  X,
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  Building2,
  AlertCircle,
  Settings
} from 'lucide-react';

const ZahraFinanceContext = createContext(null);

export function useZahraFinance() {
  const ctx = useContext(ZahraFinanceContext);
  if (!ctx) {
    throw new Error('useZahraFinance must be used within ZahraFinanceShell');
  }
  return ctx;
}

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/zahracentre/finance', icon: LayoutDashboard },
  { label: 'Donations', href: '/zahracentre/finance/donations', icon: HeartHandshake },
  { label: 'Expenses', href: '/zahracentre/finance/expenses', icon: Receipt },
  { label: 'E-Receipt', href: '/zahracentre/finance/receipts', icon: FileText },
  { label: 'Receipt Format', href: '/zahracentre/finance/receipt-format', icon: SlidersHorizontal },
  { label: 'Public Page Settings', href: '/zahracentre/finance/public-settings', icon: Settings },
];

export default function ZahraFinanceShell({ children }) {
  const pathname = usePathname();

  const [authStatus, setAuthStatus] = useState('checking'); // 'checking' | 'authenticated' | 'unauthenticated'
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState(null); // 'admin' | 'viewer' | null
  const isAdmin = role === 'admin';

  // Login Form State
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Mobile Menu State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shared Finance Data
  const [donations, setDonations] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [receiptConfig, setReceiptConfig] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleUnauthorized = useCallback(() => {
    setAuthStatus('unauthenticated');
    setUserId('');
    setRole(null);
    setDonations([]);
    setExpenses([]);
    setReceiptConfig(null);
  }, []);

  const refreshDonations = useCallback(async () => {
    const res = await fetch('/api/zahra/donations', { cache: 'no-store' });
    if (res.status === 401) {
      handleUnauthorized();
      return null;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load donations');
    setDonations(data.donations || []);
    return data.donations || [];
  }, [handleUnauthorized]);

  const refreshExpenses = useCallback(async () => {
    const res = await fetch('/api/zahra/expenses', { cache: 'no-store' });
    if (res.status === 401) {
      handleUnauthorized();
      return null;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load expenses');
    setExpenses(data.expenses || []);
    return data.expenses || [];
  }, [handleUnauthorized]);

  const refreshConfig = useCallback(async () => {
    const res = await fetch('/api/zahra/settings', { cache: 'no-store' });
    if (res.status === 401) {
      handleUnauthorized();
      return null;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load receipt format');
    setReceiptConfig(data.config || null);
    return data.config || null;
  }, [handleUnauthorized]);

  const refreshAll = useCallback(async () => {
    setLoadingData(true);
    setDataError('');
    try {
      await Promise.all([refreshDonations(), refreshExpenses(), refreshConfig()]);
    } catch (err) {
      setDataError(err.message || 'Unable to sync finance records.');
    } finally {
      setLoadingData(false);
    }
  }, [refreshDonations, refreshExpenses, refreshConfig]);

  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch('/api/zahra/auth', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setUserId(data.userId || '');
          setRole(data.role || 'viewer');
          setAuthStatus('authenticated');
        } else {
          setAuthStatus('unauthenticated');
        }
      } catch {
        setAuthStatus('unauthenticated');
      }
    }
    checkSession();
  }, []);

  useEffect(() => {
    if (authStatus === 'authenticated') {
      refreshAll();
    }
  }, [authStatus, refreshAll]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);

    try {
      const res = await fetch('/api/zahra/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: loginUser.trim(), password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Invalid User ID or Password.');
        setIsLoggingIn(false);
        return;
      }

      setUserId(data.userId || loginUser.trim());
      setRole(data.role || 'viewer');
      setLoginPass('');
      setAuthStatus('authenticated');
    } catch {
      setLoginError('Unable to reach login service. Please try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/zahra/auth', { method: 'DELETE' });
    } finally {
      setLoginUser('');
      setLoginPass('');
      handleUnauthorized();
    }
  };

  const activeNav = NAV_ITEMS.find((item) => item.href === pathname) || NAV_ITEMS[0];

  const sharedStyles = `
    .zf-root, .zf-root * {
      box-sizing: border-box;
    }
    .zf-root {
      --zf-bg: #F6F1E9;
      --zf-surface: #FFFFFF;
      --zf-surface-alt: #FAF7F2;
      --zf-primary: #432818;
      --zf-primary-hover: #2E1A0F;
      --zf-olive: #556B45;
      --zf-olive-soft: #EEF2E9;
      --zf-gold: #B0894F;
      --zf-border: #E5DBCE;
      --zf-text: #2B1D14;
      --zf-muted: #766659;
      --zf-success: #15803D;
      --zf-success-bg: #DCFCE7;
      --zf-danger: #B91C1C;
      --zf-danger-bg: #FEE2E2;
      --zf-whatsapp: #16A34A;
      --zf-whatsapp-hover: #15803D;
      --zf-radius: 14px;
      --zf-radius-sm: 9px;
      --zf-shadow: 0 4px 18px rgba(67, 40, 24, 0.06);
      font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--zf-text);
      background: var(--zf-bg);
      min-height: 100vh;
    }

    /* Login Screen */
    .zf-login-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      background:
        radial-gradient(circle at 15% 15%, rgba(85, 107, 69, 0.14), transparent 42%),
        radial-gradient(circle at 85% 85%, rgba(176, 137, 79, 0.18), transparent 45%),
        var(--zf-bg);
    }
    .zf-login-card {
      width: 100%;
      max-width: 420px;
      background: var(--zf-surface);
      border: 1px solid var(--zf-border);
      border-radius: 20px;
      padding: 36px 28px;
      box-shadow: 0 20px 50px rgba(67, 40, 24, 0.12);
    }
    .zf-login-badge {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: var(--zf-olive-soft);
      color: var(--zf-olive);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 16px;
      border: 1px solid rgba(85, 107, 69, 0.2);
    }

    /* Layout Shell */
    .zf-layout {
      display: flex;
      min-height: 100vh;
    }
    .zf-sidebar {
      width: 256px;
      background: #2C1D14;
      color: #F8F3EC;
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      display: flex;
      flex-direction: column;
      z-index: 60;
      transition: transform 0.25s ease;
      border-right: 1px solid rgba(255, 255, 255, 0.06);
    }
    .zf-sidebar-head {
      padding: 22px 20px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.09);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .zf-brand {
      display: flex;
      align-items: center;
      gap: 11px;
    }
    .zf-brand-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: #556B45;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .zf-brand-title {
      font-size: 1rem;
      font-weight: 800;
      color: #FFFFFF;
      line-height: 1.15;
    }
    .zf-brand-sub {
      font-size: 0.7rem;
      color: #D4C4B2;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-top: 2px;
    }
    .zf-nav {
      padding: 16px 12px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
      overflow-y: auto;
    }
    .zf-nav-link {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 14px;
      border-radius: 10px;
      color: #D8C9B8;
      text-decoration: none;
      font-size: 0.9rem;
      font-weight: 600;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .zf-nav-link:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #FFFFFF;
    }
    .zf-nav-link.active {
      background: #556B45;
      color: #FFFFFF;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.22);
    }
    .zf-sidebar-foot {
      padding: 14px 14px 18px;
      border-top: 1px solid rgba(255, 255, 255, 0.09);
    }
    .zf-user-chip {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 9px 12px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.06);
      font-size: 0.8rem;
      color: #E8DDD0;
      margin-bottom: 10px;
      word-break: break-word;
    }
    .zf-logout-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: 10px;
      border: 1px solid rgba(248, 113, 113, 0.35);
      background: rgba(185, 28, 28, 0.16);
      color: #FCA5A5;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .zf-logout-btn:hover {
      background: rgba(185, 28, 28, 0.3);
    }

    .zf-main {
      flex: 1;
      margin-left: 256px;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .zf-topbar {
      display: none;
      position: sticky;
      top: 0;
      z-index: 40;
      height: 60px;
      background: var(--zf-surface);
      border-bottom: 1px solid var(--zf-border);
      padding: 0 14px;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .zf-topbar-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .zf-icon-btn {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      border: 1px solid var(--zf-border);
      background: var(--zf-surface-alt);
      color: var(--zf-primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .zf-sidebar-close {
      display: none;
      width: 34px;
      height: 34px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: transparent;
      color: #FFFFFF;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .zf-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(2px);
      z-index: 50;
    }
    .zf-content {
      padding: 28px 28px 48px;
      max-width: 1220px;
      width: 100%;
      margin: 0 auto;
    }

    /* Reusable UI primitives */
    .zf-card {
      background: var(--zf-surface);
      border: 1px solid var(--zf-border);
      border-radius: var(--zf-radius);
      padding: 20px;
      box-shadow: var(--zf-shadow);
      min-width: 0;
    }
    .zf-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 10px 16px;
      border-radius: var(--zf-radius-sm);
      font-size: 0.85rem;
      font-weight: 700;
      border: 1px solid transparent;
      cursor: pointer;
      text-decoration: none;
      transition: background 0.15s ease, transform 0.1s ease, border-color 0.15s ease;
      white-space: nowrap;
      font-family: inherit;
    }
    .zf-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .zf-btn-primary {
      background: var(--zf-primary);
      color: #FFFFFF;
    }
    .zf-btn-primary:hover:not(:disabled) {
      background: var(--zf-primary-hover);
    }
    .zf-btn-olive {
      background: var(--zf-olive);
      color: #FFFFFF;
    }
    .zf-btn-olive:hover:not(:disabled) {
      background: #445736;
    }
    .zf-btn-whatsapp {
      background: var(--zf-whatsapp);
      color: #FFFFFF;
    }
    .zf-btn-whatsapp:hover:not(:disabled) {
      background: var(--zf-whatsapp-hover);
    }
    .zf-btn-outline {
      background: var(--zf-surface);
      color: var(--zf-primary);
      border-color: var(--zf-border);
    }
    .zf-btn-outline:hover:not(:disabled) {
      background: var(--zf-surface-alt);
      border-color: #CBBBA6;
    }
    .zf-btn-danger {
      background: var(--zf-danger-bg);
      color: var(--zf-danger);
      border-color: #FECACA;
    }
    .zf-label {
      display: block;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--zf-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 6px;
    }
    .zf-input, .zf-select, .zf-textarea {
      width: 100%;
      padding: 11px 13px;
      border-radius: var(--zf-radius-sm);
      border: 1px solid var(--zf-border);
      background: var(--zf-surface-alt);
      color: var(--zf-text);
      font-size: 0.92rem;
      font-family: inherit;
      outline: none;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .zf-input:focus, .zf-select:focus, .zf-textarea:focus {
      border-color: var(--zf-olive);
      box-shadow: 0 0 0 3px rgba(85, 107, 69, 0.14);
      background: #FFFFFF;
    }
    .zf-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      white-space: nowrap;
    }
    .zf-badge-success { background: var(--zf-success-bg); color: var(--zf-success); }
    .zf-badge-pending { background: #FEF3C7; color: #B45309; }
    .zf-badge-neutral { background: var(--zf-olive-soft); color: var(--zf-olive); }
    .zf-badge-danger { background: var(--zf-danger-bg); color: var(--zf-danger); }
    .zf-spin {
      animation: zfSpin 0.8s linear infinite;
    }
    @keyframes zfSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    @media (max-width: 960px) {
      .zf-sidebar {
        transform: translateX(-100%);
      }
      .zf-sidebar.open {
        transform: translateX(0);
      }
      .zf-sidebar-close {
        display: inline-flex;
      }
      .zf-backdrop.open {
        display: block;
      }
      .zf-main {
        margin-left: 0;
      }
      .zf-topbar {
        display: flex;
      }
      .zf-content {
        padding: 18px 14px 40px;
      }
    }
  `;

  if (authStatus === 'checking') {
    return (
      <div className="zf-root">
        <style dangerouslySetInnerHTML={{ __html: sharedStyles }} />
        <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', color: 'var(--zf-primary)' }}>
          <Loader2 size={28} className="zf-spin" />
          <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>Checking Finance Session...</span>
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return (
      <div className="zf-root">
        <style dangerouslySetInnerHTML={{ __html: sharedStyles }} />
        <div className="zf-login-page">
          <div className="zf-login-card">
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div className="zf-login-badge">
                <Building2 size={28} />
              </div>
              <h1 style={{ fontSize: '1.55rem', fontWeight: 900, color: 'var(--zf-primary)', margin: 0 }}>
                Zahra Centre
              </h1>
              <p style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--zf-olive)', letterSpacing: '0.06em', textTransform: 'uppercase', margin: '4px 0 6px' }}>
                Finance &amp; E-Receipt Portal
              </p>
              <p style={{ fontSize: '0.84rem', color: 'var(--zf-muted)', margin: 0 }}>
                Authorized login for SDC-NITC Zahra Centre team
              </p>
            </div>

            {loginError && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--zf-danger-bg)', color: 'var(--zf-danger)', border: '1px solid #FECACA', borderRadius: '10px', padding: '10px 12px', fontSize: '0.84rem', fontWeight: 600, marginBottom: '18px' }}>
                <AlertCircle size={17} style={{ flexShrink: 0 }} />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label htmlFor="zf-user" className="zf-label">User ID</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--zf-muted)', pointerEvents: 'none' }} />
                  <input
                    id="zf-user"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Enter user ID"
                    className="zf-input"
                    style={{ paddingLeft: '38px' }}
                    value={loginUser}
                    onChange={(e) => setLoginUser(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="zf-pass" className="zf-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--zf-muted)', pointerEvents: 'none' }} />
                  <input
                    id="zf-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter password"
                    className="zf-input"
                    style={{ paddingLeft: '38px', paddingRight: '42px' }}
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'var(--zf-muted)', cursor: 'pointer', display: 'flex', padding: '4px' }}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoggingIn} className="zf-btn zf-btn-olive" style={{ height: '46px', fontSize: '0.92rem', marginTop: '4px' }}>
                {isLoggingIn ? (
                  <>
                    <Loader2 size={17} className="zf-spin" /> Signing In...
                  </>
                ) : (
                  'Sign In to Portal'
                )}
              </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.78rem', color: 'var(--zf-muted)' }}>
              SDC-NITC Campus Unit • National Institute of Technology Calicut
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ZahraFinanceContext.Provider
      value={{
        userId,
        role,
        isAdmin,
        donations,
        setDonations,
        expenses,
        setExpenses,
        receiptConfig,
        setReceiptConfig,
        loadingData,
        dataError,
        refreshDonations,
        refreshExpenses,
        refreshConfig,
        refreshAll,
        logout: handleLogout,
      }}
    >
      <div className="zf-root">
        <style dangerouslySetInnerHTML={{ __html: sharedStyles }} />

        <div className="zf-layout">
          {/* Mobile Backdrop */}
          <div
            className={`zf-backdrop ${mobileMenuOpen ? 'open' : ''}`}
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Sidebar */}
          <aside className={`zf-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
            <div className="zf-sidebar-head">
              <div className="zf-brand">
                <div className="zf-brand-icon">
                  <Building2 size={20} />
                </div>
                <div>
                  <div className="zf-brand-title">Zahra Centre</div>
                  <div className="zf-brand-sub">Finance Portal</div>
                </div>
              </div>
              <button
                type="button"
                className="zf-sidebar-close"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <nav className="zf-nav" aria-label="Finance navigation">
              {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
                const isActive = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`zf-nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="zf-sidebar-foot">
              <div className="zf-user-chip">
                <User size={15} style={{ flexShrink: 0, color: '#D4C4B2' }} />
                <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span>{userId || (isAdmin ? 'Financial Secretary' : 'Viewer')}</span>
                  <span
                    style={{
                      fontSize: '0.65rem',
                      padding: '2px 6px',
                      borderRadius: '999px',
                      background: isAdmin ? 'rgba(85, 107, 69, 0.55)' : 'rgba(255, 255, 255, 0.16)',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      letterSpacing: '0.02em',
                    }}
                  >
                    {isAdmin ? 'Admin' : 'Viewer'}
                  </span>
                </span>
              </div>
              <button type="button" className="zf-logout-btn" onClick={handleLogout}>
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          </aside>

          {/* Main Area */}
          <div className="zf-main">
            {/* Mobile Sticky Top Header */}
            <header className="zf-topbar">
              <div className="zf-topbar-left">
                <button
                  type="button"
                  className="zf-icon-btn"
                  aria-label="Open menu"
                  onClick={() => setMobileMenuOpen(true)}
                >
                  <Menu size={20} />
                </button>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--zf-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {activeNav.label}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--zf-muted)', fontWeight: 600 }}>
                    Zahra Centre Finance
                  </div>
                </div>
              </div>
              {isAdmin ? (
                <Link
                  href="/zahracentre/finance/donations"
                  className="zf-btn zf-btn-olive"
                  style={{ padding: '7px 11px', fontSize: '0.76rem' }}
                >
                  + Donate
                </Link>
              ) : (
                <span className="zf-badge zf-badge-neutral">Viewer</span>
              )}
            </header>

            <main className="zf-content">
              {dataError && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--zf-danger-bg)', color: 'var(--zf-danger)', border: '1px solid #FECACA', borderRadius: '10px', padding: '12px 14px', fontSize: '0.86rem', fontWeight: 600, marginBottom: '18px' }}>
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{dataError}</span>
                </div>
              )}
              {children}
            </main>
          </div>
        </div>
      </div>
    </ZahraFinanceContext.Provider>
  );
}
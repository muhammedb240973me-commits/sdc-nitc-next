'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Heart,
  Receipt,
  Wallet,
  TrendingUp,
  Target,
  Users,
  BookOpen,
  Droplets,
  Mic,
  MessageCircle,
  Calendar,
  Copy,
  Check,
  Search,
  RefreshCw,
  Phone,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
  MapPin,
  Mail,
} from 'lucide-react';
import { DEFAULT_PUBLIC_SETTINGS } from '@/lib/zahraPublicDefaults';
import ReceiptLookupModal from './ReceiptLookupModal';
import './zahracentre.css';

const OFFER_ICONS = [Building2, BookOpen, Droplets, Mic, MessageCircle, Calendar];
const QUICK_AMOUNTS = [500, 1000, 2500, 5000];
const INITIAL_VISIBLE_DONATIONS = 5;

function formatINR(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function cleanPhone(phone) {
  return String(phone || '').replace(/[^\d+]/g, '');
}

function cleanDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(String(value || ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="zc-copy-btn"
      aria-label={`Copy ${label}`}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export default function ZahraPublicClient() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('latest');
  const [showAllDonations, setShowAllDonations] = useState(false);
  const [selectedUpiAmt, setSelectedUpiAmt] = useState(1000);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [showMobileBar, setShowMobileBar] = useState(false);
  const [currentYear, setCurrentYear] = useState(2026);

  async function loadPublicData() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/zahra/public?t=${Date.now()}`, { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Could not load live data.');
      }
      setData(json);
    } catch (err) {
      setError(err.message || 'Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
    loadPublicData();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setShowMobileBar(window.scrollY > 280);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const nodes = document.querySelectorAll('.zc-reveal');
    if (typeof IntersectionObserver === 'undefined') {
      nodes.forEach((el) => el.classList.add('zc-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('zc-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loading, data]);

  const settings = useMemo(
    () => ({ ...DEFAULT_PUBLIC_SETTINGS, ...(data?.settings || {}) }),
    [data]
  );

  const summary = data?.summary || {
    totalCollected: 0,
    totalExpenses: 0,
    availableBalance: 0,
    targetAmount: 0,
    progressPercent: null,
    donationCount: 0,
    lastUpdated: null,
  };

  const filteredDonations = useMemo(() => {
    const list = Array.isArray(data?.donations) ? [...data.donations] : [];
    const q = search.trim().toLowerCase();
    const matched = q
      ? list.filter((d) => String(d.donor_name || '').toLowerCase().includes(q))
      : list;

    if (sortBy === 'highest') {
      matched.sort((a, b) => Number(b.amount) - Number(a.amount));
    } else if (sortBy === 'oldest') {
      matched.sort((a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime());
    } else {
      matched.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
    }
    return matched;
  }, [data, search, sortBy]);

  const visibleDonations = useMemo(() => {
    if (showAllDonations || search.trim()) return filteredDonations;
    return filteredDonations.slice(0, INITIAL_VISIBLE_DONATIONS);
  }, [filteredDonations, showAllDonations, search]);

  const modalContacts = useMemo(() => {
    const raw = [settings.contact_phone_1, settings.contact_phone_2].filter(Boolean);
    return {
      phones: raw.map((p) => cleanPhone(p)),
      displayPhones: raw,
      email: 'ssfnitcalicut@gmail.com',
    };
  }, [settings.contact_phone_1, settings.contact_phone_2]);

  const upiHref = settings.upi_id
    ? `upi://pay?pa=${encodeURIComponent(settings.upi_id)}&pn=${encodeURIComponent(
        settings.bank_account_name || 'Zahra Centre'
      )}&am=${encodeURIComponent(selectedUpiAmt)}&cu=INR&tn=${encodeURIComponent(
        'Zahra Centre Contribution'
      )}`
    : '';

  const bankWaHref = `https://wa.me/${cleanDigits(settings.bank_phone)}?text=${encodeURIComponent(
    'Assalamu Alaikum, I have made a contribution to Zahra Centre. Sharing the payment screenshot here.'
  )}`;

  const hasTarget = Number(summary.targetAmount || 0) > 0 && summary.progressPercent !== null;

  return (
    <div className="zc-page">
      {settings.announcement_banner ? (
        <div className="zc-announcement">{settings.announcement_banner}</div>
      ) : null}

      <nav className="zc-nav" aria-label="Zahra Centre navigation">
        <div className="zc-container zc-nav-inner">
          <a href="#top" className="zc-brand">
            <span className="zc-brand-mark" aria-hidden="true">
              <Building2 size={19} />
            </span>
            <span className="zc-brand-text">
              <span className="zc-brand-title">Zahra Centre</span>
              <span className="zc-brand-sub">SDC NIT Calicut</span>
            </span>
          </a>

          <div className="zc-nav-links">
            {settings.show_individual_donations && <a href="#donations">Contributions</a>}
            <a href="#vision">Vision</a>
            <a href="#offers">Facilities</a>
            <a href="#donate">Donate</a>
          </div>

          <div className="zc-nav-actions">
            {settings.allow_receipt_lookup && (
              <button
                type="button"
                className="zc-btn zc-btn-outline zc-btn-sm"
                onClick={() => setReceiptOpen(true)}
              >
                <Receipt size={15} />
                E-Receipt
              </button>
            )}
            <a href="#donate" className="zc-btn zc-btn-primary zc-btn-sm">
              <Heart size={15} />
              Donate
            </a>
          </div>
        </div>
      </nav>

      <header id="top" className="zc-hero">
        {settings.hero_image_url ? (
          <img
            src={settings.hero_image_url}
            alt=""
            className="zc-hero-photo"
            aria-hidden="true"
          />
        ) : null}
        <div className="zc-hero-photo-scrim" aria-hidden="true" />
        <div className="zc-hero-pattern" aria-hidden="true" />
        <div className="zc-hero-glow" aria-hidden="true" />

        <div className="zc-container zc-hero-inner">
          <div className="zc-badge zc-hero-in">
            <span className="zc-live-dot" aria-hidden="true" />
            {settings.status_label}
          </div>

          <h1 className="zc-hero-title zc-hero-in zc-d1">
            Building the <span>{settings.title}</span>
          </h1>
          <p className="zc-hero-sub zc-hero-in zc-d2">{settings.subtitle}</p>

          <div className="zc-hero-ctas zc-hero-in zc-d3">
            <a href="#donate" className="zc-btn zc-btn-gold">
              <Heart size={17} />
              Contribute Now
            </a>
            {settings.show_individual_donations && (
              <a href="#donations" className="zc-btn zc-btn-ghost-light">
                Live Contributions
                <ArrowRight size={16} />
              </a>
            )}
            {settings.allow_receipt_lookup && (
              <button
                type="button"
                className="zc-btn zc-btn-ghost-light"
                onClick={() => setReceiptOpen(true)}
              >
                <Receipt size={16} />
                Get E-Receipt
              </button>
            )}
            <button
              type="button"
              className="zc-btn zc-btn-ghost-light"
              onClick={loadPublicData}
              disabled={loading}
              aria-label="Refresh live figures"
            >
              <RefreshCw size={15} className={loading ? 'zc-spin' : ''} />
              Refresh
            </button>
          </div>

          <div className="zc-hero-meta zc-hero-in zc-d4">
            <span className="zc-hero-meta-item">
              <MapPin size={15} />
              NIT Calicut Campus
            </span>
            <span className="zc-hero-meta-item">
              <ShieldCheck size={15} />
              Live Verified Ledger
            </span>
          </div>
        </div>
      </header>

      <section className="zc-kpi-wrap" aria-label="Live fundraising summary">
        <div className="zc-container">
          <div className="zc-kpi-grid">
            <div className="zc-kpi-card zc-kpi-highlight">
              <div className="zc-kpi-top">
                <span className="zc-kpi-label">Total Collected</span>
                <span className="zc-kpi-icon" aria-hidden="true">
                  <TrendingUp size={16} />
                </span>
              </div>
              <div className="zc-kpi-value zc-tabular">
                {loading ? <div className="zc-skeleton" /> : formatINR(summary.totalCollected)}
              </div>
              <div className="zc-kpi-foot">
                {loading ? 'Syncing ledger…' : `${summary.donationCount} recorded contributions`}
              </div>
            </div>

            {settings.show_total_expense && (
              <div className="zc-kpi-card">
                <div className="zc-kpi-top">
                  <span className="zc-kpi-label">Total Expense</span>
                  <span className="zc-kpi-icon" aria-hidden="true">
                    <Wallet size={16} />
                  </span>
                </div>
                <div className="zc-kpi-value zc-tabular">
                  {loading ? <div className="zc-skeleton" /> : formatINR(summary.totalExpenses)}
                </div>
                <div className="zc-kpi-foot">Consolidated total spent</div>
              </div>
            )}

            {settings.show_available_balance && (
              <div className="zc-kpi-card">
                <div className="zc-kpi-top">
                  <span className="zc-kpi-label">Available Balance</span>
                  <span className="zc-kpi-icon" aria-hidden="true">
                    <ShieldCheck size={16} />
                  </span>
                </div>
                <div className="zc-kpi-value zc-tabular">
                  {loading ? <div className="zc-skeleton" /> : formatINR(summary.availableBalance)}
                </div>
                <div className="zc-kpi-foot">Collected minus total expense</div>
              </div>
            )}

            <div className="zc-kpi-card">
              <div className="zc-kpi-top">
                <span className="zc-kpi-label">
                  {Number(summary.targetAmount || 0) > 0 ? 'Project Target' : 'Contributors'}
                </span>
                <span className="zc-kpi-icon" aria-hidden="true">
                  {Number(summary.targetAmount || 0) > 0 ? <Target size={16} /> : <Users size={16} />}
                </span>
              </div>
              <div className="zc-kpi-value zc-tabular">
                {loading ? (
                  <div className="zc-skeleton" />
                ) : Number(summary.targetAmount || 0) > 0 ? (
                  formatINR(summary.targetAmount)
                ) : (
                  summary.donationCount
                )}
              </div>
              <div className="zc-kpi-foot">
                {summary.lastUpdated ? `Updated ${formatDate(summary.lastUpdated)}` : 'Live ledger'}
              </div>
            </div>
          </div>

          {hasTarget && (
            <div className="zc-card zc-progress-card">
              <div className="zc-progress-header">
                <div>
                  <span className="zc-eyebrow">Live Progress</span>
                  <h2 className="zc-h2" style={{ marginBottom: 0, fontSize: '1.25rem' }}>
                    Fundraising Goal Tracker
                  </h2>
                </div>
                <div className="zc-progress-pct zc-tabular">{summary.progressPercent}%</div>
              </div>
              <div className="zc-bar-track">
                <div
                  className="zc-bar-fill"
                  style={{ width: `${Math.min(100, Math.max(0, summary.progressPercent))}%` }}
                />
              </div>
              <div className="zc-progress-meta">
                <span>
                  Raised: <strong>{formatINR(summary.totalCollected)}</strong>
                </span>
                <span>
                  Remaining:{' '}
                  <strong>
                    {formatINR(
                      Math.max(0, Number(summary.targetAmount) - Number(summary.totalCollected))
                    )}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {settings.public_note ? <p className="zc-public-note">{settings.public_note}</p> : null}

          {error ? (
            <div className="zc-error-banner" role="alert">
              <span className="zc-error-banner-msg">
                <AlertCircle size={18} />
                Live finance details failed to load: {error}
              </span>
              <button
                type="button"
                className="zc-btn zc-btn-primary zc-btn-sm"
                onClick={loadPublicData}
              >
                Retry
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <main className="zc-container">
        {/* Simple Individual Contributions Table (Name & Amount, latest 10 by default) */}
        {settings.show_individual_donations && (
          <section id="donations" className="zc-section zc-reveal">
            <div className="zc-section-head-row">
              <div>
                <span className="zc-eyebrow">Transparency Ledger</span>
                <h2 className="zc-h2">Individual Contributions</h2>
                <p className="zc-lead">
                  Updated live from the Zahra Centre finance portal.
                </p>
              </div>

              <div className="zc-donations-toolbar">
                <div className="zc-search-wrap">
                  <Search size={15} className="zc-search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="zc-search-input"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search contributor…"
                    aria-label="Search contributor"
                  />
                </div>
                <select
                  className="zc-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort contributions"
                >
                  <option value="latest">Latest First</option>
                  <option value="highest">Highest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
            </div>

            <div className="zc-ledger-card">
              {loading ? (
                <div className="zc-empty-state">Loading live contributions…</div>
              ) : filteredDonations.length === 0 ? (
                <div className="zc-empty-state">No contributions matched your search.</div>
              ) : (
                <>
                  <div className="zc-table-wrap" style={{ display: 'block' }}>
                    <table className="zc-table">
                      <thead>
                        <tr>
                          <th>Contributor</th>
                          <th className="right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleDonations.map((d, idx) => (
                          <tr key={d.id ?? idx}>
                            <td>
                              <span className="zc-donor-name">{d.donor_name}</span>
                            </td>
                            <td className="right">
                              <span className="zc-amount-val zc-tabular">
                                {formatINR(d.amount)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {!search.trim() && filteredDonations.length > INITIAL_VISIBLE_DONATIONS && (
                    <div className="zc-show-more-wrap">
                      <span>
                        Showing {visibleDonations.length} of {filteredDonations.length} contributions
                      </span>
                      <button
                        type="button"
                        className="zc-btn zc-btn-outline zc-btn-sm"
                        onClick={() => setShowAllDonations((v) => !v)}
                      >
                        {showAllDonations
                          ? 'Show Latest 10'
                          : `View All (${filteredDonations.length})`}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        <section id="vision" className="zc-section zc-reveal">
          <div className="zc-vision-grid">
            <div className="zc-vision-copy">
              <div>
                <span className="zc-eyebrow">Purpose</span>
                <h2 className="zc-h2">Our Vision</h2>
                <p>{settings.vision_text}</p>
              </div>
              <div className="zc-why-card">
                <h3>Why Zahra Centre</h3>
                <p>{settings.why_text}</p>
              </div>
            </div>

            <div className="zc-gallery-grid">
              {settings.exterior_image_url ? (
                <img
                  src={settings.exterior_image_url}
                  alt="Zahra Centre exterior view"
                  loading="lazy"
                  className="zc-gallery-img"
                />
              ) : null}
              {settings.library_image_url ? (
                <img
                  src={settings.library_image_url}
                  alt="Zahra Centre Islamic library and ablution area"
                  loading="lazy"
                  className="zc-gallery-img"
                />
              ) : null}
            </div>
          </div>
        </section>

        <section id="offers" className="zc-section zc-reveal">
          <div className="zc-section-head">
            <span className="zc-eyebrow">Spaces &amp; Programs</span>
            <h2 className="zc-h2">What Zahra Centre Offers</h2>
          </div>

          <div className="zc-feature-grid">
            {(settings.offers || []).map((item, idx) => {
              const Icon = OFFER_ICONS[idx % OFFER_ICONS.length];
              return (
                <article key={idx} className="zc-feature-card">
                  <div className="zc-feature-icon" aria-hidden="true">
                    <Icon size={21} />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="donate" className="zc-section zc-reveal">
          <div className="zc-section-head">
            <span className="zc-eyebrow">With Gratitude</span>
            <h2 className="zc-h2">Support the Zahra Centre</h2>
          </div>

          <div className="zc-donate-grid">
            <div className="zc-qr-card">
              <span className="zc-eyebrow" style={{ color: '#f7e4b1' }}>
                Sadaqah Jariyah
              </span>
              <h3>Be Part of This Initiative</h3>
              <p>{settings.gratitude_text}</p>

              {settings.upi_id ? (
                <>
                  <div className="zc-upi-box">
                    <span className="zc-upi-id">{settings.upi_id}</span>
                    <CopyButton value={settings.upi_id} label="UPI ID" />
                  </div>

                  <div className="zc-chips" role="group" aria-label="Quick donation amounts">
                    {QUICK_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        className={`zc-chip ${selectedUpiAmt === amt ? 'active' : ''}`}
                        onClick={() => setSelectedUpiAmt(amt)}
                      >
                        ₹{amt.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}

              <div className="zc-donate-actions">
                {upiHref ? (
                  <a href={upiHref} className="zc-btn zc-btn-gold">
                    <Heart size={16} />
                    Pay {formatINR(selectedUpiAmt)} via UPI
                  </a>
                ) : null}
                <a
                  href={bankWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="zc-btn zc-btn-ghost-light"
                >
                  <MessageCircle size={16} />
                  Send Screenshot on WhatsApp
                </a>
              </div>
            </div>

            <div className="zc-card">
              <h3 style={{ margin: '0 0 8px', color: '#0b3b2e', fontSize: '1.15rem' }}>
                Bank Transfer Details
              </h3>
              <p style={{ margin: '0 0 12px', fontSize: '0.86rem', color: '#52635c' }}>
                Transfer directly to the account below and share your screenshot via WhatsApp for
                receipt entry.
              </p>

              {[
                ['Account Holder', settings.bank_account_name],
                ['Account Number', settings.bank_account_no],
                ['IFSC Code', settings.bank_ifsc],
                ['Phone / GPay', settings.bank_phone],
                ...(settings.upi_id ? [['UPI ID', settings.upi_id]] : []),
              ].map(([label, val]) => (
                <div key={label} className="zc-bank-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="zc-bank-key">{label}</div>
                    <div className="zc-bank-val">{val}</div>
                  </div>
                  <CopyButton value={val} label={label} />
                </div>
              ))}
            </div>
          </div>
        </section>

        {settings.allow_receipt_lookup && (
          <section className="zc-section zc-reveal">
            <div className="zc-receipt-banner">
              <div>
                <h3>Download Your Official E-Receipt</h3>
                <p>
                  Already contributed to Zahra Centre? Look up and download your E-Receipt as a
                  high-resolution image using your registered mobile number.
                </p>
              </div>
              <button
                type="button"
                className="zc-btn zc-btn-primary"
                onClick={() => setReceiptOpen(true)}
              >
                <Receipt size={17} />
                Find My Receipt
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="zc-footer">
        <div className="zc-container">
          <div className="zc-footer-grid">
            <div>
              <h4>{settings.title}</h4>
              <p style={{ margin: 0, fontSize: '0.88rem', maxWidth: 360 }}>
                {settings.subtitle}. Managed by Students&apos; Development Cell (SDC), NIT Calicut.
              </p>
            </div>

            <div>
              <h4>Quick Links</h4>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                {settings.show_individual_donations && (
                  <a href="#donations" className="zc-footer-link">
                    Individual Contributions
                  </a>
                )}
                <a href="#vision" className="zc-footer-link">
                  Our Vision
                </a>
                <a href="#donate" className="zc-footer-link">
                  Bank &amp; Payment Details
                </a>
              </div>
            </div>

            <div>
              <h4>Contact</h4>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                {settings.contact_phone_1 ? (
                  <a
                    href={`tel:${cleanPhone(settings.contact_phone_1)}`}
                    className="zc-footer-link"
                  >
                    <Phone size={15} />
                    {settings.contact_phone_1}
                  </a>
                ) : null}
                {settings.contact_phone_2 ? (
                  <a
                    href={`tel:${cleanPhone(settings.contact_phone_2)}`}
                    className="zc-footer-link"
                  >
                    <Phone size={15} />
                    {settings.contact_phone_2}
                  </a>
                ) : null}
                <a href="mailto:ssfnitcalicut@gmail.com" className="zc-footer-link">
                  <Mail size={15} />
                  ssfnitcalicut@gmail.com
                </a>
              </div>
            </div>
          </div>

          <div className="zc-footer-bottom">
            <span>© {currentYear} SDC NIT Calicut</span>
            <span>Zahra Centre Transparency Portal</span>
          </div>
        </div>
      </footer>

      <div className={`zc-mobile-bar ${showMobileBar ? 'visible' : ''}`}>
        {settings.allow_receipt_lookup && (
          <button
            type="button"
            className="zc-btn zc-btn-ghost-light"
            onClick={() => setReceiptOpen(true)}
          >
            <Receipt size={16} />
            E-Receipt
          </button>
        )}
        <a href="#donate" className="zc-btn zc-btn-gold">
          <Heart size={16} />
          Donate
        </a>
      </div>

      {settings.allow_receipt_lookup && (
        <ReceiptLookupModal
          open={receiptOpen}
          onClose={() => setReceiptOpen(false)}
          contacts={modalContacts}
        />
      )}
    </div>
  );
}
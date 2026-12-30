import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Lightweight per-instance rate limiter (20 lookups / 5 min per IP)
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX = 20;
const ipHits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    ipHits.set(ip, { windowStart: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (ipHits.size > 5000) ipHits.clear();
  return entry.count > RATE_LIMIT_MAX;
}

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing Supabase server environment variables');
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

function extractIndianDigits(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  return digits.slice(-10);
}

function parseMaybeJson(val) {
  if (!val) return null;
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

function extractReceiptConfig(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return null;

  const normalize = (obj) => {
    if (!obj || typeof obj !== 'object') return null;
    if (!('template_url' in obj) && !('fields' in obj)) return null;
    const fields = parseMaybeJson(obj.fields);
    // Allowlist only template_url and fields so no unrelated setting values leak publicly
    return {
      template_url: typeof obj.template_url === 'string' ? obj.template_url : '',
      fields: fields && typeof fields === 'object' ? fields : undefined,
    };
  };

  const preferred = rows.find((r) => {
    const id = String(r.key ?? r.setting_key ?? r.name ?? r.id ?? '').toLowerCase();
    return id === 'receipt_format' || id === 'receipt_config';
  });

  const searchOrder = preferred ? [preferred, ...rows.filter((r) => r !== preferred)] : rows;

  for (const row of searchOrder) {
    const candidates = [
      row.receipt_config,
      row.receipt_format,
      row.config,
      row.value,
      row.setting_value,
      row.data,
      row,
    ];
    for (const candidate of candidates) {
      const normalized = normalize(parseMaybeJson(candidate));
      if (normalized && normalized.template_url) return normalized;
    }
  }

  return null;
}

export async function POST(request) {
  try {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'unknown';

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Too many lookup attempts. Please wait a few minutes and try again.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const last10 = extractIndianDigits(body?.mobile);

    if (!last10 || !/^\d{10}$/.test(last10)) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit mobile number.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    const [donationsRes, settingsRes] = await Promise.all([
      supabase
        .from('zahra_donations')
        .select('id, receipt_no, donor_name, amount, payment_mode, mobile_number, donation_date, batch')
        .or(
          `mobile_number.ilike.%${last10}%,mobile_number.ilike.%${last10.slice(0, 5)}%${last10.slice(5)}%,mobile_number.ilike.%${last10.slice(0, 3)}%${last10.slice(3, 6)}%${last10.slice(6)}%`
        )
        .order('donation_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .limit(30),
      supabase.from('zahra_finance_settings').select('*'),
    ]);

    if (donationsRes.error) {
      throw donationsRes.error;
    }

    if (settingsRes.error) {
      console.error('Zahra settings lookup error:', settingsRes.error);
    }

    const matches = (donationsRes.data || []).filter(
      (row) => extractIndianDigits(row.mobile_number) === last10
    );

    if (matches.length === 0) {
      return NextResponse.json(
        {
          found: false,
          message:
            'No receipt was found for this mobile number. Please contact the admins, as your mobile number may not have been entered in the database yet.',
        },
        { status: 404 }
      );
    }

    const receiptConfig = extractReceiptConfig(settingsRes?.data || []);

    if (!receiptConfig) {
      console.warn(
        'Zahra receiptConfig not found. Settings columns:',
        (settingsRes?.data || []).map((r) => ({
          keys: Object.keys(r),
          id: r.key ?? r.setting_key ?? r.name ?? r.id ?? null,
        }))
      );
    }

    const receipts = matches.map((row) => ({
      id: row.id,
      receipt_no: row.receipt_no || '',
      donor_name: row.donor_name || 'Well-Wisher',
      amount: Number(row.amount || 0),
      payment_mode: row.payment_mode || 'UPI',
      donation_date: row.donation_date || null,
      batch: row.batch || '',
      donated_at: row.donation_date || null,
    }));

    return NextResponse.json(
      {
        found: true,
        receipts,
        receiptConfig,
        receiptFormat: receiptConfig,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('Zahra receipt lookup error:', err);
    return NextResponse.json(
      { error: 'Unable to check receipts right now. Please try again shortly.' },
      { status: 500 }
    );
  }
}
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

    // Match rows containing the last 10 digits (safe: strictly validated numeric pattern),
    // then verify exact normalized equality so partial prefixes/suffixes with spaces never mismatch.
    const [donationsRes, settingsRes] = await Promise.all([
      supabase
        .from('zahra_donations')
        .select('id, receipt_no, donor_name, amount, payment_mode, mobile_number, donated_at')
        .or(`mobile_number.ilike.%${last10}%,mobile_number.ilike.%${last10.slice(0, 5)}%${last10.slice(5)}%`)
        .order('donated_at', { ascending: false })
        .limit(30),
      supabase.from('zahra_finance_settings').select('*'),
    ]);

    if (donationsRes.error) {
      throw donationsRes.error;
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

    const settingsRows = settingsRes?.data || [];
    const formatRow = settingsRows.find(
      (r) =>
        r.key === 'receipt_format' ||
        r.setting_key === 'receipt_format' ||
        r.name === 'receipt_format'
    );

    const receipts = matches.map((row) => ({
      id: row.id,
      receipt_no: row.receipt_no || '',
      donor_name: row.donor_name || 'Well-Wisher',
      amount: Number(row.amount || 0),
      payment_mode: row.payment_mode || 'UPI',
      mobile_number: row.mobile_number || '',
      donated_at: row.donated_at || null,
    }));

    return NextResponse.json(
      {
        found: true,
        receipts,
        receiptFormat: formatRow?.config || null,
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
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { DEFAULT_PUBLIC_SETTINGS } from '@/lib/zahraPublicDefaults';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// IMPORTANT: Replace this body with the exact auth check from your
// existing src/app/api/zahra/settings/route.js or src/app/api/zahra/donations/route.js
async function isAuthorized(request) {
  void request;
  // Example: return Boolean(await verifyFinanceSession(request));
  return false;
}

const ALLOWED_FIELDS = Object.keys(DEFAULT_PUBLIC_SETTINGS);

export async function GET(request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_public_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { settings: { ...DEFAULT_PUBLIC_SETTINGS, ...(data || {}) } },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function PUT(request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const payload = { id: 1, updated_at: new Date().toISOString() };

    for (const key of ALLOWED_FIELDS) {
      if (key in body) {
        if (['target_amount', 'opening_collected', 'opening_expense'].includes(key)) {
          payload[key] = Math.max(0, Number(body[key]) || 0);
        } else if (
          [
            'show_individual_donations',
            'show_donor_names',
            'show_total_expense',
            'show_available_balance',
            'allow_receipt_lookup',
          ].includes(key)
        ) {
          payload[key] = Boolean(body[key]);
        } else if (key === 'offers') {
          payload[key] = Array.isArray(body.offers)
            ? body.offers
                .filter((o) => o && String(o.title || '').trim())
                .map((o) => ({
                  title: String(o.title).trim(),
                  description: String(o.description || '').trim(),
                }))
            : DEFAULT_PUBLIC_SETTINGS.offers;
        } else {
          payload[key] = String(body[key] ?? '').trim();
        }
      }
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_public_settings')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ settings: data });
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Failed to save settings' }, { status: 500 });
  }
}
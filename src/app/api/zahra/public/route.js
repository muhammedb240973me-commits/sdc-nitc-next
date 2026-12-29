import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { DEFAULT_PUBLIC_SETTINGS } from '@/lib/zahraPublicDefaults';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Missing Supabase environment variables (URL or SERVICE_ROLE_KEY).');
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isActiveRecord(row) {
  const status = String(row?.status ?? 'active').toLowerCase();
  return !['cancelled', 'deleted', 'rejected', 'void'].includes(status);
}

export async function GET(request) {
  // Reading request.url ensures per-request dynamic execution under cacheComponents
  const _reqTime = new URL(request.url).searchParams.get('t');
  void _reqTime;

  try {
    const supabase = getSupabaseAdmin();

    const [donationsRes, expensesRes, settingsRes] = await Promise.all([
      supabase.from('zahra_donations').select('*'),
      supabase.from('zahra_expenses').select('*'),
      supabase.from('zahra_public_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (donationsRes.error) {
      return NextResponse.json(
        { error: `Failed to fetch zahra_donations: ${donationsRes.error.message}` },
        { status: 500 }
      );
    }

    if (expensesRes.error) {
      return NextResponse.json(
        { error: `Failed to fetch zahra_expenses: ${expensesRes.error.message}` },
        { status: 500 }
      );
    }

    // Fall back to defaults cleanly if the settings table isn't created yet
    const dbSettings = settingsRes?.error ? null : settingsRes?.data;
    const settings = {
      ...DEFAULT_PUBLIC_SETTINGS,
      ...(dbSettings || {}),
      offers:
        Array.isArray(dbSettings?.offers) && dbSettings.offers.length > 0
          ? dbSettings.offers
          : DEFAULT_PUBLIC_SETTINGS.offers,
    };

    const rawDonations = (donationsRes.data || []).filter(isActiveRecord);
    const rawExpenses = (expensesRes.data || []).filter(isActiveRecord);

    const ledgerCollected = rawDonations.reduce(
      (sum, row) => sum + (Number(row.amount ?? row.donation_amount ?? 0) || 0),
      0
    );
    const ledgerExpenses = rawExpenses.reduce(
      (sum, row) => sum + (Number(row.amount ?? row.expense_amount ?? 0) || 0),
      0
    );

    const openingCollected = Number(settings.opening_collected || 0) || 0;
    const openingExpense = Number(settings.opening_expense || 0) || 0;
    const totalCollected = ledgerCollected + openingCollected;
    const totalExpenses = ledgerExpenses + openingExpense;
    const availableBalance = totalCollected - totalExpenses;
    const targetAmount = Number(settings.target_amount || 0) || 0;
    const progressPercent =
      targetAmount > 0 ? Math.min(100, Math.round((totalCollected / targetAmount) * 1000) / 10) : null;

    // Sort newest first using whichever date column your table uses
    const publicDonations = settings.show_individual_donations
      ? rawDonations
          .map((row) => {
            const isAnon = Boolean(
              row.is_anonymous || row.hide_name || row.anonymous || !settings.show_donor_names
            );
            const rawName =
              row.donor_name ?? row.name ?? row.donorName ?? row.contributor_name ?? '';
            const displayName = isAnon
              ? 'Well-Wisher'
              : String(rawName).trim() || 'Well-Wisher';

            return {
              id: row.id,
              donor_name: displayName,
              is_anonymous: isAnon,
              amount: Number(row.amount ?? row.donation_amount ?? 0) || 0,
              date: row.donation_date ?? row.date ?? row.paid_at ?? row.created_at ?? null,
              purpose: row.category ?? row.purpose ?? row.fund_type ?? '',
              payment_mode: row.payment_mode ?? row.mode ?? row.payment_method ?? '',
              receipt_no: row.receipt_no ?? row.receipt_number ?? row.receiptNo ?? '',
            };
          })
          .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
      : [];

    return NextResponse.json(
      {
        summary: {
          totalCollected,
          totalExpenses, // sum only — no expense rows are exposed
          availableBalance,
          targetAmount,
          progressPercent,
          donationCount: rawDonations.length,
          lastUpdated: new Date().toISOString(),
        },
        donations: publicDonations,
        settings,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unexpected server error' },
      { status: 500 }
    );
  }
}
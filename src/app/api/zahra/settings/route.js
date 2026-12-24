import { NextResponse } from 'next/server';
import { verifyZahraSession } from '@/lib/zahraAuth';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export const DEFAULT_RECEIPT_CONFIG = {
  template_url: '',
  fields: {
    donor_name: {
      label: 'Donor Name',
      enabled: true,
      x: 50,
      y: 44,
      fontSize: 42,
      color: '#3B2618',
      fontWeight: '700',
      fontFamily: 'Georgia, serif',
      align: 'center',
    },
    amount: {
      label: 'Amount',
      enabled: true,
      x: 50,
      y: 66,
      fontSize: 48,
      color: '#FFFFFF',
      fontWeight: '800',
      fontFamily: 'system-ui, sans-serif',
      align: 'center',
    },
    receipt_no: {
      label: 'Receipt No',
      enabled: true,
      x: 82,
      y: 21,
      fontSize: 22,
      color: '#3B2618',
      fontWeight: '600',
      fontFamily: 'system-ui, sans-serif',
      align: 'center',
    },
    donation_date: {
      label: 'Date',
      enabled: true,
      x: 82,
      y: 25,
      fontSize: 22,
      color: '#3B2618',
      fontWeight: '600',
      fontFamily: 'system-ui, sans-serif',
      align: 'center',
    },
    batch: {
      label: 'Batch',
      enabled: false,
      x: 50,
      y: 49,
      fontSize: 24,
      color: '#6B4C35',
      fontWeight: '500',
      fontFamily: 'system-ui, sans-serif',
      align: 'center',
    },
  },
};

export async function GET() {
  const session = await verifyZahraSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_finance_settings')
      .select('config')
      .eq('id', 'receipt_format')
      .maybeSingle();

    if (error) throw error;

    const saved = data?.config || {};
    const merged = {
      ...DEFAULT_RECEIPT_CONFIG,
      ...saved,
      fields: {
        ...DEFAULT_RECEIPT_CONFIG.fields,
        ...(saved.fields || {}),
      },
    };

    return NextResponse.json({ config: merged });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const session = await verifyZahraSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: View-only account.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const config = body.config;
    if (!config || typeof config !== 'object') {
      return NextResponse.json({ error: 'Invalid receipt config.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_finance_settings')
      .upsert(
        {
          id: 'receipt_format',
          config,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ config: data.config });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
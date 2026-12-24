import { NextResponse } from 'next/server';
import { verifyZahraSession } from '@/lib/zahraAuth';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export async function GET() {
  const session = await verifyZahraSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_donations')
      .select('*')
      .order('donation_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ donations: data || [] });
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
    const donorName = (body.donor_name || '').trim();
    const amount = Number(body.amount);

    if (!donorName) {
      return NextResponse.json({ error: 'Donor name is required.' }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Enter a valid amount greater than 0.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const payload = {
      donor_name: donorName,
      amount,
      donation_date: body.donation_date || new Date().toISOString().split('T')[0],
      mobile_number: body.mobile_number?.trim() || null,
      batch: body.batch?.trim() || null,
      payment_mode: body.payment_mode?.trim() || 'UPI',
      notes: body.notes?.trim() || null,
    };

    const { data, error } = await supabase
      .from('zahra_donations')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ donation: data }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = await verifyZahraSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    if (!body?.id) {
      return NextResponse.json({ error: 'Donation ID is required.' }, { status: 400 });
    }

    const updates = {};

    if (session.role !== 'admin') {
      // Viewers can only update whatsapp_sent (sent_at is set automatically)
      const submittedKeys = Object.keys(body).filter((k) => k !== 'id');
      const onlyStatusFlag =
        submittedKeys.length === 1 &&
        submittedKeys[0] === 'whatsapp_sent' &&
        typeof body.whatsapp_sent === 'boolean';

      if (!onlyStatusFlag) {
        return NextResponse.json(
          { error: 'Forbidden: This account can only update E-Receipt sent status.' },
          { status: 403 }
        );
      }

      updates.whatsapp_sent = body.whatsapp_sent;
      updates.sent_at = body.whatsapp_sent ? new Date().toISOString() : null;
    } else {
      if (body.donor_name !== undefined) updates.donor_name = body.donor_name.trim();
      if (body.amount !== undefined) {
        const amount = Number(body.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
          return NextResponse.json({ error: 'Amount must be greater than 0.' }, { status: 400 });
        }
        updates.amount = amount;
      }
      if (body.donation_date !== undefined) updates.donation_date = body.donation_date;
      if (body.mobile_number !== undefined) updates.mobile_number = body.mobile_number?.trim() || null;
      if (body.batch !== undefined) updates.batch = body.batch?.trim() || null;
      if (body.payment_mode !== undefined) updates.payment_mode = body.payment_mode?.trim() || 'UPI';
      if (body.notes !== undefined) updates.notes = body.notes?.trim() || null;
      if (typeof body.whatsapp_sent === 'boolean') {
        updates.whatsapp_sent = body.whatsapp_sent;
        updates.sent_at = body.whatsapp_sent ? new Date().toISOString() : null;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No fields to update.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_donations')
      .update(updates)
      .eq('id', body.id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ donation: data });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  const session = await verifyZahraSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: View-only account.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Donation ID is required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('zahra_donations').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
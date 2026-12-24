import { NextResponse } from 'next/server';
import { verifyZahraSession } from '@/lib/zahraAuth';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin';

export async function GET() {
  const session = await verifyZahraSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_expenses')
      .select('*')
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ expenses: data || [] });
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
    const title = (body.title || '').trim();
    const category = (body.category || '').trim();
    const amount = Number(body.amount);

    if (!title || !category) {
      return NextResponse.json({ error: 'Title and category are required.' }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Enter a valid amount greater than 0.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const payload = {
      expense_date: body.expense_date || new Date().toISOString().split('T')[0],
      title,
      category,
      amount,
      bill_url: body.bill_url?.trim() || null,
      notes: body.notes?.trim() || null,
    };

    const { data, error } = await supabase
      .from('zahra_expenses')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ expense: data }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = await verifyZahraSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: View-only account.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ error: 'Expense ID is required.' }, { status: 400 });
    }

    const updates = {};
    if (body.expense_date !== undefined) updates.expense_date = body.expense_date;
    if (body.title !== undefined) updates.title = body.title.trim();
    if (body.category !== undefined) updates.category = body.category.trim();
    if (body.amount !== undefined) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ error: 'Amount must be greater than 0.' }, { status: 400 });
      }
      updates.amount = amount;
    }
    if (body.bill_url !== undefined) updates.bill_url = body.bill_url?.trim() || null;
    if (body.notes !== undefined) updates.notes = body.notes?.trim() || null;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No fields to update.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('zahra_expenses')
      .update(updates)
      .eq('id', body.id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ expense: data });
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
      return NextResponse.json({ error: 'Expense ID is required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('zahra_expenses').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
import { NextResponse } from 'next/server';
import {
  ZAHRA_COOKIE_NAME,
  ZAHRA_SESSION_MAX_AGE,
  createZahraSessionToken,
  safeEqual,
  verifyZahraSession,
} from '@/lib/zahraAuth';

export async function GET() {
  const session = await verifyZahraSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, userId: session.userId });
}

export async function POST(request) {
  try {
    const { userId, password } = await request.json();

    const expectedUser = process.env.ZAHRA_USER_ID;
    const expectedPass = process.env.ZAHRA_PASSWORD;
    if (!expectedUser || !expectedPass || !process.env.ZAHRA_SESSION_SECRET) {
      return NextResponse.json(
        { error: 'Server login credentials are not configured.' },
        { status: 500 }
      );
    }

    const isValidUser = safeEqual((userId || '').trim(), expectedUser.trim());
    const isValidPass = safeEqual(password || '', expectedPass);

    if (!isValidUser || !isValidPass) {
      return NextResponse.json({ error: 'Invalid User ID or Password.' }, { status: 401 });
    }

    const token = createZahraSessionToken(expectedUser.trim());
    const response = NextResponse.json({ success: true, userId: expectedUser.trim() });

    response.cookies.set(ZAHRA_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: ZAHRA_SESSION_MAX_AGE,
    });

    return response;
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Login failed.' }, { status: 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(ZAHRA_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
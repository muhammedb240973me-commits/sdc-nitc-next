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
  return NextResponse.json({
    authenticated: true,
    userId: session.userId,
    role: session.role,
  });
}

export async function POST(request) {
  try {
    const { userId, password } = await request.json();
    const submittedUser = (userId || '').trim();
    const submittedPass = password || '';

    const adminUser = process.env.ZAHRA_USER_ID?.trim();
    const adminPass = process.env.ZAHRA_PASSWORD;
    const viewerUser = process.env.ZAHRA_VIEWER_ID?.trim();
    const viewerPass = process.env.ZAHRA_VIEWER_PASSWORD;

    if (!adminUser || !adminPass || !process.env.ZAHRA_SESSION_SECRET) {
      return NextResponse.json(
        { error: 'Server login credentials are not configured.' },
        { status: 500 }
      );
    }

    let matchedRole = null;
    let matchedUser = null;

    if (submittedUser && submittedPass) {
      if (safeEqual(submittedUser, adminUser) && safeEqual(submittedPass, adminPass)) {
        matchedRole = 'admin';
        matchedUser = adminUser;
      } else if (
        viewerUser &&
        viewerPass &&
        safeEqual(submittedUser, viewerUser) &&
        safeEqual(submittedPass, viewerPass)
      ) {
        matchedRole = 'viewer';
        matchedUser = viewerUser;
      }
    }

    if (!matchedRole) {
      return NextResponse.json({ error: 'Invalid User ID or Password.' }, { status: 401 });
    }

    const token = createZahraSessionToken(matchedUser, matchedRole);
    const response = NextResponse.json({
      success: true,
      userId: matchedUser,
      role: matchedRole,
    });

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
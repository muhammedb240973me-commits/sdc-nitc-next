import crypto from 'crypto';
import { cookies } from 'next/headers';

export const ZAHRA_COOKIE_NAME = 'zahra_finance_session';
export const ZAHRA_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function safeEqual(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getSecret() {
  const secret = process.env.ZAHRA_SESSION_SECRET;
  if (!secret) throw new Error('ZAHRA_SESSION_SECRET is not configured.');
  return secret;
}

export function createZahraSessionToken(userId, role) {
  const payload = {
    userId,
    role: role === 'admin' ? 'admin' : 'viewer',
    exp: Date.now() + ZAHRA_SESSION_MAX_AGE * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');

  return `${encoded}.${signature}`;
}

export function verifyZahraSessionToken(token) {
  try {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [encoded, signature] = parts;
    const expected = crypto
      .createHmac('sha256', getSecret())
      .update(encoded)
      .digest('base64url');

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (
      !payload?.userId ||
      !payload?.exp ||
      (payload.role !== 'admin' && payload.role !== 'viewer') ||
      Date.now() > payload.exp
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function verifyZahraSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ZAHRA_COOKIE_NAME)?.value;
  return verifyZahraSessionToken(token);
}
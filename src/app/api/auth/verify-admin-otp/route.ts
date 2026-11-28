import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long');
  }
  return new TextEncoder().encode(secret);
}

export async function POST(req: Request) {
  try {
    const jwtSecret = getJwtSecret();
    const body = await req.json().catch(() => null);
    const pendingToken = typeof body?.pendingToken === 'string' ? body.pendingToken : '';
    const code = typeof body?.code === 'string' ? body.code.trim() : '';

    if (!pendingToken || !code) {
      return NextResponse.json({ error: 'Missing token or code' }, { status: 400 });
    }

    let payload;
    try {
      const { payload: verified } = await jwtVerify(pendingToken, jwtSecret);
      payload = verified;
    } catch {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 400 });
    }

    if (payload.purpose !== 'admin_login') {
      return NextResponse.json({ error: 'Invalid token purpose' }, { status: 400 });
    }

    const userId = payload.userId as number;
    const role = payload.role as string;
    if (!userId || typeof userId !== 'number' || role !== 'admin') {
      return NextResponse.json({ error: 'Invalid token payload' }, { status: 400 });
    }

    const [user] = await sql`
      SELECT email FROM users WHERE userid = ${userId}
    `;
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const [otp] = await sql`
      SELECT * FROM otp_codes
      WHERE email = ${user.email} AND code = ${code} AND type = 'admin_login' AND used = false
      ORDER BY created_at DESC LIMIT 1
    `;

    if (!otp) {
      return NextResponse.json({ error: 'Invalid or expired OTP' }, { status: 400 });
    }

    if (new Date() > new Date(otp.expires_at)) {
      await sql`DELETE FROM otp_codes WHERE id = ${otp.id} OR expires_at < NOW()`;
      return NextResponse.json({ error: 'Invalid or expired OTP' }, { status: 400 });
    }

    await sql`UPDATE otp_codes SET used = true WHERE id = ${otp.id}`;
    await sql`DELETE FROM otp_codes WHERE expires_at < NOW()`;

    const sessionToken = await new SignJWT({ userId, role })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('7d')
      .sign(jwtSecret);

    (await cookies()).set('session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return NextResponse.json({ success: true, role });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
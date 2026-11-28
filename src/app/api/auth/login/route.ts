import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import sql from '@/lib/db';
import { sendOTPEmail } from '@/lib/email';

const jwtSecretValue = process.env.JWT_SECRET;
if (!jwtSecretValue) {
  throw new Error('Missing JWT_SECRET environment variable');
}
const JWT_SECRET = new TextEncoder().encode(jwtSecretValue);

const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const [user] = await sql`
      SELECT userid, email, role, password
      FROM users
      WHERE email = ${email}
    `;

    // Generic message avoids leaking whether an email exists
    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

   

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    if (user.role === 'admin') {
      const code = crypto.randomInt(100000, 1000000).toString();
      const expiresAt = new Date(Date.now() + OTP_TTL_MS);

      await sql`
        UPDATE otp_codes
        SET used = true
        WHERE email = ${email} AND type = 'admin_login' AND used = false
      `;

      await sql`
        INSERT INTO otp_codes (email, code, type, expires_at, used)
        VALUES (${email}, ${code}, 'admin_login', ${expiresAt}, false)
      `;

      await sendOTPEmail(email, code, 'admin_login');

      const pendingToken = await new SignJWT({
        userId: user.userid,
        role: user.role,
        purpose: 'admin_login',
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('10m')
        .sign(JWT_SECRET);

      return NextResponse.json({ requiresOtp: true, pendingToken });
    }

    const sessionToken = await new SignJWT({
      userId: user.userid,
      role: user.role,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('7d')
      .sign(JWT_SECRET);

    const cookieStore = await cookies();
    cookieStore.set('session', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });

    return NextResponse.json({ success: true, role: user.role, userId: user.userid });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
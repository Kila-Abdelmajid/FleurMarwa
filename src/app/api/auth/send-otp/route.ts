import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { sendOTPEmail } from '@/lib/email';

const ALLOWED_TYPES = ['signup', 'forgot', 'reset_password', 'admin_login'] as const;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const type = typeof body?.type === 'string' ? body.type.trim() : '';

    if (!email || !type) {
      return NextResponse.json({ error: 'Missing email or type' }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(type as (typeof ALLOWED_TYPES)[number])) {
      return NextResponse.json({ error: 'Invalid OTP type' }, { status: 400 });
    }

    if (type === 'forgot' || type === 'reset_password') {
      const [existingUser] = await sql`
        SELECT userid
        FROM users
        WHERE LOWER(email) = ${email}
        LIMIT 1
      `;

      if (!existingUser) {
        return NextResponse.json(
          { error: 'No account found with this email address' },
          { status: 404 }
        );
      }
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await sql`
      DELETE FROM otp_codes
      WHERE email = ${email}
        AND type = ${type}
        AND (used = true OR expires_at < NOW())
    `;

    await sql`
      INSERT INTO otp_codes (email, code, type, expires_at, used)
      VALUES (${email}, ${code}, ${type}, ${expiresAt}, false)
    `;

    await sendOTPEmail(email, code, type as any);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to send OTP' }, { status: 500 });
  }
}
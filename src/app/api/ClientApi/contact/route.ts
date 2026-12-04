import { NextResponse } from 'next/server';
import path from 'path';
import nodemailer from 'nodemailer';
import sql from '@/lib/db';
import { getSession } from '@/lib/auth';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// POST /api/contact – allows guests (no login required)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, phone, subject, message } = body;

    if (!name || !email || !subject || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const session = await getSession();
    const userId = session?.userId || null;

    const result = await sql`
      INSERT INTO messages (userid, sendername, senderemail, senderphone, sendersubject, sendermessage)
      VALUES (${userId}, ${name}, ${email}, ${phone || null}, ${subject}, ${message})
      RETURNING messageid
    `;
    const newId = result[0].messageid;

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const safeName = escapeHtml(String(name));
    const safeEmail = escapeHtml(String(email));
    const safePhone = phone ? escapeHtml(String(phone)) : '';
    const safeSubject = escapeHtml(String(subject));
    const safeMessage = escapeHtml(String(message)).replace(/\n/g, '<br>');

    const logoPath = path.join(process.cwd(), 'public', 'photos', 'image.png');
    const year = new Date().getFullYear();

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New message from Fleur Marwa</title>
</head>
<body style="margin:0;padding:0;background-color:#f8f5f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8f5f0;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #f1e5cf;box-shadow:0 12px 30px rgba(15,23,42,0.06);">
          <!-- Header -->
          <tr>
            <td align="center" style="background-color:#fffbeb;padding:32px 24px;border-bottom:1px solid #fde68a;">
              <img
                src="cid:fleur-marwa-logo"
                alt="Fleur Marwa"
                width="72"
                height="72"
                style="display:block;width:72px;height:72px;border-radius:50%;object-fit:cover;border:3px solid #ffffff;box-shadow:0 6px 16px rgba(217,119,6,0.18);margin:0 auto 14px;"
              />
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-style:italic;font-weight:700;color:#b45309;line-height:1.2;">
                Fleur Marwa
              </div>
              <div style="margin-top:6px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#92400e;font-weight:600;">
                Floral Artistry · Artisanal Boutique
              </div>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px 28px;">
              <div style="display:inline-block;background-color:#fef3c7;color:#92400e;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:14px;">
                New Contact Inquiry
              </div>

              <h1 style="margin:0 0 8px;font-size:20px;font-weight:700;color:#0f172a;line-height:1.35;">
                Message from ${safeName}
              </h1>
              <p style="margin:0 0 24px;font-size:13px;color:#64748b;line-height:1.5;">
                Sent by ${userId ? `logged-in user (ID: ${escapeHtml(String(userId))})` : 'a guest visitor'}. You can reply directly to this email.
              </p>

              <!-- Details Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#fffdf9;border:1px solid #fde68a;border-left:4px solid #d97706;border-radius:16px;padding:18px 20px;">
                <tr>
                  <td style="padding-bottom:12px;border-bottom:1px solid #fef3c7;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#b45309;margin-bottom:3px;">
                      Sender
                    </div>
                    <div style="font-size:14px;font-weight:600;color:#1e293b;">
                      ${safeName}
                    </div>
                    <div style="font-size:13px;color:#475569;margin-top:2px;">
                      <a href="mailto:${safeEmail}" style="color:#b45309;text-decoration:none;">${safeEmail}</a>
                    </div>
                  </td>
                </tr>
                ${
                  safePhone
                    ? `<tr>
                  <td style="padding:12px 0;border-bottom:1px solid #fef3c7;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#b45309;margin-bottom:3px;">
                      Phone
                    </div>
                    <div style="font-size:14px;color:#1e293b;">
                      ${safePhone}
                    </div>
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding:12px 0;border-bottom:1px solid #fef3c7;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#b45309;margin-bottom:3px;">
                      Subject
                    </div>
                    <div style="font-size:14px;font-weight:600;color:#1e293b;">
                      ${safeSubject}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="padding-top:12px;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#b45309;margin-bottom:8px;">
                      Message
                    </div>
                    <div style="background-color:#ffffff;border:1px solid #f1f5f9;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.65;color:#334155;">
                      ${safeMessage}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background-color:#f8fafc;padding:22px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.6;">
              <div style="font-weight:600;color:#334155;">Fleur Marwa</div>
              <div>à côté de Salon AL AMIRATE, Av Mohamed Bahnini, Essaouira 44000, Morocco</div>
              <div style="margin-top:4px;">
                <a href="mailto:fleurmarwa038@gmail.com" style="color:#b45309;text-decoration:none;">fleurmarwa038@gmail.com</a>
                · +212 6 62 05 02 71
              </div>
              <div style="margin-top:10px;font-size:11px;color:#94a3b8;">
                &copy; ${year} Fleur Marwa. All rights reserved.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await transporter.sendMail({
      from: `"Fleur Marwa Contact" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      replyTo: email,
      subject: `[Fleur Marwa] ${subject} – from ${name}`,
      html: htmlContent,
      attachments: [
        {
          filename: 'image.png',
          path: logoPath,
          cid: 'fleur-marwa-logo',
        },
      ],
    });

    return NextResponse.json({ success: true, messageId: newId }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
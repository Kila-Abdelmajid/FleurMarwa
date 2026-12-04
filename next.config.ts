import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV === 'development'

const ContentSecurityPolicy = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' https://client.crisp.chat https://settings.crisp.chat${isDev ? " 'unsafe-eval'" : ''};
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://client.crisp.chat;
  font-src 'self' https://fonts.gstatic.com https://client.crisp.chat;
  img-src 'self' data: blob: https:;
  connect-src 'self' https://*.supabase.co https://client.crisp.chat https://*.crisp.chat wss://client.relay.crisp.chat wss://*.relay.crisp.chat https://*.google.com https://*.googleapis.com https://*.gstatic.com;
  frame-src 'self' https://game.crisp.chat https://client.crisp.chat https://www.google.com https://maps.google.com https://*.google.com;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
`.replace(/\n/g, ' ').trim()

const securityHeaders = [
  { key: 'Content-Security-Policy',          value: ContentSecurityPolicy },
  { key: 'X-Frame-Options',                  value: 'DENY' },
  { key: 'X-Content-Type-Options',           value: 'nosniff' },
  { key: 'Referrer-Policy',                  value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy',               value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security',        value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-DNS-Prefetch-Control',           value: 'on' },
]

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.56.1', 'localhost', '4kbc18sg-3000.uks1.devtunnels.ms'],

  /* ── Security ── */
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }]
  },

  /* ── Performance ── */
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'irdbtpyymjfmhlggabgc.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    qualities: [70, 75, 90],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    minimumCacheTTL: 60 * 60 * 24 * 7, // 7 days
  },

  compress: true,
  poweredByHeader: false,

  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
}

export default nextConfig
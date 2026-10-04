import type { NextConfig } from "next";

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Anciennes adresses (?view=...) → routes dédiées.
  async redirects() {
    return [
      { source: '/', has: [{ type: 'query' as const, key: 'view', value: 'week' }], destination: '/semaine', permanent: true },
      { source: '/', has: [{ type: 'query' as const, key: 'view', value: 'ranking' }], destination: '/classement', permanent: true },
      { source: '/', has: [{ type: 'query' as const, key: 'view', value: 'me' }], destination: '/moi', permanent: true },
      { source: '/', has: [{ type: 'query' as const, key: 'view', value: 'today' }], destination: '/', permanent: true },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;

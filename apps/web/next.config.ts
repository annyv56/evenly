import type { NextConfig } from 'next';

const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
// Rewrites are fixed at build time: fail a hosted build loudly instead of pointing at localhost.
if (process.env.VERCEL && !process.env.API_INTERNAL_URL) {
  throw new Error('Set API_INTERNAL_URL (the API address, e.g. https://evenly-api.onrender.com) in the Vercel project settings, then redeploy.');
}

const config: NextConfig = {
  // Same-origin API: the browser only ever talks to the web origin, so the httpOnly
  // session cookie is first-party and no CORS credentials are needed in production.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_INTERNAL_URL}/api/:path*` }];
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        // Always fetch the latest service worker so fixes reach phones quickly.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' }, // invitation tokens live in URLs: never leak them via Referer
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default config;

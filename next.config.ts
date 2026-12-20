import type { NextConfig } from 'next';

// Extra hostnames allowed to submit admin forms when the app runs behind a proxy.
// Set ALLOWED_ORIGINS as a comma-separated list, for example:
// ALLOWED_ORIGINS=restaurant.smartprozen.com
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  poweredByHeader: false,
  experimental: allowedOrigins.length > 0 ? { serverActions: { allowedOrigins } } : undefined,
};

export default nextConfig;

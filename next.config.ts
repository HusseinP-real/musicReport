import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['yoin-symbols'],
  async redirects() {
    // The report moved from `/` to `/app` when the landing page took over `/`.
    return [
      { source: '/rankings', destination: '/app/rankings', permanent: true },
      { source: '/import', destination: '/app/import', permanent: true },
      { source: '/import/guide', destination: '/app/import/guide', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Self-hosted font files: rename the file (e.g. add a version suffix) when updating it.
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;

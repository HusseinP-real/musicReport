import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['yoin-symbols'],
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

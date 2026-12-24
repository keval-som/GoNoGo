import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@gonogo/shared', '@gonogo/server', '@gonogo/database'],
  poweredByHeader: false,
};

export default nextConfig;

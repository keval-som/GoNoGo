import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@gonogo/shared', '@gonogo/server'],
  poweredByHeader: false,
};

export default nextConfig;

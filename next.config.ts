import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: true,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  images: {
    formats: ['image/webp'],
    localPatterns: [{ pathname: '**', search: '' }],
  },
}

export default nextConfig

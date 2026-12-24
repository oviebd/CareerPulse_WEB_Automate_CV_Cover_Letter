/** @type {import('next').NextConfig} */
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const allowedImageHosts = (process.env.NEXT_IMAGE_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

/**
 * Pages that only send people on. These must be redirects here, not just `redirect()` in the
 * page: under a `loading.tsx` that redirect runs in the browser, and opening or refreshing the
 * link crashes with "Rendered more hooks than during the previous render" (React error 310).
 * They run before the middleware, which then checks sign-in on the destination.
 */
const PAGE_REDIRECTS = {
  '/cv/job-specific/:id/edit': '/cv/edit/:id?tailored=true',
  '/cv/job-specific': '/dashboard',
  '/cv': '/documents?tab=resumes',
  '/cv/builder': '/cv/edit',
  '/cv/optimise': '/applications/new',
  '/cv/create-for-job': '/applications/new',
  '/cover-letters': '/documents?tab=cover-letters',
  '/settings': '/settings/account',
  '/applications': '/dashboard',
  '/tracker': '/dashboard',
  '/ai-tools': '/dashboard',
  '/interview/:profileId/lobby': '/interview/:profileId?tab=mock',
  '/interview/:profileId/prepare': '/interview/:profileId?tab=topics',
  '/interview/:profileId/quizzes': '/interview/:profileId?tab=quiz',
};

const nextConfig = {
  /** Fixes standalone trace when another lockfile exists above this project (e.g. home dir). */
  outputFileTracingRoot: path.join(__dirname),
  /** When set (e.g. Build/build_30Mar_10.37PM), production build output goes there. Default: .next */
  distDir: process.env.BUILD_DIST_DIR?.trim() || '.next',
  /** Minimal server bundle for cPanel/VPS: extract zip, copy static+public (script does this), run `node server.js` */
  output: 'standalone',
  experimental: {
    optimizePackageImports: [
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
    ],
  },
    serverExternalPackages: ['puppeteer', '@napi-rs/canvas', 'pdfjs-dist', 'pdf-parse', 'postgres', 'drizzle-orm', '@paddle/paddle-node-sdk'],
  /** pdfjs worker + native canvas must ship with standalone/Docker output for CV upload. */
  outputFileTracingIncludes: {
    '/api/extract': [
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
      './node_modules/pdfjs-dist/legacy/build/pdf.mjs',
      './node_modules/pdfjs-dist/cmaps/**',
      './node_modules/pdfjs-dist/standard_fonts/**',
      './node_modules/@napi-rs/canvas/**',
      './node_modules/@napi-rs/canvas-linux-x64-gnu/**',
      './node_modules/pdf-parse/**',
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
      ? { exclude: ['error', 'warn'] }
      : false,
  },
  images: {
    remotePatterns: allowedImageHosts.map((hostname) => ({
      protocol: 'https',
      hostname,
    })),
  },
  poweredByHeader: false,
  async redirects() {
    return Object.entries(PAGE_REDIRECTS).map(([source, destination]) => ({
      source,
      destination,
      permanent: false,
    }));
  },
  async headers() {
    return [
      {
        source: '/api/auth/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      },
      {
        source: '/template-fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
      {
        source: '/api/me',
        headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
  reactStrictMode: true,
  /** Hide the bottom-left dev "N" indicator in development (logout lives in the profile avatar menu). */
  devIndicators: false,
};

export default nextConfig;

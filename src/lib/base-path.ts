/**
 * Deployment base path (e.g. "/dealforge-crm"). Empty when served from the domain root.
 * Set NEXT_PUBLIC_BASE_PATH at build time; Next.js inlines it into client bundles.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');

/** Prefix an app-relative path with the deployment base path (idempotent). */
export function withBasePath(path: string): string {
  if (!path.startsWith('/') || !BASE_PATH) return path;
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}

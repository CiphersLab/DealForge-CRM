import { NextRequest } from 'next/server';
import { handlers } from '@/auth';
import { BASE_PATH } from '@/lib/base-path';

/**
 * Next.js strips `basePath` from the request URL before invoking route handlers.
 * Auth.js needs the public path (including basePath) to match its configured
 * `basePath` and resolve the requested auth action, so restore it here.
 */
async function restoreBasePath(req: NextRequest): Promise<NextRequest> {
  const url = req.nextUrl.clone();
  if (BASE_PATH && url.pathname !== BASE_PATH && !url.pathname.startsWith(`${BASE_PATH}/`)) {
    url.pathname = `${BASE_PATH}${url.pathname}`;
  }
  const method = req.method.toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? undefined : await req.arrayBuffer();
  return new NextRequest(url, { method, headers: req.headers, body });
}

export async function GET(req: NextRequest) {
  return handlers.GET(await restoreBasePath(req));
}

export async function POST(req: NextRequest) {
  return handlers.POST(await restoreBasePath(req));
}

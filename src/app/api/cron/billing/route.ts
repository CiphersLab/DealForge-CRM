import { NextResponse } from 'next/server';
import { runBillingSweep } from '@/server/billing';
import { ApiError, requireApiUser } from '@/server/authz';
import { hasPermission } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

async function authorize(req: Request): Promise<void> {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization') || '';
  const headerToken = req.headers.get('x-cron-secret') || '';
  const cronAuthorized =
    Boolean(secret) && (authHeader === `Bearer ${secret}` || headerToken === secret);

  if (cronAuthorized) return;

  // Admins / finance users can also trigger the sweep manually from the app.
  const user = await requireApiUser();
  if (!hasPermission(user.role, 'billing:manage')) {
    throw new ApiError(403, 'Billing sweep requires CRON_SECRET or billing management permission.');
  }
}

async function run(req: Request) {
  try {
    await authorize(req);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const summary = await runBillingSweep();
    return NextResponse.json({ ok: true, summary, ranAt: new Date().toISOString() });
  } catch (error) {
    console.error('[cron/billing] sweep failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Billing sweep failed.' },
      { status: 500 }
    );
  }
}

// node-cron runs in-process; these handlers exist for external schedulers and
// for the manual "Run billing sweep" action in the admin UI.
export async function GET(req: Request) {
  return run(req);
}

export async function POST(req: Request) {
  return run(req);
}

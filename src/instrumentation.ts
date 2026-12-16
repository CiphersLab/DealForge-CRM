/**
 * Next.js instrumentation hook. Starts the in-process node-cron scheduler for
 * billing, invoice reminders and follow-up overdue notifications.
 *
 * Requires a long-running Node.js server (next start / next dev / Docker / VPS).
 * Serverless platforms that freeze the process between requests should call
 * GET|POST /api/cron/billing from an external scheduler instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  if (process.env.DISABLE_BILLING_CRON === 'true') return;

  const globalState = globalThis as unknown as { __dealForgeBillingCronStarted?: boolean };
  if (globalState.__dealForgeBillingCronStarted) return;
  globalState.__dealForgeBillingCronStarted = true;

  try {
    const cron = await import('node-cron');
    const { runBillingSweep } = await import('@/server/billing');
    const schedule = process.env.BILLING_CRON_SCHEDULE || '0 8 * * *';
    const timezone = process.env.BILLING_CRON_TIMEZONE || 'UTC';

    if (!cron.validate(schedule)) {
      console.error(`[billing-cron] Invalid BILLING_CRON_SCHEDULE "${schedule}". Scheduler not started.`);
      globalState.__dealForgeBillingCronStarted = false;
      return;
    }

    cron.schedule(
      schedule,
      async () => {
        try {
          const summary = await runBillingSweep();
          console.log('[billing-cron] Sweep completed:', JSON.stringify(summary));
        } catch (error) {
          console.error('[billing-cron] Sweep failed:', error);
        }
      },
      { timezone, name: 'dealforge-billing-sweep' }
    );

    console.log(
      `[billing-cron] node-cron scheduled "${schedule}" (${timezone}). Manual trigger: POST /api/cron/billing`
    );
  } catch (error) {
    globalState.__dealForgeBillingCronStarted = false;
    console.error('[billing-cron] Failed to start scheduler:', error);
  }
}

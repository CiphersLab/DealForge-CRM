import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { prisma } from '../src/lib/prisma';

/**
 * Creates (or updates) only the initial ADMIN user. Unlike `db:seed`, this
 * never touches any other collection and is safe to run against an empty DB.
 */
async function main() {
  const email = (process.env.ADMIN_EMAIL || 'info@cipherslab.com').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'DealForge CRM Admin';
  if (!password) throw new Error('ADMIN_PASSWORD is required');

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { name, passwordHash, role: 'ADMIN', status: 'ACTIVE' },
    });
    console.log(`[seed-admin] Updated admin ${email}`);
  } else {
    await prisma.user.create({
      data: {
        id: randomUUID(),
        name,
        email,
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
        timezone: 'UTC',
      },
    });
    console.log(`[seed-admin] Created admin ${email}`);
  }

  const [users, leads, invoices] = await Promise.all([
    prisma.user.count(),
    prisma.lead.count(),
    prisma.invoice.count(),
  ]);
  console.log(`[seed-admin] Totals: users=${users}, leads=${leads}, invoices=${invoices}`);
}

main()
  .catch((error) => {
    console.error('[seed-admin] Failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

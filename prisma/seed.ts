import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { seedDatabase } from '../src/server/seed';

async function main() {
  const result = await seedDatabase();
  console.log(
    `[seed] Database reset. Seeded ${result.users} users, ${result.leads} leads and ${result.proposals} proposals.`
  );
  console.log('[seed] Demo accounts use password: password123');
}

main()
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

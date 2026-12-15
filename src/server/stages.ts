import type { Prisma, PrismaClient } from '@prisma/client';
import type { SystemStageKey } from '@/types/crm';
import { STAGE_KEY_LABELS, SYSTEM_STAGE_KEYS, isSystemStageKey } from '@/lib/stage-keys';

export { STAGE_KEY_LABELS, SYSTEM_STAGE_KEYS, isSystemStageKey };

type Db = Prisma.TransactionClient | PrismaClient;

/** Resolve the stage that automation (client reply, follow-up, proposal, etc.) should move a lead into. */
export async function getStageByKey(db: Db, key: SystemStageKey) {
  return db.leadStatus.findFirst({ where: { systemKey: key, active: true } });
}

/** The default stage for newly created leads: isDefault first, otherwise the first active stage by order. */
export async function getDefaultStage(db: Db) {
  const explicit = await db.leadStatus.findFirst({ where: { isDefault: true, active: true } });
  if (explicit) return explicit;
  return db.leadStatus.findFirst({ where: { active: true }, orderBy: { stageOrder: 'asc' } });
}

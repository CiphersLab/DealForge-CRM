import type { SystemStageKey } from '@/types/crm';

export const SYSTEM_STAGE_KEYS: SystemStageKey[] = [
  'NEW',
  'CONTACTED',
  'FOLLOW_UP_SCHEDULED',
  'WON',
  'LOST',
  'UNASSIGNED',
  'ASSIGNED',
];

export const STAGE_KEY_LABELS: Record<SystemStageKey, string> = {
  NEW: 'New lead intake',
  CONTACTED: 'Client replied / contacted',
  FOLLOW_UP_SCHEDULED: 'Follow-up scheduled',
  WON: 'Deal won (proposal accepted)',
  LOST: 'Deal lost (proposal rejected)',
  UNASSIGNED: 'Unassigned lead',
  ASSIGNED: 'Reassigned lead',
};

export function isSystemStageKey(value: unknown): value is SystemStageKey {
  return typeof value === 'string' && (SYSTEM_STAGE_KEYS as string[]).includes(value);
}

import { ApiError } from '@/server/authz';
import {
  deleteChannelSource,
  deleteLeadStatus,
  saveCountry,
  saveChannelSource,
  saveLeadStatus,
  saveService,
} from '@/server/admin';
import type { User as CrmUser } from '@/types/crm';

const savers = {
  services: saveService,
  'channel-sources': saveChannelSource,
  'lead-statuses': saveLeadStatus,
  countries: saveCountry,
} as const;

const deleters: Record<string, (user: CrmUser, id: string) => Promise<void>> = {
  'lead-statuses': deleteLeadStatus,
  'channel-sources': deleteChannelSource,
};

export type MasterResource = keyof typeof savers;

export function isMasterResource(value: string): value is MasterResource {
  return Object.prototype.hasOwnProperty.call(savers, value);
}

export async function saveMasterRecord(
  resource: string,
  user: CrmUser,
  data: Record<string, unknown>
) {
  if (!isMasterResource(resource)) throw new ApiError(404, 'Unknown master data resource.');
  return savers[resource](user, data);
}

export async function deleteMasterRecord(resource: string, user: CrmUser, id: string) {
  const deleter = deleters[resource];
  if (!deleter) throw new ApiError(404, 'This resource does not support deletion.');
  return deleter(user, id);
}

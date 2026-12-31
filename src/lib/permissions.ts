import type { Role } from '@/types/crm';

export type Permission =
  | 'leads:view'
  | 'leads:view_all'
  | 'leads:create'
  | 'leads:update'
  | 'leads:assign'
  | 'leads:archive'
  | 'leads:delete'
  | 'messages:view'
  | 'messages:send'
  | 'followups:view'
  | 'followups:manage'
  | 'meetings:view'
  | 'meetings:manage'
  | 'proposals:view'
  | 'proposals:create'
  | 'proposals:update_status'
  | 'proposals:delete'
  | 'packages:view'
  | 'packages:manage'
  | 'reports:view'
  | 'billing:view'
  | 'billing:manage'
  | 'invoices:view'
  | 'invoices:manage'
  | 'invoices:send'
  | 'payments:record'
  | 'invoice-settings:manage'
  | 'users:manage'
  | 'settings:manage'
  | 'ai:use'
  | 'audit:view';

export const ALL_ROLES: Role[] = ['ADMIN', 'MANAGER', 'SALES', 'FINANCE', 'VIEWER'];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  MANAGER: 'Sales Manager',
  SALES: 'Sales Representative',
  FINANCE: 'Finance & Billing',
  VIEWER: 'Viewer (Read-only)',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: 'Full access to all data, users, billing, settings and audit logs.',
  MANAGER: 'Manages all leads, assignments, proposals and reports. No system settings.',
  SALES: 'Works assigned leads, follow-ups, messages, meetings and own proposals.',
  FINANCE: 'Manages billing plans, invoices, payments and reminders. Read-only sales context.',
  VIEWER: 'Read-only access to leads, proposals, billing and reports. No edits.',
};

const SALES_PERMISSIONS: Permission[] = [
  'leads:view',
  'leads:create',
  'leads:update',
  'messages:view',
  'messages:send',
  'followups:view',
  'followups:manage',
  'meetings:view',
  'meetings:manage',
  'proposals:view',
  'proposals:create',
  'proposals:update_status',
  'proposals:delete',
  'packages:view',
  'billing:view',
  'invoices:view',
  'ai:use',
];

const MANAGER_PERMISSIONS: Permission[] = [
  'leads:view',
  'leads:view_all',
  'leads:create',
  'leads:update',
  'leads:assign',
  'leads:archive',
  'messages:view',
  'messages:send',
  'followups:view',
  'followups:manage',
  'meetings:view',
  'meetings:manage',
  'proposals:view',
  'proposals:create',
  'proposals:update_status',
  'proposals:delete',
  'packages:view',
  'reports:view',
  'billing:view',
  'invoices:view',
  'ai:use',
];

const FINANCE_PERMISSIONS: Permission[] = [
  'leads:view',
  'leads:view_all',
  'proposals:view',
  'packages:view',
  'reports:view',
  'billing:view',
  'billing:manage',
  'invoices:view',
  'invoices:manage',
  'invoices:send',
  'payments:record',
  'invoice-settings:manage',
];

const VIEWER_PERMISSIONS: Permission[] = [
  'leads:view',
  'leads:view_all',
  'messages:view',
  'followups:view',
  'meetings:view',
  'proposals:view',
  'packages:view',
  'reports:view',
  'billing:view',
  'invoices:view',
];

const ALL_PERMISSIONS: Permission[] = [
  'leads:view',
  'leads:view_all',
  'leads:create',
  'leads:update',
  'leads:assign',
  'leads:archive',
  'leads:delete',
  'messages:view',
  'messages:send',
  'followups:view',
  'followups:manage',
  'meetings:view',
  'meetings:manage',
  'proposals:view',
  'proposals:create',
  'proposals:update_status',
  'proposals:delete',
  'packages:view',
  'packages:manage',
  'reports:view',
  'billing:view',
  'billing:manage',
  'invoices:view',
  'invoices:manage',
  'invoices:send',
  'payments:record',
  'invoice-settings:manage',
  'users:manage',
  'settings:manage',
  'ai:use',
  'audit:view',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: ALL_PERMISSIONS,
  MANAGER: MANAGER_PERMISSIONS,
  SALES: SALES_PERMISSIONS,
  FINANCE: FINANCE_PERMISSIONS,
  VIEWER: VIEWER_PERMISSIONS,
};

export function hasPermission(role: Role | string | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  const list = ROLE_PERMISSIONS[role as Role];
  return Boolean(list && list.includes(permission));
}

export function canViewAllLeads(role: Role | string | undefined | null): boolean {
  return hasPermission(role, 'leads:view_all');
}

export function isBillingRole(role: Role | string | undefined | null): boolean {
  return hasPermission(role, 'billing:manage');
}

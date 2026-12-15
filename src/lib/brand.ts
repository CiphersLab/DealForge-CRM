import type { Brand, Developer, InvoiceSettings } from '@/types/crm';

/**
 * Merges brand-specific invoice identity with the global invoice settings.
 * Empty brand fields fall back to the global defaults.
 */
export function effectiveInvoiceSettings(
  base: InvoiceSettings,
  brand?: Brand | null | undefined
): InvoiceSettings {
  if (!brand) return base;
  return {
    ...base,
    companyName: brand.companyName || brand.name || base.companyName,
    companyAddress: brand.companyAddress || base.companyAddress,
    companyEmail: brand.companyEmail || base.companyEmail,
    companyPhone: brand.companyPhone || base.companyPhone,
    taxId: brand.taxId || base.taxId,
    bankDetails: brand.bankDetails || base.bankDetails,
    footerNote: brand.footerNote || base.footerNote,
    invoicePrefix: brand.invoicePrefix || base.invoicePrefix,
    defaultCurrency: brand.currency || base.defaultCurrency,
  };
}

export function brandNameFor(brands: Brand[], brandId?: string | null): string {
  if (!brandId) return '';
  return brands.find((b) => b.id === brandId)?.name || '';
}

export function developerNameFor(developers: Developer[], developerId?: string | null): string {
  if (!developerId) return '';
  return developers.find((d) => d.id === developerId)?.name || '';
}

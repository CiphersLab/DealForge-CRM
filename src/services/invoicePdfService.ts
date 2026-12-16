import { jsPDF } from 'jspdf';
import type { Client, Invoice, InvoiceSettings } from '@/types/crm';

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toLocaleString()}`;
  }
}

function fmtDate(value: string | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export const invoicePdfService = {
  generateInvoicePDF(invoice: Invoice, client: Client, settings: InvoiceSettings): jsPDF {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 18;
    const contentWidth = pageWidth - margin * 2;
    const moneyFmt = (n: number) => money(n, invoice.currency);

    // Header band
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 36, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text(settings.companyName || 'DealForge Digital Solutions', margin, 17);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    const companyLines = [settings.companyAddress, [settings.companyEmail, settings.companyPhone].filter(Boolean).join(' · ')]
      .filter(Boolean)
      .join('\n');
    doc.text(companyLines || 'Billing & Accounts Receivable', margin, 24);

    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('INVOICE', pageWidth - margin, 18, { align: 'right' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(invoice.invoiceNumber, pageWidth - margin, 25, { align: 'right' });

    let y = 48;

    // Bill-to and meta
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('BILL TO', margin, y);
    doc.text('INVOICE DETAILS', pageWidth / 2 + 8, y);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text(client.companyName, margin, y + 6);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const billLines = [
      client.name,
      client.billingAddress || `${client.city}`,
      client.billingEmail || client.email,
      client.taxId ? `Tax ID: ${client.taxId}` : '',
    ].filter(Boolean);
    doc.text(billLines.join('\n'), margin, y + 11);

    const metaX = pageWidth / 2 + 8;
    const metaRows: [string, string][] = [
      ['Issue date', fmtDate(invoice.issueDate)],
      ['Due date', fmtDate(invoice.dueDate)],
      ['Status', invoice.status.replace(/_/g, ' ')],
      ['Currency', invoice.currency],
    ];
    metaRows.forEach(([label, value], i) => {
      doc.setTextColor(100, 116, 139);
      doc.text(label, metaX, y + 5 + i * 5);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(value, pageWidth - margin, y + 5 + i * 5, { align: 'right' });
      doc.setFont('helvetica', 'normal');
    });

    y += 42;

    // Title
    if (invoice.title) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(invoice.title, margin, y);
      y += 5;
    }
    if (invoice.description) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      const desc = doc.splitTextToSize(invoice.description, contentWidth);
      doc.text(desc, margin, y);
      y += desc.length * 4 + 3;
    }

    // Items table header
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('DESCRIPTION', margin + 3, y + 5.3);
    doc.text('QTY', margin + contentWidth - 62, y + 5.3, { align: 'right' });
    doc.text('UNIT PRICE', margin + contentWidth - 32, y + 5.3, { align: 'right' });
    doc.text('AMOUNT', pageWidth - margin - 3, y + 5.3, { align: 'right' });
    y += 11;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);
    for (const item of invoice.items || []) {
      if (y > pageHeight - 70) {
        doc.addPage();
        y = margin;
      }
      const descLines = doc.splitTextToSize(item.description, contentWidth - 70);
      doc.text(descLines, margin + 3, y);
      doc.text(String(item.quantity), margin + contentWidth - 62, y, { align: 'right' });
      doc.text(moneyFmt(item.unitPrice), margin + contentWidth - 32, y, { align: 'right' });
      doc.text(moneyFmt(item.amount), pageWidth - margin - 3, y, { align: 'right' });
      const rowHeight = Math.max(6.5, descLines.length * 4.2 + 2.5);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + rowHeight - 3.5, pageWidth - margin, y + rowHeight - 3.5);
      y += rowHeight;
    }

    // Totals
    if (y > pageHeight - 85) {
      doc.addPage();
      y = margin;
    }
    y += 5;
    const totalsX = pageWidth - margin - 78;
    const totalRows: [string, string, boolean?][] = [
      ['Subtotal', moneyFmt(invoice.subtotal)],
    ];
    if (invoice.discount > 0) totalRows.push(['Discount', `-${moneyFmt(invoice.discount)}`]);
    if (invoice.tax > 0) totalRows.push([`Tax${invoice.taxRate ? ` (${invoice.taxRate}%)` : ''}`, moneyFmt(invoice.tax)]);
    totalRows.push(['Invoice total', moneyFmt(invoice.total), true]);
    if (invoice.amountPaid > 0) totalRows.push(['Amount paid', `-${moneyFmt(invoice.amountPaid)}`]);
    totalRows.push(['Balance due', moneyFmt(Math.max(0, invoice.total - invoice.amountPaid)), true]);

    for (const [label, value, bold] of totalRows) {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(bold ? 10 : 9);
      doc.setTextColor(bold ? 15 : 71, bold ? 23 : 85, bold ? 42 : 105);
      doc.text(label, totalsX, y);
      doc.text(value, pageWidth - margin, y, { align: 'right' });
      if (bold) {
        doc.setDrawColor(203, 213, 225);
        doc.line(totalsX, y + 1.8, pageWidth - margin, y + 1.8);
        y += 6.5;
      } else {
        y += 5.5;
      }
    }

    // Payment instructions + terms
    y += 6;
    if (y > pageHeight - 55) {
      doc.addPage();
      y = margin;
    }
    doc.setFillColor(248, 250, 252);
    const boxHeight = 42;
    doc.roundedRect(margin, y, contentWidth, boxHeight, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('PAYMENT INSTRUCTIONS', margin + 4, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const bankLines = doc.splitTextToSize(settings.bankDetails || 'Please contact us for payment instructions.', contentWidth - 8);
    doc.text(bankLines, margin + 4, y + 11);
    const termsY = y + 11 + bankLines.length * 4 + 3;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('TERMS', margin + 4, termsY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const termLines = doc.splitTextToSize(invoice.terms || settings.defaultTerms || '', contentWidth - 8);
    doc.text(termLines.slice(0, 3), margin + 4, termsY + 4.5);

    // Footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(settings.footerNote || 'Thank you for your business.', pageWidth / 2, pageHeight - 14, { align: 'center' });
    if (settings.taxId) {
      doc.text(`Tax ID: ${settings.taxId}`, pageWidth / 2, pageHeight - 9.5, { align: 'center' });
    }

    return doc;
  },

  downloadInvoicePDF(invoice: Invoice, client: Client, settings: InvoiceSettings) {
    const doc = this.generateInvoicePDF(invoice, client, settings);
    doc.save(`${invoice.invoiceNumber}_${client.companyName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
  },
};

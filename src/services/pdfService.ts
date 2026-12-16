import { jsPDF } from 'jspdf';
import { Proposal, Client, Lead, Package } from '../types/crm';

export const pdfService = {
  generateProposalPDF(
    proposal: Proposal,
    client: Client,
    lead: Lead,
    pkg?: Package
  ): jsPDF {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    // Header Background Accent Bar
    doc.setFillColor(30, 41, 59); // Slate 800
    doc.rect(0, 0, pageWidth, 32, 'F');

    // Brand Logo & Title
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('DEALFORGE DIGITAL SOLUTIONS', margin, 18);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Global Enterprise Sales & Technical Consulting | hello@dealforgecrm.io', margin, 25);

    y = 44;

    // Proposal Metadata Box
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('COMMERCIAL PROJECT PROPOSAL', margin, y);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Proposal Ref: ${proposal.proposalNumber}`, margin, y + 6);
    doc.text(`Date Issued: ${new Date(proposal.createdAt).toLocaleDateString()}`, margin, y + 11);
    doc.text(`Valid Until: ${new Date(proposal.validUntil).toLocaleDateString()}`, margin, y + 16);

    // Client Info (Right aligned)
    const rightCol = pageWidth - margin;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('PREPARED FOR:', rightCol - 65, y);
    doc.setFont('helvetica', 'normal');
    doc.text(client.name, rightCol - 65, y + 6);
    doc.text(client.companyName, rightCol - 65, y + 11);
    doc.text(`${client.city}, ${client.email}`, rightCol - 65, y + 16);

    y += 26;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Project Title
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`Project Title: ${proposal.title}`, margin, y);
    y += 7;

    // Overview
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('1. Project Overview & Strategic Objectives', margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const overviewLines = doc.splitTextToSize(proposal.projectOverview, contentWidth);
    doc.text(overviewLines, margin, y);
    y += overviewLines.length * 5 + 4;

    // Requirements
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('2. Key Business Requirements', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    proposal.requirements.slice(0, 4).forEach((req) => {
      const line = `• ${req}`;
      const wrapped = doc.splitTextToSize(line, contentWidth - 4);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4.5;
    });
    y += 3;

    // Scope & Deliverables
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('3. Scope of Work & Deliverables', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    proposal.scope.slice(0, 4).forEach((sc) => {
      const line = `✓ ${sc}`;
      const wrapped = doc.splitTextToSize(line, contentWidth - 4);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 4.5;
    });
    y += 4;

    // Financial Breakdown Table
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, contentWidth, 38, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 38, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('Package Tier & Investment Breakdown', margin + 6, y + 8);

    doc.setFont('helvetica', 'normal');
    doc.text(`Selected Package: ${proposal.packageName || pkg?.name || 'Growth Accelerator'}`, margin + 6, y + 16);
    doc.text(`Estimated Timeline: ${pkg?.deliveryDays || 30} Days Delivery`, margin + 6, y + 23);
    doc.text(`Payment Terms: ${proposal.terms || '50% deposit, 50% completion'}`, margin + 6, y + 30);

    // Right Column Pricing
    const priceX = pageWidth - margin - 50;
    doc.text(`Subtotal:`, priceX, y + 10);
    doc.text(`$${proposal.subtotal.toLocaleString()} ${proposal.currency}`, priceX + 25, y + 10, { align: 'right' });

    if (proposal.discount > 0) {
      doc.setTextColor(16, 185, 129); // Green
      doc.text(`Discount:`, priceX, y + 16);
      doc.text(`-$${proposal.discount.toLocaleString()}`, priceX + 25, y + 16, { align: 'right' });
    }

    doc.setTextColor(71, 85, 105);
    doc.text(`Taxes/VAT (10%):`, priceX, y + 22);
    doc.text(`$${proposal.tax.toLocaleString()}`, priceX + 25, y + 22, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`TOTAL:`, priceX, y + 30);
    doc.text(`$${proposal.total.toLocaleString()} ${proposal.currency}`, priceX + 25, y + 30, { align: 'right' });

    y += 44;

    // Sign-off / Acceptance Box
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      'To accept this proposal, please sign and return via authorized email or WhatsApp.',
      margin,
      y
    );

    y += 8;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y + 10, margin + 60, y + 10);
    doc.line(pageWidth - margin - 60, y + 10, pageWidth - margin, y + 10);

    doc.text('Authorized DealForge Signature', margin, y + 15);
    doc.text(`Client Acceptance (${client.companyName})`, pageWidth - margin - 60, y + 15);

    return doc;
  },

  downloadProposalPDF(proposal: Proposal, client: Client, lead: Lead, pkg?: Package) {
    const doc = this.generateProposalPDF(proposal, client, lead, pkg);
    doc.save(`${proposal.proposalNumber}_${client.companyName.replace(/\s+/g, '_')}.pdf`);
  },
};

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import PDFDocument from 'pdfkit';
import { ENV } from '../config/env.js';

export interface ContractSnapshot {
  contractNumber: string;
  templateVersion: string;
  generatedAt: string;
  vendor: {
    vendorCode: string;
    legalName: string;
    tradeName: string;
    sector: string;
    commercialRegisterNo: string;
    taxCardNo: string;
    contactName: string;
    contactPhone: string;
    contactEmail: string;
  };
  branches: Array<{
    branchName: string;
    governorateName: string;
    localityName: string;
    addressText: string;
    phone: string;
  }>;
  offers: Array<{
    serviceCode: string;
    serviceName: string;
    discountPercent: number;
    termsAr: string;
    eligibleHolders: string;
  }>;
}

export async function generateContractPdfFile(snapshot: ContractSnapshot): Promise<{
  relativePath: string;
  absolutePath: string;
  sizeBytes: number;
  sha256: string;
}> {
  const contractsDir = path.join(ENV.STORAGE_ROOT, 'private', 'contracts');
  fs.mkdirSync(contractsDir, { recursive: true });
  const fileName = `${snapshot.contractNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.pdf`;
  const absolutePath = path.join(contractsDir, fileName);
  const relativePath = path.posix.join('private', 'contracts', fileName);

  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const stream = fs.createWriteStream(absolutePath);
    doc.pipe(stream);

    // Check if Windows Tahoma font exists for clean Arabic/Latin glyph support
    const tahomaPath = 'C:\\Windows\\Fonts\\tahoma.ttf';
    const hasTahoma = fs.existsSync(tahomaPath);
    if (hasTahoma) {
      doc.registerFont('Institutional', tahomaPath);
      doc.font('Institutional');
    }

    // Header Banner
    doc.rect(0, 0, doc.page.width, 92).fill('#0F2744');
    doc.fillColor('#E5C158').fontSize(16).text('EGYPTIAN ENGINEERS SYNDICATE - BEHEIRA BRANCH', 48, 26);
    doc.fillColor('#FFFFFF').fontSize(11).text('Official Vendor Cooperation & Discount Contract (DEMO TEMPLATE)', 48, 48);
    doc.fillColor('#CBD5E1').fontSize(9).text(`Contract No: ${snapshot.contractNumber}  |  Template: ${snapshot.templateVersion}  |  Generated: ${snapshot.generatedAt}`, 48, 66);

    doc.moveDown(3);
    doc.fillColor('#B45309').fontSize(9).text(
      'NOTICE: Generated contract PDF is NOT approved or live until printed, signed, stamped, uploaded, and officially approved by Syndicate Contract Reviewer (BR-10).',
      { align: 'left' }
    );

    doc.moveDown(1.2);
    doc.fillColor('#0F2744').fontSize(13).text('1. Contracting Vendor Details');
    doc.moveTo(48, doc.y + 2).lineTo(547, doc.y + 2).stroke('#C59B27');
    doc.moveDown(0.6);

    doc.fillColor('#1E293B').fontSize(10);
    doc.text(`Vendor Code: ${snapshot.vendor.vendorCode}`);
    doc.text(`Legal Name: ${snapshot.vendor.legalName}`);
    doc.text(`Trade Name: ${snapshot.vendor.tradeName}`);
    doc.text(`Sector: ${snapshot.vendor.sector}`);
    doc.text(`Commercial Register: ${snapshot.vendor.commercialRegisterNo}  |  Tax Card: ${snapshot.vendor.taxCardNo}`);
    doc.text(`Contact: ${snapshot.vendor.contactName} (${snapshot.vendor.contactPhone} / ${snapshot.vendor.contactEmail})`);

    doc.moveDown(1.2);
    doc.fillColor('#0F2744').fontSize(13).text(`2. Registered Branches (${snapshot.branches.length})`);
    doc.moveTo(48, doc.y + 2).lineTo(547, doc.y + 2).stroke('#C59B27');
    doc.moveDown(0.6);

    doc.fillColor('#1E293B').fontSize(9.5);
    snapshot.branches.forEach((b, idx) => {
      doc.text(`${idx + 1}. ${b.branchName} — ${b.governorateName} / ${b.localityName} | ${b.addressText} | Tel: ${b.phone}`);
    });

    doc.moveDown(1.2);
    doc.fillColor('#0F2744').fontSize(13).text(`3. Discount Matrix (${snapshot.offers.length})`);
    doc.moveTo(48, doc.y + 2).lineTo(547, doc.y + 2).stroke('#C59B27');
    doc.moveDown(0.6);

    doc.fillColor('#1E293B').fontSize(9.5);
    snapshot.offers.forEach((o, idx) => {
      doc.text(`${idx + 1}. [${o.serviceCode}] ${o.serviceName} — Discount: ${o.discountPercent}% | Holders: ${o.eligibleHolders}`);
      doc.fillColor('#475569').text(`   Terms: ${o.termsAr}`);
      doc.fillColor('#1E293B');
    });

    doc.moveDown(2);
    doc.fillColor('#0F2744').fontSize(10).text('4. Signatures & Official Stamp (Required before upload)');
    doc.moveDown(1);
    doc.text('Vendor Authorized Signature & Stamp: ___________________________        Date: ____/____/202__');
    doc.moveDown(1.5);
    doc.text('Syndicate Contract Reviewer Approval: __________________________        Date: ____/____/202__');

    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });

  const buffer = fs.readFileSync(absolutePath);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return { relativePath, absolutePath, sizeBytes: buffer.length, sha256 };
}

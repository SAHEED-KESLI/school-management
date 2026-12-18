/**
 * Minimal, dependency-free PDF generator for receipts and report cards.
 * Produces a valid single-page PDF (Helvetica + Helvetica-Bold) with text rows.
 * Real PDF rendering is delegated to the backend in Phase Backend.
 */

export interface PdfRow {
  label: string;
  value: string;
  bold?: boolean;
}

export interface PdfDocumentInput {
  fileName: string;
  title: string;
  subtitle?: string;
  badge?: string;
  meta?: string[];
  rows: PdfRow[];
  tableHeader?: string[];
  tableRows?: string[][];
  footer?: string[];
}

type PdfLine = { text: string; size: number; bold: boolean; gapAfter: number };

function ascii(value: string): string {
  return value
    .replace(/₦/g, "NGN ")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, "");
}

function escapePdf(value: string): string {
  return ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function byteLength(value: string): number {
  // ASCII only after escaping, so string length === byte length.
  return value.length;
}

function buildLines(input: PdfDocumentInput): PdfLine[] {
  const lines: PdfLine[] = [];
  lines.push({ text: "LIGHTHOUSE SCHOOLS  |  VICTORIA ISLAND, LAGOS", size: 9, bold: true, gapAfter: 8 });
  lines.push({ text: input.title, size: 20, bold: true, gapAfter: 6 });
  if (input.subtitle) lines.push({ text: input.subtitle, size: 11, bold: false, gapAfter: 6 });
  if (input.badge) lines.push({ text: input.badge, size: 11, bold: true, gapAfter: 6 });
  if (input.meta?.length) {
    for (const item of input.meta) lines.push({ text: item, size: 10, bold: false, gapAfter: 2 });
    lines.push({ text: "", size: 10, bold: false, gapAfter: 6 });
  }
  for (const row of input.rows) {
    lines.push({ text: `${row.label}: ${row.value}`, size: 11, bold: Boolean(row.bold), gapAfter: 5 });
  }
  if (input.tableRows?.length) {
    lines.push({ text: "", size: 8, bold: false, gapAfter: 4 });
    if (input.tableHeader?.length) {
      lines.push({ text: input.tableHeader.join("   |   "), size: 10, bold: true, gapAfter: 4 });
    }
    for (const row of input.tableRows) {
      lines.push({ text: row.join("   |   "), size: 10, bold: false, gapAfter: 4 });
    }
  }
  if (input.footer?.length) {
    lines.push({ text: "", size: 10, bold: false, gapAfter: 10 });
    for (const item of input.footer) lines.push({ text: item, size: 9, bold: false, gapAfter: 2 });
  }
  return lines;
}

function buildContentStream(lines: PdfLine[]): string {
  const parts: string[] = ["BT"];
  let y = 792 - 56; // Letter page, 56pt top margin
  let lastSize = 11;
  let lastBold = false;
  for (const line of lines) {
    if (line.text) {
      if (line.bold !== lastBold) {
        parts.push(line.bold ? "/F2 12 Tf" : "/F1 12 Tf");
        lastBold = line.bold;
      }
      if (line.size !== lastSize) {
        parts.push(`${line.size} Tf`);
        lastSize = line.size;
      }
      parts.push(`1 0 0 1 56 ${y} Tm`);
      parts.push(`(${escapePdf(line.text)}) Tj`);
    }
    y -= line.size + line.gapAfter;
    if (y < 48) break;
  }
  parts.push("ET");
  return parts.join("\n");
}

export function buildPdfBlob(input: PdfDocumentInput): Blob {
  const stream = buildContentStream(buildLines(input));
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    `<< /Length ${byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  objects.forEach((body, index) => {
    offsets.push(byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${`${offsets[i]}`.padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

/** Triggers a browser download for a generated PDF. Returns the file name. */
export function downloadPdf(input: PdfDocumentInput): string {
  const blob = buildPdfBlob(input);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = input.fileName.endsWith(".pdf") ? input.fileName : `${input.fileName}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return anchor.download;
}

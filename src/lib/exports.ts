import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CompanySettings } from '@/types/domain';
import { downloadBlob, formatDateShort } from '@/lib/format';

export function exportToCsv(filename: string, rows: Record<string, unknown>[]): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, unknown>[]): void {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportTableToPdf(options: {
  title: string;
  subtitle?: string;
  filename: string;
  columns: string[];
  rows: (string | number)[][];
  settings: CompanySettings;
  summaryLines?: string[];
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const { title, subtitle, filename, columns, rows, settings, summaryLines } = options;

  // Header bar in obsidian black with coral accent stripe
  doc.setFillColor(18, 18, 20);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F');
  doc.setFillColor(255, 90, 60);
  doc.rect(0, 68, doc.internal.pageSize.getWidth(), 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text('LEO FootwearPro', 40, 30);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(210, 210, 215);
  doc.text(`${settings.companyName}  •  ${settings.factoryUnit}  •  ${settings.city}, ${settings.state}`, 40, 48);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(title, doc.internal.pageSize.getWidth() - 40, 30, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(200, 200, 205);
  doc.text(`Generated ${formatDateShort(new Date().toISOString())}  •  Demo Record`, doc.internal.pageSize.getWidth() - 40, 48, { align: 'right' });

  let startY = 96;
  if (subtitle) {
    doc.setTextColor(80, 74, 66);
    doc.setFontSize(10);
    doc.text(subtitle, 40, startY);
    startY += 18;
  }

  autoTable(doc, {
    startY,
    head: [columns],
    body: rows,
    theme: 'grid',
    headStyles: {
      fillColor: [24, 24, 27],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 30, 34],
    },
    alternateRowStyles: {
      fillColor: [248, 246, 242],
    },
    margin: { left: 40, right: 40 },
  });

  if (summaryLines && summaryLines.length > 0) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 40;
    doc.setFontSize(9);
    doc.setTextColor(30, 30, 34);
    summaryLines.forEach((line, i) => {
      doc.text(line, 40, finalY + 22 + i * 14);
    });
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    const w = doc.internal.pageSize.getWidth();
    doc.setFontSize(7.5);
    doc.setTextColor(120, 114, 106);
    doc.text(
      `Powered by Legendary One  •  ${settings.printFooterNote}  •  Simulated demo output`,
      40,
      h - 20,
    );
    doc.text(`Page ${i} of ${pageCount}`, w - 40, h - 20, { align: 'right' });
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function parseSpreadsheetFile(file: File): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) {
          resolve([]);
          return;
        }
        const sheet = workbook.Sheets[firstSheet];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
        resolve(json);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
}

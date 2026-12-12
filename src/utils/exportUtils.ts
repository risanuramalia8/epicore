import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  INSTITUTION_NAME,
  OFFICIAL_LOGO_PATH,
  PROGRAM_NAME,
  type ProdiReport,
  type SatisfactionSurvey,
  type StudyProgramProfile,
  type SurveyResponse,
  SURVEY_ASPECTS,
} from '../types/prodi';

export function exportToExcel(
  rows: Record<string, unknown>[],
  sheetName: string,
  fileName: string
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Info: 'DATA BELUM TERSEDIA' }]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function downloadExcelTemplate(
  headers: string[],
  sampleRow: Record<string, unknown>,
  sheetName: string,
  fileName: string
): void {
  const emptyRow = headers.reduce<Record<string, unknown>>((acc, h) => {
    acc[h] = sampleRow[h] ?? '';
    return acc;
  }, {});
  exportToExcel([emptyRow], sheetName, fileName);
}

export async function parseExcelFile(
  file: File,
  requiredColumns: string[]
): Promise<{ rows: Record<string, unknown>[]; errors: string[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    return { rows: [], errors: ['Berkas Excel tidak memiliki lembar kerja (sheet).'] };
  }
  const sheet = workbook.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const errors: string[] = [];

  if (rawRows.length === 0) {
    return { rows: [], errors: ['Berkas Excel kosong. Isi minimal 1 baris data.'] };
  }

  const headers = Object.keys(rawRows[0] || {});
  const missingCols = requiredColumns.filter((col) => !headers.includes(col));
  if (missingCols.length > 0) {
    errors.push(`Kolom wajib tidak ditemukan: ${missingCols.join(', ')}`);
    return { rows: [], errors };
  }

  const validRows: Record<string, unknown>[] = [];
  rawRows.forEach((row, index) => {
    const missingValues = requiredColumns.filter(
      (col) => row[col] === undefined || String(row[col]).trim() === ''
    );
    if (missingValues.length > 0) {
      errors.push(`Baris ${index + 2}: kolom ${missingValues.join(', ')} masih kosong.`);
    } else {
      validRows.push(row);
    }
  });

  return { rows: validRows, errors };
}

async function loadImageAsDataUrl(url: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const dims = await new Promise<{ width: number; height: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({ width: 120, height: 40 });
      img.src = dataUrl;
    });
    return { dataUrl, ...dims };
  } catch {
    return null;
  }
}

export async function exportReportToPdf(
  report: ProdiReport,
  profile?: StudyProgramProfile | null
): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logo = await loadImageAsDataUrl(OFFICIAL_LOGO_PATH);

  if (logo) {
    const targetH = 14;
    const ratio = logo.width / Math.max(logo.height, 1);
    const targetW = targetH * ratio;
    pdf.addImage(logo.dataUrl, 'PNG', 15, 12, targetW, targetH);
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(82, 65, 135);
  pdf.text(INSTITUTION_NAME.toUpperCase(), 195, 16, { align: 'right' });
  pdf.setFontSize(10);
  pdf.setTextColor(48, 43, 58);
  pdf.text(`PROGRAM STUDI ${PROGRAM_NAME.toUpperCase()}`, 195, 21.5, { align: 'right' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(119, 114, 127);
  pdf.text(
    `Tahun Akademik: ${profile?.activeAcademicYear || 'Belum diatur'} | Status: ${report.status}`,
    195,
    26.5,
    { align: 'right' }
  );

  pdf.setDrawColor(234, 230, 240);
  pdf.line(15, 31, 195, 31);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(82, 65, 135);
  pdf.text(report.title || report.reportType, 15, 40);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(119, 114, 127);
  pdf.text(`Jenis: ${report.reportType}  •  Periode: ${report.period}`, 15, 46);

  const sections: [string, string][] = [
    ['1. Pendahuluan', report.introduction || 'DATA BELUM TERSEDIA'],
    ['2. Pelaksanaan', report.execution || 'DATA BELUM TERSEDIA'],
    ['3. Capaian', report.achievements || 'DATA BELUM TERSEDIA'],
    ['4. Evaluasi', report.evaluation || 'DATA BELUM TERSEDIA'],
    ['5. Kendala', report.obstacles || 'DATA BELUM TERSEDIA'],
    ['6. Tindak Lanjut', report.followUp || 'DATA BELUM TERSEDIA'],
    ['7. Kesimpulan', report.conclusion || 'DATA BELUM TERSEDIA'],
    ['8. Lampiran', report.appendix || 'DATA BELUM TERSEDIA'],
  ];

  autoTable(pdf, {
    startY: 52,
    head: [['Bagian Laporan', 'Uraian & Data Resmi']],
    body: sections,
    headStyles: { fillColor: [82, 65, 135], textColor: [255, 255, 255], fontSize: 9.5 },
    bodyStyles: { textColor: [48, 43, 58], fontSize: 9, cellPadding: 4 },
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold' },
      1: { cellWidth: 138 },
    },
    styles: { overflow: 'linebreak' },
  });

  const finalY = (pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;
  if (finalY < 260) {
    pdf.setFontSize(9);
    pdf.setTextColor(48, 43, 58);
    pdf.text('Ketua Program Studi D3 Pengawasan Epidemiologi', 130, finalY + 14);
    pdf.text(profile?.kaprodiName || '(Belum diisi pada Profil Prodi)', 130, finalY + 32);
  }

  const safeSlug = (report.title || 'laporan-prodi').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  pdf.save(`${safeSlug}.pdf`);
}

export async function exportSurveyToPdf(
  survey: SatisfactionSurvey,
  responses: SurveyResponse[],
  profile?: StudyProgramProfile | null
): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logo = await loadImageAsDataUrl(OFFICIAL_LOGO_PATH);

  if (logo) {
    const targetH = 14;
    const ratio = logo.width / Math.max(logo.height, 1);
    pdf.addImage(logo.dataUrl, 'PNG', 15, 12, targetH * ratio, targetH);
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(82, 65, 135);
  pdf.text(INSTITUTION_NAME.toUpperCase(), 195, 16, { align: 'right' });
  pdf.setFontSize(10);
  pdf.setTextColor(48, 43, 58);
  pdf.text(`PROGRAM STUDI ${PROGRAM_NAME.toUpperCase()}`, 195, 21.5, { align: 'right' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(82, 65, 135);
  pdf.text(`Rekapitulasi Survei Kepuasan Mitra: ${survey.title}`, 15, 38);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(119, 114, 127);
  pdf.text(
    `Tahun: ${survey.year}  •  Skala Likert: 1–${survey.likertScaleMax}  •  Jumlah Responden: ${responses.length}  •  T.A: ${profile?.activeAcademicYear || '-'}`,
    15,
    44
  );

  const aspectRows = SURVEY_ASPECTS.map((aspect) => {
    if (responses.length === 0) {
      return [aspect.label, 'DATA BELUM TERSEDIA', '0'];
    }
    const validVals = responses
      .map((r) => r.scores?.[aspect.key])
      .filter((v): v is number => typeof v === 'number');
    const avg = validVals.length
      ? (validVals.reduce((a, b) => a + b, 0) / validVals.length).toFixed(2)
      : 'DATA BELUM TERSEDIA';
    return [aspect.label, avg, String(validVals.length)];
  });

  autoTable(pdf, {
    startY: 50,
    head: [['Aspek Penilaian', 'Rata-Rata Skor', 'Responden']],
    body: aspectRows,
    headStyles: { fillColor: [82, 65, 135], textColor: [255, 255, 255] },
    styles: { fontSize: 9 },
  });

  if (responses.length > 0) {
    const startY2 = ((pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 130) + 10;
    autoTable(pdf, {
      startY: startY2,
      head: [['Mitra', 'Responden', 'Skor Rata-Rata', 'Kritik & Saran']],
      body: responses.map((r) => [
        r.partnerName,
        r.respondentName,
        r.averageScore.toFixed(2),
        r.feedback || '-',
      ]),
      headStyles: { fillColor: [142, 88, 184], textColor: [255, 255, 255] },
      styles: { fontSize: 8.5 },
    });
  }

  pdf.save(`survei-kepuasan-mitra-${survey.year}.pdf`);
}

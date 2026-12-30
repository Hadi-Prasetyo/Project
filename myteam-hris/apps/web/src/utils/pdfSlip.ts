import { jsPDF } from 'jspdf';
import type { PayrollRow } from '../types';
import { formatRupiah } from './format';

/**
 * Generates and downloads an official MyTeam HRIS PDF payslip (Slip Gaji).
 */
export function downloadPayslipPdf(record: PayrollRow): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  let y = 56;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 96, 'F');
  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('MYTEAM HRIS — SLIP GAJI KARYAWAN', margin, 46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(record.company_name, margin, 66);
  doc.text(`Periode: ${record.period_month} | Status: ${record.status}`, margin, 82);

  y = 128;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Identitas Karyawan', margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Nama Lengkap : ${record.employee_name}`, margin, y);
  doc.text(`NIP          : ${record.nip}`, 320, y);
  y += 18;
  doc.text(`Divisi       : ${record.division_name}`, margin, y);
  doc.text(
    `Disetujui    : ${record.approved_by_name ?? 'Menunggu Owner'}`,
    320,
    y
  );

  y += 32;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, 547, y);
  y += 24;

  // Earnings & Deductions Breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Rincian Penghasilan & Potongan', margin, y);
  y += 24;

  const rows: Array<[string, string, boolean?]> = [
    ['Gaji Pokok', formatRupiah(record.base_salary)],
    ['Bonus / Insentif', `+ ${formatRupiah(record.bonus_amount)}`],
    [
      `Potongan Keterlambatan (${record.total_late_minutes} menit)`,
      `- ${formatRupiah(record.total_late_deduction)}`,
    ],
    ['Potongan Lainnya', `- ${formatRupiah(record.other_deductions)}`],
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  for (const [label, value] of rows) {
    doc.text(label, margin, y);
    doc.text(value, 547, y, { align: 'right' });
    y += 22;
  }

  y += 8;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(margin, y, 499, 44, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('TOTAL GAJI BERSIH (TAKE HOME PAY)', margin + 16, y + 27);
  doc.setTextColor(4, 120, 87);
  doc.text(formatRupiah(record.net_salary), 531, y + 27, { align: 'right' });

  y += 80;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'Dokumen ini dibuat secara otomatis oleh MyTeam HRIS Payroll Engine berdasarkan log absensi server-authoritative.',
    margin,
    y
  );

  doc.save(`Slip-Gaji-${record.nip}-${record.period_month}.pdf`);
}

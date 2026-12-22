import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { Transaction } from "@/types/monetra";
import {
  formatDateTimeTable,
  formatPrintedTimestamp,
  formatRupiah,
  sanitizeSingleLine,
} from "@/lib/format";

export interface PdfReportOptions {
  transactions: Transaction[];
  summary: {
    income: number;
    expense: number;
    surplus: number;
  };
  periodLabel?: string;
  includeWalletColumn?: boolean;
  fileName?: string;
}

/**
 * Generator Laporan PDF Monetra (Standar 1 Pencatatan = 1 Baris Utuh)
 * Mengacu pada layout referensi user:
 * - Judul biru/teal bersih + subjudul waktu cetak & total transaksi
 * - Box ringkasan 3 kolom (TOTAL PEMASUKAN, TOTAL PENGELUARAN, SELISIH/SURPLUS)
 * - Tabel ber-font kompak (7.8pt) dengan lebar kolom presisi & proteksi anti-wrap
 *   sehingga setiap 1 pencatatan selalu tampil rapi dalam 1 baris tunggal.
 */
export function exportTransactionsToPdf(options: PdfReportOptions): void {
  const {
    transactions,
    summary,
    periodLabel,
    includeWalletColumn = false,
    fileName,
  } = options;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const marginX = 12;
  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const usableWidth = pageWidth - marginX * 2; // 186mm

  // 1. Header Judul
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(22, 108, 168); // Clean professional blue matching reference
  doc.text("Laporan Keuangan Monetra", marginX, 16);

  // Subjudul waktu cetak & total transaksi
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(85, 96, 110);
  const printedLine = periodLabel
    ? `Dicetak pada: ${formatPrintedTimestamp()} | Total Transaksi: ${transactions.length} | Periode: ${periodLabel}`
    : `Dicetak pada: ${formatPrintedTimestamp()} | Total Transaksi: ${transactions.length}`;
  doc.text(printedLine, marginX, 21.5);

  // 2. Box Ringkasan 3 Kolom (Abu-abu lembut)
  const boxY = 26;
  const boxH = 17;
  doc.setFillColor(244, 245, 247);
  doc.roundedRect(marginX, boxY, usableWidth, boxH, 1.5, 1.5, "F");

  const colW = usableWidth / 3;

  // Kolom 1: TOTAL PEMASUKAN
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(75, 85, 99);
  doc.text("TOTAL PEMASUKAN", marginX + 4, boxY + 5.8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(21, 128, 61);
  doc.text(formatRupiah(summary.income), marginX + 4, boxY + 12.6);

  // Kolom 2: TOTAL PENGELUARAN
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(75, 85, 99);
  doc.text("TOTAL PENGELUARAN", marginX + colW + 4, boxY + 5.8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(220, 38, 38);
  doc.text(formatRupiah(summary.expense), marginX + colW + 4, boxY + 12.6);

  // Kolom 3: SELISIH (SURPLUS)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(75, 85, 99);
  doc.text("SELISIH (SURPLUS)", marginX + colW * 2 + 4, boxY + 5.8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  if (summary.surplus < 0) {
    doc.setTextColor(220, 38, 38);
  } else {
    doc.setTextColor(21, 128, 61);
  }
  doc.text(formatRupiah(summary.surplus), marginX + colW * 2 + 4, boxY + 12.6);

  // 3. Tabel Transaksi (Jaminan 1 Baris Utuh per Transaksi)
  const head = includeWalletColumn
    ? [["Tanggal", "Tipe", "Kategori", "Dompet", "Nominal", "Catatan"]]
    : [["Tanggal", "Tipe", "Kategori", "Nominal", "Catatan"]];

  const rows = transactions.map((tx) => {
    const tipeLabel =
      tx.type === "income" ? "Masuk" : tx.type === "expense" ? "Keluar" : "Transfer";
    const dateText = formatDateTimeTable(tx.transactiondate);
    const catText = sanitizeSingleLine(tx.categoryname || "Lainnya");
    const nominalText = formatRupiah(tx.amount);
    const noteText = sanitizeSingleLine(tx.note || "-") || "-";

    if (includeWalletColumn) {
      const walletText = sanitizeSingleLine(
        tx.type === "transfer" && tx.targetWalletName
          ? `${tx.walletName || ""}->${tx.targetWalletName}`
          : tx.walletName || "-"
      );
      return [dateText, tipeLabel, catText, walletText, nominalText, noteText];
    }
    return [dateText, tipeLabel, catText, nominalText, noteText];
  });

  // Total lebar persis 186mm agar tabel penuh & proporsional
  const colWidths: Record<number, { cellWidth: number }> = includeWalletColumn
    ? {
        0: { cellWidth: 26 }, // Tanggal
        1: { cellWidth: 13 }, // Tipe
        2: { cellWidth: 24 }, // Kategori
        3: { cellWidth: 22 }, // Dompet
        4: { cellWidth: 25 }, // Nominal
        5: { cellWidth: 76 }, // Catatan
      }
    : {
        0: { cellWidth: 27 }, // Tanggal
        1: { cellWidth: 14 }, // Tipe
        2: { cellWidth: 26 }, // Kategori
        3: { cellWidth: 27 }, // Nominal
        4: { cellWidth: 92 }, // Catatan (sangat lega agar selalu muat 1 baris)
      };

  const nominalColIndex = includeWalletColumn ? 4 : 3;

  autoTable(doc, {
    startY: boxY + boxH + 5,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head,
    body: rows,
    theme: "plain",
    headStyles: {
      fillColor: [238, 240, 243],
      textColor: [25, 33, 44],
      fontStyle: "bold",
      fontSize: 8,
      cellPadding: { top: 2.3, right: 2, bottom: 2.3, left: 2 },
      lineWidth: { bottom: 0.25 },
      lineColor: [203, 213, 225],
    },
    styles: {
      font: "helvetica",
      fontSize: 7.7,
      textColor: [30, 41, 59],
      cellPadding: { top: 1.9, right: 2, bottom: 1.9, left: 2 },
      valign: "middle",
      overflow: "ellipsize", // JAMINAN MUTLAK 1 BARIS (tidak pernah pecah ke baris ke-2)
      minCellHeight: 6.2,
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
    columnStyles: colWidths,
    didParseCell: (hookData) => {
      if (hookData.section !== "body") return;
      const rawRow = transactions[hookData.row.index];
      if (!rawRow) return;

      // Warna nominal (Hijau untuk Masuk, Merah untuk Keluar, Biru untuk Transfer)
      if (hookData.column.index === nominalColIndex) {
        hookData.cell.styles.fontStyle = "bold";
        if (rawRow.type === "income") {
          hookData.cell.styles.textColor = [21, 128, 61];
        } else if (rawRow.type === "expense") {
          hookData.cell.styles.textColor = [220, 38, 38];
        } else {
          hookData.cell.styles.textColor = [2, 132, 199];
        }
      }

      // Auto-fit font sedikit mengecil jika catatan agak panjang agar tetap utuh 1 baris tanpa kepotong
      const textVal = String(hookData.cell.raw ?? "");
      const colStyle = colWidths[hookData.column.index as keyof typeof colWidths];
      if (colStyle && textVal.length > 0) {
        const maxTextWidth = colStyle.cellWidth - 4.2;
        doc.setFontSize(7.7);
        const measured = doc.getTextWidth(textVal);
        if (measured > maxTextWidth) {
          const ratio = maxTextWidth / measured;
          const fitted = Math.max(6.4, Number((7.7 * ratio).toFixed(2)));
          hookData.cell.styles.fontSize = fitted;
        }
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Monetra — Laporan Keuangan Pribadi | Halaman ${data.pageNumber} dari ${pageCount}`,
        marginX,
        doc.internal.pageSize.getHeight() - 7
      );
    },
  });

  const safeName =
    fileName || `Laporan-Keuangan-Monetra-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(safeName);
}

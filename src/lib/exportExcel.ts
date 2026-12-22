import * as XLSX from "xlsx";
import type { Debt, SavingsGoal, Transaction } from "@/types/monetra";
import { formatDateId, formatDateTimeTable, sanitizeSingleLine } from "@/lib/format";

export function exportTransactionsToExcel(
  transactions: Transaction[],
  summary: { income: number; expense: number; surplus: number },
  debts?: Debt[],
  savings?: SavingsGoal[]
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Transaksi
  const txRows = transactions.map((t) => ({
    Kode: t.code,
    Tanggal: formatDateTimeTable(t.transactiondate),
    Tipe: t.type === "income" ? "Masuk" : t.type === "expense" ? "Keluar" : "Transfer",
    Kategori: t.categoryname || "Lainnya",
    Dompet:
      t.type === "transfer" && t.targetWalletName
        ? `${t.walletName || ""} -> ${t.targetWalletName}`
        : t.walletName || "-",
    Nominal: t.amount,
    Catatan: sanitizeSingleLine(t.note || "-"),
    Sumber: t.source,
  }));

  const txSheet = XLSX.utils.json_to_sheet(txRows);
  txSheet["!cols"] = [
    { wch: 18 },
    { wch: 18 },
    { wch: 10 },
    { wch: 18 },
    { wch: 20 },
    { wch: 16 },
    { wch: 40 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, txSheet, "Transaksi");

  // Sheet 2: Ringkasan
  const summarySheet = XLSX.utils.json_to_sheet([
    { Keterangan: "Total Pemasukan", Nominal: summary.income },
    { Keterangan: "Total Pengeluaran", Nominal: summary.expense },
    { Keterangan: "Selisih (Surplus/Defisit)", Nominal: summary.surplus },
    { Keterangan: "Jumlah Transaksi", Nominal: transactions.length },
  ]);
  summarySheet["!cols"] = [{ wch: 28 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, "Ringkasan");

  // Optional Sheet 3: Hutang & Piutang
  if (debts && debts.length > 0) {
    const debtSheet = XLSX.utils.json_to_sheet(
      debts.map((d) => ({
        Kode: d.code,
        Jenis: d.type === "debt" ? "Hutang" : "Piutang",
        Nama: d.personname,
        Total: d.totalamount,
        Dibayar: d.paidamount,
        Sisa: Math.max(0, d.totalamount - d.paidamount),
        JatuhTempo: formatDateId(d.duedate),
        Status: d.status === "paid" ? "Lunas" : d.status === "partial" ? "Sebagian" : "Belum Lunas",
        Catatan: sanitizeSingleLine(d.note || "-"),
      }))
    );
    XLSX.utils.book_append_sheet(wb, debtSheet, "HutangPiutang");
  }

  // Optional Sheet 4: Simpanan & Dana Darurat
  if (savings && savings.length > 0) {
    const savSheet = XLSX.utils.json_to_sheet(
      savings.map((s) => ({
        Kode: s.code,
        Nama: s.name,
        Jenis: s.kind === "emergency" ? "Dana Darurat" : "Simpanan",
        Terkumpul: s.currentamount,
        Target: s.targetamount,
        ProgresPersen: Math.min(100, Math.round((s.currentamount / Math.max(1, s.targetamount)) * 100)),
        TargetTanggal: formatDateId(s.targetdate),
      }))
    );
    XLSX.utils.book_append_sheet(wb, savSheet, "Simpanan");
  }

  const filename = `Laporan-Monetra-${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function exportTransactionsToCsv(transactions: Transaction[]): void {
  const header = ["Kode", "Tanggal", "Tipe", "Kategori", "Dompet", "Nominal", "Catatan"];
  const escapeCsv = (val: string | number) => {
    const s = String(val ?? "");
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const lines = [
    header.join(","),
    ...transactions.map((t) =>
      [
        t.code,
        formatDateTimeTable(t.transactiondate),
        t.type === "income" ? "Masuk" : t.type === "expense" ? "Keluar" : "Transfer",
        t.categoryname || "Lainnya",
        t.walletName || "-",
        t.amount,
        sanitizeSingleLine(t.note || "-"),
      ]
        .map(escapeCsv)
        .join(",")
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Laporan-Monetra-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

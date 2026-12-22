import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { callGas } from "@/lib/gas";
import { handleApiError, unauthorizedResponse } from "@/lib/api-error";
import { escapeCsvCell } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return unauthorizedResponse();
  }

  try {
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get("type") || "transactions").trim().toLowerCase() === "leaderboard"
      ? "leaderboard"
      : "transactions";

    const data = await callGas<{ type: string; rows: Record<string, unknown>[] }>(
      "getExportData",
      { type },
      { skipCache: true }
    );

    const lines: string[] = [];
    if (type === "leaderboard") {
      lines.push(
        ["Kategori", "Peringkat", "No Urut", "ID Kandidat", "Nama Kandidat", "Asal Instansi", "Judul Karya", "Total Suara Sah", "Persentase (%)", "Total Dana Sah (Rp)"]
          .map(escapeCsvCell)
          .join(",")
      );
      for (const r of data.rows) {
        lines.push(
          [
            r.kategoriNama,
            r.rank,
            r.nomorUrut,
            r.id,
            r.nama,
            r.asal,
            r.judulKarya,
            r.totalVotes,
            r.percentage,
            r.totalNominal,
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
    } else {
      lines.push(
        [
          "Kode Transaksi",
          "Waktu Transaksi (WIB)",
          "Kategori",
          "ID Kandidat",
          "Nama Kandidat",
          "Nama Pendukung",
          "Anonim",
          "No WhatsApp",
          "Pesan Dukungan",
          "Jumlah Vote",
          "Harga Satuan (Rp)",
          "Total Nominal (Rp)",
          "Status",
          "Catatan Admin",
          "Waktu Verifikasi (WIB)",
          "Link Bukti Bayar",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      for (const r of data.rows) {
        lines.push(
          [
            r.kodeTransaksi,
            r.waktuTransaksi,
            r.kategoriNama,
            r.kandidatId,
            r.namaKandidat,
            r.namaVoter,
            r.isAnonim,
            r.noWhatsApp,
            r.pesanDukungan,
            r.jumlahVote,
            r.hargaSatuan,
            r.totalNominal,
            r.status,
            r.catatanAdmin,
            r.verifiedAt,
            r.buktiBayarUrl,
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
    }

    // Tambahkan UTF-8 BOM agar Excel membaca teks Indonesia & simbol tanpa berantakan
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `vination5-rekap-${type}-${stamp}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

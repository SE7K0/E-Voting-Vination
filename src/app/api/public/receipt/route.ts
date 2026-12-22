import { NextRequest, NextResponse } from "next/server";
import { callGas } from "@/lib/gas";
import { handleApiError } from "@/lib/api-error";
import type { ReceiptData } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get("code") || "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json(
        { ok: false, error: "Masukkan kode transaksi (contoh: VN5-20261222-001)." },
        { status: 400 }
      );
    }

    const data = await callGas<ReceiptData | null>("checkReceipt", { code }, { skipCache: true });
    if (!data) {
      return NextResponse.json(
        { ok: false, error: `Kode transaksi "${code}" tidak ditemukan. Periksa kembali penulisan kode struk Anda.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return handleApiError(err);
  }
}

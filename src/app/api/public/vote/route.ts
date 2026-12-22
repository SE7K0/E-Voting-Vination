import { NextRequest, NextResponse } from "next/server";
import { callGas, invalidatePublicCache } from "@/lib/gas";
import { handleApiError } from "@/lib/api-error";
import type { ReceiptData } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    const kandidatId = String(body.kandidatId || "").trim();
    const namaVoter = String(body.namaVoter || "").trim();
    const isAnonim = Boolean(body.isAnonim);
    const noWhatsApp = String(body.noWhatsApp || "").trim();
    const pesanDukungan = String(body.pesanDukungan || "").trim().slice(0, 300);
    const jumlahVote = parseInt(String(body.jumlahVote || "0"), 10);
    const buktiBase64 = String(body.buktiBase64 || "").trim();

    if (!kandidatId) {
      return NextResponse.json({ ok: false, error: "Kandidat belum dipilih." }, { status: 400 });
    }
    if (namaVoter.length < 2) {
      return NextResponse.json({ ok: false, error: "Nama pendukung minimal 2 karakter." }, { status: 400 });
    }
    const waDigits = noWhatsApp.replace(/[^0-9]/g, "");
    if (waDigits.length < 9 || waDigits.length > 16) {
      return NextResponse.json({ ok: false, error: "Nomor WhatsApp tidak valid." }, { status: 400 });
    }
    if (!Number.isFinite(jumlahVote) || jumlahVote < 1) {
      return NextResponse.json({ ok: false, error: "Jumlah suara minimal 1." }, { status: 400 });
    }
    if (!buktiBase64 || !buktiBase64.startsWith("data:image/")) {
      return NextResponse.json({ ok: false, error: "Foto bukti pembayaran wajib diunggah." }, { status: 400 });
    }
    if (buktiBase64.length > 4_500_000) {
      return NextResponse.json(
        { ok: false, error: "Ukuran foto bukti pembayaran terlalu besar. Pilih gambar lain atau perkecil ukurannya." },
        { status: 413 }
      );
    }

    const receipt = await callGas<ReceiptData>("submitVote", {
      kandidatId,
      namaVoter,
      isAnonim,
      noWhatsApp,
      pesanDukungan,
      jumlahVote,
      buktiBase64,
    });

    invalidatePublicCache();
    return NextResponse.json({ ok: true, data: receipt }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

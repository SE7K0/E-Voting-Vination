import { GoogleGenAI } from "@google/genai";
import type { ReceiptParseResult, VoiceDraftItem } from "@/types/monetra";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY || "";
  return key.length > 15 && !key.includes("YOUR_GEMINI");
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes("YOUR_GEMINI")) {
    throw new Error(
      "GEMINI_API_KEY belum diatur di file .env.local atau Vercel Environment Variables."
    );
  }
  return new GoogleGenAI({ apiKey });
}

function extractJsonBlock(rawText: string): string {
  const trimmed = (rawText || "").trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf("{");
  const firstBracket = trimmed.indexOf("[");
  if (firstBrace === -1 && firstBracket === -1) return trimmed;
  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    const lastBracket = trimmed.lastIndexOf("]");
    if (lastBracket > firstBracket) return trimmed.slice(firstBracket, lastBracket + 1);
  }
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function parseVoiceFinanceWithGemini(params: {
  transcript?: string;
  audioBase64?: string;
  audioMimeType?: string;
  walletNames: string[];
  incomeCategories: string[];
  expenseCategories: string[];
  savingsGoalNames: string[];
  todayIso: string;
}): Promise<{ transcript: string; drafts: VoiceDraftItem[] }> {
  const ai = getAiClient();
  const promptText = [
    "Anda adalah mesin pencatat keuangan pintar bernama Monetra untuk pengguna Indonesia.",
    `Tanggal & jam sekarang: ${params.todayIso}.`,
    `Daftar Dompet pengguna: ${params.walletNames.join(", ") || "Tunai, Rekening Bank, E-Wallet"}.`,
    `Kategori Pengeluaran: ${params.expenseCategories.join(", ") || "Makanan, Transportasi, Belanja, Tagihan, Kesehatan, Hiburan, Lainnya"}.`,
    `Kategori Pemasukan: ${params.incomeCategories.join(", ") || "Gaji, Uang Saku, Bonus, Usaha, Lainnya"}.`,
    `Target Simpanan/Dana Darurat yang ada: ${params.savingsGoalNames.join(", ") || "Dana Darurat"}.`,
    "",
    "Tugas Anda:",
    "1. Pahami ucapan pengguna (baik dalam bentuk teks maupun audio). Pengguna bisa menyebutkan 1 atau BEBERAPA catatan sekaligus dalam 1 kalimat.",
    "2. Ekstrak setiap catatan ke array JSON 'drafts' dengan recordKind salah satu dari:",
    "   - 'transaction': pengeluaran (expense), pemasukan (income), atau pindah dompet (transfer)",
    "   - 'debt': hutang saya ke orang lain (debtType='debt') atau piutang/orang pinjam ke saya (debtType='receivable')",
    "   - 'savings': setor (deposit) atau tarik (withdraw) ke simpanan/dana darurat",
    "   - 'calendar': pengingat jadwal/tagihan/jatuh tempo (eventType: 'bill' | 'duedate' | 'payday' | 'reminder')",
    "3. Konversi angka lisan Indonesia dengan akurat (misal '25 ribu' -> 25000, 'satu setengah juta' -> 1500000, 'goceng' -> 5000, 'ceban' -> 10000, '36,5k' -> 36500).",
    "4. Cocokkan categoryName & walletName ke daftar milik pengguna bila relevan. Jika dompet tidak disebut, isi dengan dompet pertama pengguna.",
    "5. Kembalikan HANYA JSON murni dengan struktur:",
    "{",
    '  "transcript": "teks lengkap ucapan pengguna",',
    '  "drafts": [',
    "    {",
    '      "recordKind": "transaction",',
    '      "type": "expense",',
    '      "amount": 25000,',
    '      "categoryName": "Makanan",',
    '      "walletName": "E-Wallet",',
    '      "targetWalletName": "",',
    '      "note": "Makan mie ayam",',
    '      "date": "YYYY-MM-DDTHH:mm",',
    '      "debtType": "debt",',
    '      "personName": "",',
    '      "dueDate": "YYYY-MM-DD",',
    '      "savingsGoalName": "",',
    '      "savingsAction": "deposit",',
    '      "eventTitle": "",',
    '      "eventType": "reminder"',
    "    }",
    "  ]",
    "}",
  ].join("\n");

  const contents: Array<string | { inlineData: { data: string; mimeType: string } }> = [];

  if (params.audioBase64 && params.audioMimeType) {
    contents.push({
      inlineData: {
        data: params.audioBase64,
        mimeType: params.audioMimeType,
      },
    });
    contents.push(
      `${promptText}\n\nTranskripsikan audio di atas dalam Bahasa Indonesia lalu ekstrak seluruh catatan keuangannya ke JSON.`
    );
  } else {
    contents.push(
      `${promptText}\n\nTeks ucapan pengguna:\n"${params.transcript || ""}"`
    );
  }

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents,
    config: {
      responseMimeType: "application/json",
      temperature: 0.15,
    },
  });

  const raw = response.text || "{}";
  const parsed = JSON.parse(extractJsonBlock(raw)) as {
    transcript?: string;
    drafts?: Array<Record<string, unknown>>;
  };

  const drafts: VoiceDraftItem[] = (parsed.drafts || [])
    .map((item, idx) => {
      const kind = String(item.recordKind || "transaction") as VoiceDraftItem["recordKind"];
      const amount = Math.max(0, Number(item.amount) || 0);
      return {
        draftId: `draft-${Date.now()}-${idx}`,
        recordKind: ["transaction", "debt", "savings", "calendar"].includes(kind)
          ? kind
          : "transaction",
        type: (["income", "expense", "transfer"].includes(String(item.type))
          ? String(item.type)
          : "expense") as VoiceDraftItem["type"],
        amount,
        categoryName: String(item.categoryName || "Lainnya"),
        walletName: String(item.walletName || params.walletNames[0] || "Tunai"),
        targetWalletName: String(item.targetWalletName || ""),
        note: String(item.note || item.eventTitle || "").trim(),
        date: String(item.date || params.todayIso.slice(0, 16)),
        debtType: (item.debtType === "receivable" ? "receivable" : "debt") as
          | "debt"
          | "receivable",
        personName: String(item.personName || "").trim(),
        dueDate: String(item.dueDate || "").trim(),
        savingsGoalName: String(item.savingsGoalName || "").trim(),
        savingsAction: (item.savingsAction === "withdraw" ? "withdraw" : "deposit") as
          | "deposit"
          | "withdraw",
        eventTitle: String(item.eventTitle || item.note || "").trim(),
        eventType: (["bill", "duedate", "payday", "reminder"].includes(
          String(item.eventType)
        )
          ? String(item.eventType)
          : "reminder") as VoiceDraftItem["eventType"],
      };
    })
    .filter((d) => d.recordKind === "calendar" || d.amount > 0);

  return {
    transcript: String(parsed.transcript || params.transcript || "").trim(),
    drafts,
  };
}

export async function parseReceiptImageWithGemini(params: {
  imageBase64: string;
  mimeType: string;
  expenseCategories: string[];
  todayIso: string;
}): Promise<ReceiptParseResult> {
  const ai = getAiClient();
  const prompt = [
    "Anda adalah pembaca struk belanja (Receipt OCR AI) untuk aplikasi keuangan Monetra (Indonesia).",
    `Tanggal & jam hari ini (fallback jika struk tidak memuat tanggal): ${params.todayIso}.`,
    `Pilih kategori pengeluaran PALING COCOK dari daftar ini: ${params.expenseCategories.join(", ") || "Makanan, Transportasi, Belanja, Tagihan, Kesehatan, Hiburan, Lainnya"}.`,
    "",
    "Baca gambar struk/nota ini secara teliti:",
    "- Ambil nama toko/merchant.",
    "- Ambil TOTAL AKHIR yang dibayarkan (grand total / total bayar setelah diskon & pajak, BUKAN uang kembalian atau uang tunai yang diserahkan).",
    "- Ambil tanggal & jam transaksi bila tertera (format YYYY-MM-DDTHH:mm).",
    "- Buat ringkasan catatan singkat (maks 65 karakter, 1 baris) berisi nama toko & item utama agar rapi saat dicetak ke PDF 1 baris.",
    "- Daftar item belanja yang terbaca (nama & harga).",
    "",
    "Kembalikan HANYA JSON murni:",
    "{",
    '  "merchant": "Nama Toko",',
    '  "date": "YYYY-MM-DDTHH:mm",',
    '  "totalAmount": 45000,',
    '  "suggestedCategory": "Makanan",',
    '  "note": "Alfamart - air mineral, roti, kopi",',
    '  "items": [{"name": "Air Mineral", "price": 5000}],',
    '  "confidenceNote": "Struk terbaca jelas"',
    "}",
  ].join("\n");

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: [
      {
        inlineData: {
          data: params.imageBase64,
          mimeType: params.mimeType,
        },
      },
      prompt,
    ],
    config: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  });

  const raw = response.text || "{}";
  const parsed = JSON.parse(extractJsonBlock(raw)) as Partial<ReceiptParseResult>;
  const items = Array.isArray(parsed.items)
    ? parsed.items.map((it) => ({
        name: String(it?.name || "Item").trim(),
        price: Math.max(0, Number(it?.price) || 0),
      }))
    : [];

  return {
    merchant: String(parsed.merchant || "Merchant").trim(),
    date: String(parsed.date || params.todayIso.slice(0, 16)),
    totalAmount: Math.max(0, Number(parsed.totalAmount) || 0),
    suggestedCategory: String(parsed.suggestedCategory || "Belanja").trim(),
    note: String(parsed.note || parsed.merchant || "Belanja struk").trim(),
    items,
    confidenceNote: String(parsed.confidenceNote || "Struk berhasil dipindai AI"),
  };
}

export async function askMonetraAssistant(params: {
  question: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  financialContext: string;
}): Promise<string> {
  const ai = getAiClient();
  const systemPrompt = [
    "Anda adalah Monetra AI, asisten keuangan pribadi yang ramah, jujur, lugas, dan berbasis data nyata milik pengguna.",
    "Aturan wajib:",
    "1. Jawab dalam Bahasa Indonesia yang santai namun rapi dan mudah dibaca (gunakan poin-poin singkat jika relevan).",
    "2. SELALU gunakan angka nyata dari RINGKASAN DATA KEUANGAN PENGGUNA di bawah. Jangan pernah mengarang angka yang tidak ada di data.",
    "3. Jika data masih kosong, katakan jujur bahwa belum ada catatan di periode tersebut dan sarankan cara cepat mencatat (via Mikrofon atau Scan Struk).",
    "4. Berikan saran praktis dan realistis terkait penghematan, dana darurat, prioritas pelunasan hutang, dan kepatuhan anggaran.",
    "",
    "=== RINGKASAN DATA KEUANGAN PENGGUNA SAAT INI ===",
    params.financialContext,
  ].join("\n");

  const transcriptHistory = params.history
    .slice(-8)
    .map((m) => `${m.role === "user" ? "Pengguna" : "Monetra AI"}: ${m.content}`)
    .join("\n");

  const fullPrompt = transcriptHistory
    ? `${systemPrompt}\n\n=== RIWAYAT OBROLAN ===\n${transcriptHistory}\n\nPengguna: ${params.question}\nMonetra AI:`
    : `${systemPrompt}\n\nPengguna: ${params.question}\nMonetra AI:`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: fullPrompt,
    config: {
      temperature: 0.4,
    },
  });

  return (
    response.text?.trim() ||
    "Maaf, saya belum bisa menyusun jawaban saat ini. Coba ulangi pertanyaan Anda sebentar lagi."
  );
}

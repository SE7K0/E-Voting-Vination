"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import type { Category, SavingsGoal, VoiceDraftItem, Wallet } from "@/types/monetra";
import { getLocalDateTimeInputValue, parseNumericInput } from "@/lib/format";

interface VoiceCaptureModalProps {
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  savingsGoals: SavingsGoal[];
  onSaved: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceCaptureModal({
  open,
  onClose,
  wallets,
  categories,
  savingsGoals,
  onSaved,
}: VoiceCaptureModalProps) {
  const { showToast } = useToast();

  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<VoiceDraftItem[]>([]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finalTranscriptRef = useRef("");

  const stopStreamsAndTimers = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    if (!open) {
      stopStreamsAndTimers();
      setIsRecording(false);
      setSeconds(0);
      setTranscript("");
      setInterimText("");
      setDrafts([]);
      finalTranscriptRef.current = "";
    }
  }, [open]);

  const startRecording = async () => {
    setDrafts([]);
    setTranscript("");
    setInterimText("");
    finalTranscriptRef.current = "";
    audioChunksRef.current = [];
    setSeconds(0);

    try {
      // 1. Start MediaRecorder for reliable audio fallback (also triggers mic permission)
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
        };
        recorder.start(250);
        mediaRecorderRef.current = recorder;
      }

      // 2. Also start browser Web Speech API (id-ID) for instant live text preview
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechCtor) {
        const rec = new SpeechCtor();
        rec.lang = "id-ID";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event) => {
          let finalStr = "";
          let interimStr = "";
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              finalStr += res[0].transcript + " ";
            } else {
              interimStr += res[0].transcript;
            }
          }
          finalTranscriptRef.current = finalStr.trim();
          setTranscript(finalStr.trim());
          setInterimText(interimStr.trim());
        };
        rec.onerror = () => {
          // MediaRecorder audio fallback still captures everything cleanly
        };
        rec.start();
        recognitionRef.current = rec;
      }

      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      showToast(
        "Akses mikrofon ditolak atau tidak tersedia. Pastikan izin mikrofon browser aktif (HTTPS / localhost).",
        "error"
      );
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || "");
        const commaIdx = result.indexOf(",");
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error("Gagal membaca rekaman suara."));
      reader.readAsDataURL(blob);
    });

  const analyzeWithAi = async (overrideText?: string, audioBlob?: Blob) => {
    const cleanText = (overrideText ?? `${transcript} ${interimText}`).trim();
    if (!cleanText && !audioBlob) {
      showToast("Belum ada ucapan yang tertangkap. Coba bicara lebih dekat ke mikrofon.", "warning");
      return;
    }

    setAnalyzing(true);
    try {
      const payload: Record<string, string> = {
        clientNow: getLocalDateTimeInputValue(),
      };
      if (cleanText) {
        payload.transcript = cleanText;
      } else if (audioBlob) {
        payload.audioBase64 = await blobToBase64(audioBlob);
        payload.audioMimeType = audioBlob.type || "audio/webm";
      }

      const res = await fetch("/api/ai/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menganalisis suara.");

      if (json.transcript) setTranscript(json.transcript);
      const parsedDrafts: VoiceDraftItem[] = json.drafts || [];
      setDrafts(parsedDrafts);
      if (parsedDrafts.length === 0) {
        showToast(
          "AI tidak menemukan nominal atau agenda dari ucapan tersebut. Coba sebutkan nominal dengan jelas.",
          "warning"
        );
      } else {
        showToast(
          `${parsedDrafts.length} draf catatan berhasil ditangkap! Cek lalu klik Simpan.`,
          "success"
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memproses suara.", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const stopRecordingAndAnalyze = () => {
    setIsRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      const prevOnStop = recorder.onstop;
      recorder.onstop = (ev) => {
        if (typeof prevOnStop === "function") prevOnStop.call(recorder, ev);
        const combinedText = `${finalTranscriptRef.current} ${interimText}`.trim();
        const audioBlob =
          audioChunksRef.current.length > 0
            ? new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" })
            : undefined;
        setInterimText("");
        void analyzeWithAi(combinedText, audioBlob);
      };
      recorder.stop();
    } else {
      const combinedText = `${finalTranscriptRef.current} ${interimText}`.trim();
      setInterimText("");
      void analyzeWithAi(combinedText);
    }
  };

  const updateDraft = (draftId: string, patch: Partial<VoiceDraftItem>) => {
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? { ...d, ...patch } : d))
    );
  };

  const removeDraft = (draftId: string) => {
    setDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
  };

  const resolveWalletId = (name?: string): string => {
    if (!wallets.length) return "";
    if (!name) return wallets[0].id;
    const lower = name.toLowerCase();
    const found = wallets.find(
      (w) =>
        w.name.toLowerCase() === lower ||
        w.name.toLowerCase().includes(lower) ||
        lower.includes(w.name.toLowerCase())
    );
    return found?.id || wallets[0].id;
  };

  const resolveCategory = (name: string | undefined, txType: "income" | "expense") => {
    const pool = categories.filter((c) => c.type === txType);
    if (!pool.length) return { id: null, name: name || "Lainnya" };
    const lower = (name || "").toLowerCase();
    const found = pool.find(
      (c) =>
        c.name.toLowerCase() === lower ||
        c.name.toLowerCase().includes(lower) ||
        lower.includes(c.name.toLowerCase())
    );
    if (found) return { id: found.id, name: found.name };
    const fallback = pool.find((c) => c.name.toLowerCase() === "lainnya") || pool[0];
    return { id: fallback.id, name: fallback.name };
  };

  const handleConfirmSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (drafts.length === 0) return;

    setSaving(true);
    try {
      const txItems: Array<Record<string, unknown>> = [];

      for (const item of drafts) {
        if (item.recordKind === "transaction") {
          const txType = item.type || "expense";
          const wId = resolveWalletId(item.walletName);
          const targetId =
            txType === "transfer"
              ? resolveWalletId(item.targetWalletName)
              : null;
          const cat =
            txType === "transfer"
              ? { id: null, name: "Transfer Dompet" }
              : resolveCategory(item.categoryName, txType);

          txItems.push({
            type: txType,
            amount: parseNumericInput(item.amount),
            walletid: wId,
            targetwalletid: targetId && targetId !== wId ? targetId : null,
            categoryid: cat.id,
            categoryname: cat.name,
            note: item.note || "",
            source: "voice",
            transactiondate: item.date
              ? new Date(item.date).toISOString()
              : new Date().toISOString(),
          });
        } else if (item.recordKind === "debt") {
          const res = await fetch("/api/debts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: item.debtType === "receivable" ? "receivable" : "debt",
              personname: item.personName || "Pihak Lain",
              totalamount: parseNumericInput(item.amount),
              duedate: item.dueDate || null,
              note: item.note || "",
            }),
          });
          if (!res.ok) {
            const j = await res.json();
            throw new Error(j.error || "Gagal menyimpan hutang/piutang.");
          }
        } else if (item.recordKind === "savings") {
          const goalMatch = savingsGoals.find((g) =>
            g.name.toLowerCase().includes((item.savingsGoalName || "").toLowerCase())
          );
          if (goalMatch) {
            const res = await fetch(`/api/savings/${goalMatch.id}/transact`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: item.savingsAction === "withdraw" ? "withdraw" : "deposit",
                amount: parseNumericInput(item.amount),
                walletid: resolveWalletId(item.walletName),
                syncWallet: true,
                note: item.note || "Dicatat lewat suara",
              }),
            });
            if (!res.ok) {
              const j = await res.json();
              throw new Error(j.error || "Gagal memproses simpanan.");
            }
          } else {
            const res = await fetch("/api/savings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: item.savingsGoalName || "Dana Darurat",
                kind: (item.savingsGoalName || "").toLowerCase().includes("darurat")
                  ? "emergency"
                  : "savings",
                targetamount: Math.max(parseNumericInput(item.amount) * 5, 1_000_000),
                currentamount: parseNumericInput(item.amount),
              }),
            });
            if (!res.ok) {
              const j = await res.json();
              throw new Error(j.error || "Gagal membuat simpanan.");
            }
          }
        } else if (item.recordKind === "calendar") {
          const res = await fetch("/api/calendar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: item.eventTitle || item.note || "Pengingat Keuangan",
              eventdate: (item.dueDate || item.date || new Date().toISOString()).slice(0, 10),
              eventtype: item.eventType || "reminder",
              amount: item.amount > 0 ? item.amount : null,
              note: item.note || "",
            }),
          });
          if (!res.ok) {
            const j = await res.json();
            throw new Error(j.error || "Gagal menyimpan agenda kalender.");
          }
        }
      }

      if (txItems.length > 0) {
        const res = await fetch("/api/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: txItems }),
        });
        if (!res.ok) {
          const j = await res.json();
          throw new Error(j.error || "Gagal menyimpan transaksi suara.");
        }
      }

      showToast(`${drafts.length} catatan dari suara berhasil disimpan!`, "success");
      onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan draf.", "error");
    } finally {
      setSaving(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Keuangan via Mikrofon"
      subtitle="Bicara santai seperti telepon — bisa sebut beberapa transaksi sekaligus"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Voice Recorder Stage */}
        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/80 p-5 text-center">
          <div className="relative inline-flex items-center justify-center">
            {isRecording && (
              <span className="voice-pulse-ring absolute w-24 h-24 rounded-full bg-rose-400/40 pointer-events-none" />
            )}
            <button
              type="button"
              disabled={analyzing}
              onClick={isRecording ? stopRecordingAndAnalyze : startRecording}
              className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center shadow-lg cursor-pointer ${
                isRecording
                  ? "bg-rose-600 hover:bg-rose-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
              aria-label={isRecording ? "Selesai bicara" : "Mulai rekam suara"}
            >
              {analyzing ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : isRecording ? (
                <Square className="w-7 h-7 fill-current" />
              ) : (
                <Mic className="w-8 h-8" />
              )}
            </button>
          </div>

          <p className="mt-3 text-sm font-bold text-slate-900">
            {analyzing
              ? "AI sedang menyusun draf catatan Anda..."
              : isRecording
              ? `Sedang mendengarkan... ${formatTimer(seconds)}`
              : "Tekan mikrofon & langsung bicara"}
          </p>
          <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
            Contoh:{" "}
            <span className="italic">
              &ldquo;Tadi beli kopi 25 ribu pakai e-wallet, isi bensin 30 ribu tunai, sama Raka
              pinjam 100 ribu jatuh tempo tanggal 28&rdquo;
            </span>
          </p>

          {(transcript || interimText) && (
            <div className="mt-3 rounded-xl bg-white/90 border border-emerald-200 p-3 text-left">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 mb-1">
                <Volume2 className="w-3.5 h-3.5" />
                <span>Tangkapan Suara</span>
              </div>
              <textarea
                rows={2}
                value={isRecording ? `${transcript} ${interimText}`.trim() : transcript}
                onChange={(e) => setTranscript(e.target.value)}
                disabled={isRecording}
                className="w-full text-xs sm:text-sm text-slate-800 bg-transparent resize-none focus:outline-none"
              />
              {!isRecording && !analyzing && (
                <button
                  type="button"
                  onClick={() => void analyzeWithAi(transcript)}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Analisis Ulang Teks Ini</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Kartu Konfirmasi 1 Klik */}
        {drafts.length > 0 && (
          <form onSubmit={handleConfirmSaveAll} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                Konfirmasi Draf ({drafts.length} catatan terdeteksi)
              </h3>
              <span className="text-[11px] text-slate-500">Bisa diedit sebelum simpan</span>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {drafts.map((item) => (
                <div
                  key={item.draftId}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                        item.recordKind === "transaction"
                          ? item.type === "income"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.type === "transfer"
                            ? "bg-sky-100 text-sky-800"
                            : "bg-rose-100 text-rose-800"
                          : item.recordKind === "debt"
                          ? "bg-amber-100 text-amber-800"
                          : item.recordKind === "savings"
                          ? "bg-teal-100 text-teal-800"
                          : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {item.recordKind === "transaction"
                        ? item.type === "income"
                          ? "Pemasukan"
                          : item.type === "transfer"
                          ? "Transfer"
                          : "Pengeluaran"
                        : item.recordKind === "debt"
                        ? item.debtType === "receivable"
                          ? "Piutang"
                          : "Hutang"
                        : item.recordKind === "savings"
                        ? "Simpanan"
                        : "Agenda Kalender"}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeDraft(item.draftId)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label="Hapus draf"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500">Nominal (Rp)</label>
                      <input
                        type="number"
                        value={item.amount}
                        onChange={(e) =>
                          updateDraft(item.draftId, { amount: parseNumericInput(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                      />
                    </div>

                    {item.recordKind === "transaction" && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Dompet</label>
                        <select
                          value={item.walletName || wallets[0]?.name || ""}
                          onChange={(e) =>
                            updateDraft(item.draftId, { walletName: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        >
                          {wallets.map((w) => (
                            <option key={w.id} value={w.name}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {item.recordKind === "debt" && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Nama Pihak</label>
                        <input
                          type="text"
                          value={item.personName || ""}
                          onChange={(e) =>
                            updateDraft(item.draftId, { personName: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    )}

                    {item.recordKind === "calendar" && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Tanggal</label>
                        <input
                          type="date"
                          value={(item.dueDate || item.date || "").slice(0, 10)}
                          onChange={(e) =>
                            updateDraft(item.draftId, { dueDate: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {item.recordKind === "transaction" && item.type !== "transfer" && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500">Kategori</label>
                        <select
                          value={item.categoryName || "Lainnya"}
                          onChange={(e) =>
                            updateDraft(item.draftId, { categoryName: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        >
                          {categories
                            .filter(
                              (c) => c.type === (item.type === "income" ? "income" : "expense")
                            )
                            .map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                    <div className={item.recordKind === "transaction" ? "" : "sm:col-span-2"}>
                      <label className="text-[10px] font-bold text-slate-500">Catatan</label>
                      <input
                        type="text"
                        value={item.note}
                        onChange={(e) => updateDraft(item.draftId, { note: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Simpan Semua ({drafts.length})</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}

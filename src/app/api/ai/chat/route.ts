import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { askMonetraAssistant } from "@/lib/gemini";
import { formatDateId, formatRupiah, getCurrentMonthKey } from "@/lib/format";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const body = await request.json();

    const question = String(body.question || "").trim();
    const history = Array.isArray(body.history)
      ? body.history.map((m: { role?: string; content?: string }) => ({
          role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
          content: String(m.content || ""),
        }))
      : [];

    if (!question) {
      return NextResponse.json({ error: "Pertanyaan tidak boleh kosong." }, { status: 400 });
    }

    const now = new Date();
    const monthKey = getCurrentMonthKey();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    const [walletsRes, txRes, debtsRes, savingsRes, budgetsRes, catRes, calRes] =
      await Promise.all([
        supabase.from("wallets").select("name, type, balance").eq("userid", user.id),
        supabase
          .from("transactions")
          .select("type, amount, categoryname, note, transactiondate")
          .eq("userid", user.id)
          .gte("transactiondate", monthStart)
          .order("transactiondate", { ascending: false })
          .limit(150),
        supabase
          .from("debts")
          .select("type, personname, totalamount, paidamount, duedate, status, note")
          .eq("userid", user.id)
          .neq("status", "paid"),
        supabase
          .from("savingsgoals")
          .select("name, kind, targetamount, currentamount, targetdate")
          .eq("userid", user.id),
        supabase
          .from("budgets")
          .select("categoryid, limitamount")
          .eq("userid", user.id)
          .eq("monthkey", monthKey),
        supabase.from("categories").select("id, name").eq("userid", user.id),
        supabase
          .from("calendarevents")
          .select("title, eventdate, eventtype, amount")
          .eq("userid", user.id)
          .eq("iscompleted", false)
          .order("eventdate", { ascending: true })
          .limit(15),
      ]);

    const wallets = walletsRes.data || [];
    const totalBalance = wallets.reduce((s, w) => s + Number(w.balance || 0), 0);

    let monthIncome = 0;
    let monthExpense = 0;
    const catTotals = new Map<string, number>();

    for (const tx of txRes.data || []) {
      const amt = Number(tx.amount || 0);
      if (tx.type === "income") monthIncome += amt;
      else if (tx.type === "expense") {
        monthExpense += amt;
        const cname = tx.categoryname || "Lainnya";
        catTotals.set(cname, (catTotals.get(cname) || 0) + amt);
      }
    }

    const topCategories = Array.from(catTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, val]) => `- ${name}: ${formatRupiah(val)}`)
      .join("\n");

    const catNameMap = new Map((catRes.data || []).map((c) => [c.id, c.name]));

    const walletLines = wallets
      .map((w) => `- ${w.name} (${w.type}): ${formatRupiah(Number(w.balance || 0))}`)
      .join("\n");

    const debtLines = (debtsRes.data || [])
      .map((d) => {
        const rem = Math.max(0, Number(d.totalamount || 0) - Number(d.paidamount || 0));
        return `- [${d.type === "debt" ? "HUTANG" : "PIUTANG"}] ${d.personname}: sisa ${formatRupiah(rem)} dari ${formatRupiah(Number(d.totalamount || 0))}, jatuh tempo: ${d.duedate ? formatDateId(d.duedate) : "tidak diset"} (${d.note || "-"})`;
      })
      .join("\n");

    const savingsLines = (savingsRes.data || [])
      .map((s) => {
        const pct = Math.min(
          100,
          Math.round((Number(s.currentamount || 0) / Math.max(1, Number(s.targetamount || 1))) * 100)
        );
        return `- [${s.kind === "emergency" ? "DANA DARURAT" : "SIMPANAN"}] ${s.name}: terkumpul ${formatRupiah(Number(s.currentamount || 0))} / target ${formatRupiah(Number(s.targetamount || 0))} (${pct}%)`;
      })
      .join("\n");

    const budgetLines = (budgetsRes.data || [])
      .map((b) => {
        const cname = catNameMap.get(b.categoryid) || "Kategori";
        const spent = catTotals.get(cname) || 0;
        const limit = Number(b.limitamount || 0);
        const pct = Math.round((spent / Math.max(1, limit)) * 100);
        return `- ${cname}: terpakai ${formatRupiah(spent)} / batas ${formatRupiah(limit)} (${pct}%)`;
      })
      .join("\n");

    const calLines = (calRes.data || [])
      .map(
        (ev) =>
          `- ${formatDateId(ev.eventdate)}: ${ev.title} (${ev.eventtype})${
            ev.amount ? ` ~ ${formatRupiah(Number(ev.amount))}` : ""
          }`
      )
      .join("\n");

    const recentTxLines = (txRes.data || [])
      .slice(0, 12)
      .map(
        (t) =>
          `- ${t.transactiondate.slice(0, 10)} | ${t.type} | ${t.categoryname} | ${formatRupiah(Number(t.amount || 0))} | ${t.note || "-"}`
      )
      .join("\n");

    const financialContext = [
      `Periode Bulan Aktif: ${monthKey}`,
      `Total Saldo Semua Dompet: ${formatRupiah(totalBalance)}`,
      `Pemasukan Bulan Ini: ${formatRupiah(monthIncome)}`,
      `Pengeluaran Bulan Ini: ${formatRupiah(monthExpense)}`,
      `Selisih (Surplus/Defisit) Bulan Ini: ${formatRupiah(monthIncome - monthExpense)}`,
      "",
      "Daftar Dompet:",
      walletLines || "- Belum ada dompet",
      "",
      "Pengeluaran Terbesar Bulan Ini per Kategori:",
      topCategories || "- Belum ada pengeluaran bulan ini",
      "",
      "Status Anggaran (Budget) Bulan Ini:",
      budgetLines || "- Belum ada anggaran diatur",
      "",
      "Hutang & Piutang Aktif (Belum Lunas):",
      debtLines || "- Tidak ada hutang/piutang aktif",
      "",
      "Simpanan & Dana Darurat:",
      savingsLines || "- Belum ada target simpanan/dana darurat",
      "",
      "Agenda Kalender Mendatang:",
      calLines || "- Tidak ada agenda mendatang",
      "",
      "12 Transaksi Terbaru Bulan Ini:",
      recentTxLines || "- Belum ada transaksi bulan ini",
    ].join("\n");

    const answer = await askMonetraAssistant({
      question,
      history,
      financialContext,
    });

    return NextResponse.json({ answer });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal menghubungi Monetra AI.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

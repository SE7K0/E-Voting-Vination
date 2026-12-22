import { NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { ensureUserDefaults } from "@/lib/bootstrap";
import { getCurrentMonthKey, getDaysDiffFromToday } from "@/lib/format";
import type { DashboardSummary, UpcomingReminder } from "@/types/monetra";

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export async function GET() {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const { supabase, user } = auth;
    await ensureUserDefaults(supabase, user.id);

    const now = new Date();
    const monthKey = getCurrentMonthKey();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      walletsRes,
      categoriesRes,
      txRes,
      debtsRes,
      savingsRes,
      budgetsRes,
      calendarRes,
    ] = await Promise.all([
      supabase.from("wallets").select("*").eq("userid", user.id).order("createdat", { ascending: true }),
      supabase.from("categories").select("*").eq("userid", user.id),
      supabase
        .from("transactions")
        .select("*")
        .eq("userid", user.id)
        .gte("transactiondate", sixMonthsAgo.toISOString())
        .order("transactiondate", { ascending: false }),
      supabase.from("debts").select("*").eq("userid", user.id).neq("status", "paid"),
      supabase.from("savingsgoals").select("*").eq("userid", user.id),
      supabase.from("budgets").select("*").eq("userid", user.id).eq("monthkey", monthKey),
      supabase
        .from("calendarevents")
        .select("*")
        .eq("userid", user.id)
        .eq("iscompleted", false)
        .order("eventdate", { ascending: true })
        .limit(20),
    ]);

    const wallets = (walletsRes.data || []).map((w) => ({
      ...w,
      balance: Number(w.balance || 0),
    }));
    const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
    const catMap = new Map(
      (categoriesRes.data || []).map((c) => [c.id, { name: c.name, color: c.color }])
    );

    const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

    const allTx = (txRes.data || []).map((t) => ({
      ...t,
      amount: Number(t.amount || 0),
      walletName: walletMap.get(t.walletid) || "Dompet",
      targetWalletName: t.targetwalletid ? walletMap.get(t.targetwalletid) || "Dompet" : undefined,
    }));

    const currYear = now.getFullYear();
    const currMonth = now.getMonth();

    let monthlyIncome = 0;
    let monthlyExpense = 0;
    const expenseByCatId = new Map<string, number>();
    const expenseByCatName = new Map<string, { value: number; color: string }>();

    // Prepare 6-month trend buckets
    const trendBuckets: Array<{ year: number; month: number; label: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(currYear, currMonth - i, 1);
      trendBuckets.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: SHORT_MONTHS[d.getMonth()],
        income: 0,
        expense: 0,
      });
    }

    for (const tx of allTx) {
      if (tx.type === "transfer") continue;
      const d = new Date(tx.transactiondate);
      const y = d.getFullYear();
      const m = d.getMonth();

      const bucket = trendBuckets.find((b) => b.year === y && b.month === m);
      if (bucket) {
        if (tx.type === "income") bucket.income += tx.amount;
        if (tx.type === "expense") bucket.expense += tx.amount;
      }

      if (y === currYear && m === currMonth) {
        if (tx.type === "income") {
          monthlyIncome += tx.amount;
        } else if (tx.type === "expense") {
          monthlyExpense += tx.amount;
          if (tx.categoryid) {
            expenseByCatId.set(tx.categoryid, (expenseByCatId.get(tx.categoryid) || 0) + tx.amount);
          }
          const catInfo = tx.categoryid ? catMap.get(tx.categoryid) : undefined;
          const catName = catInfo?.name || tx.categoryname || "Lainnya";
          const color = catInfo?.color || "#0D9488";
          const prev = expenseByCatName.get(catName);
          expenseByCatName.set(catName, {
            value: (prev?.value || 0) + tx.amount,
            color,
          });
        }
      }
    }

    // Debts & Receivables remaining + due reminders
    let totalDebtRemaining = 0;
    let totalReceivableRemaining = 0;
    const reminders: UpcomingReminder[] = [];

    for (const d of debtsRes.data || []) {
      const rem = Math.max(0, Number(d.totalamount || 0) - Number(d.paidamount || 0));
      if (d.type === "debt") totalDebtRemaining += rem;
      else totalReceivableRemaining += rem;

      if (d.duedate) {
        const diff = getDaysDiffFromToday(d.duedate);
        if (diff <= 14) {
          reminders.push({
            id: `debt-${d.id}`,
            source: "debt",
            title: `${d.type === "debt" ? "Bayar Hutang" : "Tagih Piutang"}: ${d.personname}`,
            date: d.duedate,
            amount: rem,
            kind: d.type === "debt" ? "Hutang" : "Piutang",
            isOverdue: diff < 0,
            daysDiff: diff,
          });
        }
      }
    }

    for (const ev of calendarRes.data || []) {
      const diff = getDaysDiffFromToday(ev.eventdate);
      if (diff <= 14) {
        reminders.push({
          id: `cal-${ev.id}`,
          source: "calendar",
          title: ev.title,
          date: ev.eventdate,
          amount: ev.amount !== null ? Number(ev.amount) : null,
          kind:
            ev.eventtype === "bill"
              ? "Tagihan"
              : ev.eventtype === "duedate"
              ? "Jatuh Tempo"
              : ev.eventtype === "payday"
              ? "Gajian"
              : "Pengingat",
          isOverdue: diff < 0,
          daysDiff: diff,
        });
      }
    }

    reminders.sort((a, b) => a.daysDiff - b.daysDiff);

    // Savings & Emergency fund
    let totalEmergencyFund = 0;
    let totalEmergencyTarget = 0;
    let totalSavingsFund = 0;
    for (const s of savingsRes.data || []) {
      const curr = Number(s.currentamount || 0);
      const target = Number(s.targetamount || 0);
      if (s.kind === "emergency") {
        totalEmergencyFund += curr;
        totalEmergencyTarget += target;
      } else {
        totalSavingsFund += curr;
      }
    }

    // Budget alerts
    const budgetAlerts: DashboardSummary["budgetAlerts"] = [];
    for (const b of budgetsRes.data || []) {
      const limit = Number(b.limitamount || 0);
      if (limit <= 0) continue;
      const spent = expenseByCatId.get(b.categoryid) || 0;
      const percent = Math.round((spent / limit) * 100);
      if (percent >= 75) {
        budgetAlerts.push({
          categoryId: b.categoryid,
          categoryName: catMap.get(b.categoryid)?.name || "Kategori",
          spent,
          limit,
          percent,
          status: percent >= 100 ? "exceeded" : "warning",
        });
      }
    }
    budgetAlerts.sort((a, b) => b.percent - a.percent);

    const summary: DashboardSummary = {
      totalBalance,
      monthlyIncome,
      monthlyExpense,
      monthlySurplus: monthlyIncome - monthlyExpense,
      totalDebtRemaining,
      totalReceivableRemaining,
      totalEmergencyFund,
      totalEmergencyTarget,
      totalSavingsFund,
      wallets,
      recentTransactions: allTx.slice(0, 6),
      upcomingReminders: reminders.slice(0, 8),
      budgetAlerts,
      monthlyTrend: trendBuckets.map((b) => ({
        label: b.label,
        income: b.income,
        expense: b.expense,
      })),
      expenseByCategory: Array.from(expenseByCatName.entries())
        .map(([name, info]) => ({ name, value: info.value, color: info.color }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6),
    };

    return NextResponse.json(summary);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal memuat ringkasan beranda.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

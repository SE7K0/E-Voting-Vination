import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { adjustWalletBalance, generateSequentialCode } from "@/lib/bootstrap";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const { id } = await context.params;
    const body = await request.json();

    const amount = Number(body.amount || 0);
    const walletid = body.walletid ? String(body.walletid) : null;
    const syncWallet = Boolean(body.syncWallet && walletid);
    const note = String(body.note || "").trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Nominal pembayaran harus lebih dari 0." }, { status: 400 });
    }

    const { data: debt, error: debtErr } = await supabase
      .from("debts")
      .select("*")
      .eq("id", id)
      .eq("userid", user.id)
      .single();

    if (debtErr || !debt) {
      return NextResponse.json({ error: "Data hutang/piutang tidak ditemukan." }, { status: 404 });
    }

    const total = Number(debt.totalamount || 0);
    const paid = Number(debt.paidamount || 0);
    const remaining = Math.max(0, total - paid);

    if (amount > remaining + 0.01) {
      return NextResponse.json(
        { error: `Nominal melebihi sisa tagihan (Rp${Math.round(remaining).toLocaleString("id-ID")}).` },
        { status: 400 }
      );
    }

    const { data: payment, error: payErr } = await supabase
      .from("debtpayments")
      .insert({
        userid: user.id,
        debtid: id,
        walletid: syncWallet ? walletid : null,
        amount,
        paymentdate: new Date().toISOString(),
        note: note || `Pembayaran ${debt.type === "debt" ? "hutang" : "piutang"} ${debt.personname}`,
      })
      .select("*")
      .single();

    if (payErr || !payment) {
      return NextResponse.json({ error: payErr?.message || "Gagal menyimpan cicilan." }, { status: 500 });
    }

    const nextPaid = Math.min(total, paid + amount);
    const nextStatus = nextPaid >= total ? "paid" : "partial";

    const { data: updatedDebt, error: updErr } = await supabase
      .from("debts")
      .update({ paidamount: nextPaid, status: nextStatus })
      .eq("id", id)
      .eq("userid", user.id)
      .select("*")
      .single();

    if (updErr || !updatedDebt) {
      return NextResponse.json({ error: updErr?.message || "Gagal memperbarui status hutang." }, { status: 500 });
    }

    // Optionally sync with wallet & record transaction
    if (syncWallet && walletid) {
      const txType = debt.type === "debt" ? "expense" : "income";
      const delta = debt.type === "debt" ? -amount : amount;
      const txCode = await generateSequentialCode(supabase, "TRX");

      await supabase.from("transactions").insert({
        userid: user.id,
        code: txCode,
        type: txType,
        amount,
        categoryid: null,
        categoryname: debt.type === "debt" ? "Bayar Hutang" : "Terima Piutang",
        walletid,
        targetwalletid: null,
        note: note || `${debt.type === "debt" ? "Bayar hutang ke" : "Terima piutang dari"} ${debt.personname}`,
        source: "system",
        transactiondate: new Date().toISOString(),
      });

      await adjustWalletBalance(supabase, user.id, walletid, delta);
    }

    return NextResponse.json({
      debt: {
        ...updatedDebt,
        totalamount: Number(updatedDebt.totalamount || 0),
        paidamount: Number(updatedDebt.paidamount || 0),
      },
      payment: { ...payment, amount: Number(payment.amount || 0) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mencatat pembayaran." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { adjustWalletBalance } from "@/lib/bootstrap";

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

    const type = body.type === "withdraw" ? "withdraw" : "deposit";
    const amount = Number(body.amount || 0);
    const walletid = body.walletid ? String(body.walletid) : null;
    const syncWallet = Boolean(body.syncWallet && walletid);
    const note = String(body.note || "").trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Nominal harus lebih dari 0." }, { status: 400 });
    }

    const { data: goal, error: goalErr } = await supabase
      .from("savingsgoals")
      .select("*")
      .eq("id", id)
      .eq("userid", user.id)
      .single();

    if (goalErr || !goal) {
      return NextResponse.json({ error: "Target simpanan tidak ditemukan." }, { status: 404 });
    }

    const current = Number(goal.currentamount || 0);
    if (type === "withdraw" && amount > current) {
      return NextResponse.json(
        { error: "Nominal penarikan melebihi saldo simpanan yang tersedia." },
        { status: 400 }
      );
    }

    const nextAmount = type === "deposit" ? current + amount : current - amount;

    const { data: txRow, error: txErr } = await supabase
      .from("savingstransactions")
      .insert({
        userid: user.id,
        goalid: id,
        walletid: syncWallet ? walletid : null,
        type,
        amount,
        note: note || `${type === "deposit" ? "Setor ke" : "Tarik dari"} ${goal.name}`,
      })
      .select("*")
      .single();

    if (txErr || !txRow) {
      return NextResponse.json({ error: txErr?.message || "Gagal menyimpan mutasi." }, { status: 500 });
    }

    const { data: updatedGoal, error: updErr } = await supabase
      .from("savingsgoals")
      .update({ currentamount: nextAmount })
      .eq("id", id)
      .eq("userid", user.id)
      .select("*")
      .single();

    if (updErr || !updatedGoal) {
      return NextResponse.json({ error: updErr?.message || "Gagal memperbarui saldo simpanan." }, { status: 500 });
    }

    if (syncWallet && walletid) {
      // Setor ke simpanan mengurangi dompet aktif; tarik dari simpanan menambah dompet aktif
      const walletDelta = type === "deposit" ? -amount : amount;
      await adjustWalletBalance(supabase, user.id, walletid, walletDelta);
    }

    return NextResponse.json({
      goal: {
        ...updatedGoal,
        targetamount: Number(updatedGoal.targetamount || 0),
        currentamount: Number(updatedGoal.currentamount || 0),
      },
      transaction: { ...txRow, amount: Number(txRow.amount || 0) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses simpanan." },
      { status: 500 }
    );
  }
}

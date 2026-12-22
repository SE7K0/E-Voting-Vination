import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { adjustWalletBalance } from "@/lib/bootstrap";

export async function PATCH(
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

    const { data: oldTx, error: fetchErr } = await supabase
      .from("transactions")
      .select("*")
      .eq("id", id)
      .eq("userid", user.id)
      .single();

    if (fetchErr || !oldTx) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    const newType = (body.type || oldTx.type) as "income" | "expense" | "transfer";
    const newAmount = Number(body.amount ?? oldTx.amount);
    const newWalletId = String(body.walletid || oldTx.walletid);
    const newTargetWalletId =
      newType === "transfer" ? String(body.targetwalletid || oldTx.targetwalletid || "") : null;

    if (!Number.isFinite(newAmount) || newAmount <= 0) {
      return NextResponse.json({ error: "Nominal harus lebih dari 0." }, { status: 400 });
    }
    if (newType === "transfer" && (!newTargetWalletId || newTargetWalletId === newWalletId)) {
      return NextResponse.json(
        { error: "Dompet tujuan transfer harus berbeda dari dompet asal." },
        { status: 400 }
      );
    }

    // 1. Rollback old wallet effect
    const oldAmt = Number(oldTx.amount || 0);
    if (oldTx.type === "income") {
      await adjustWalletBalance(supabase, user.id, oldTx.walletid, -oldAmt);
    } else if (oldTx.type === "expense") {
      await adjustWalletBalance(supabase, user.id, oldTx.walletid, oldAmt);
    } else if (oldTx.type === "transfer" && oldTx.targetwalletid) {
      await adjustWalletBalance(supabase, user.id, oldTx.walletid, oldAmt);
      await adjustWalletBalance(supabase, user.id, oldTx.targetwalletid, -oldAmt);
    }

    // 2. Update row
    const { data: updated, error: updErr } = await supabase
      .from("transactions")
      .update({
        type: newType,
        amount: newAmount,
        categoryid: newType === "transfer" ? null : body.categoryid ?? oldTx.categoryid,
        categoryname:
          newType === "transfer"
            ? "Transfer Dompet"
            : String(body.categoryname ?? oldTx.categoryname),
        walletid: newWalletId,
        targetwalletid: newTargetWalletId,
        note: String(body.note ?? oldTx.note).trim(),
        transactiondate: body.transactiondate
          ? new Date(body.transactiondate).toISOString()
          : oldTx.transactiondate,
      })
      .eq("id", id)
      .eq("userid", user.id)
      .select("*")
      .single();

    if (updErr || !updated) {
      return NextResponse.json(
        { error: updErr?.message || "Gagal memperbarui transaksi." },
        { status: 500 }
      );
    }

    // 3. Apply new wallet effect
    if (newType === "income") {
      await adjustWalletBalance(supabase, user.id, newWalletId, newAmount);
    } else if (newType === "expense") {
      await adjustWalletBalance(supabase, user.id, newWalletId, -newAmount);
    } else if (newType === "transfer" && newTargetWalletId) {
      await adjustWalletBalance(supabase, user.id, newWalletId, -newAmount);
      await adjustWalletBalance(supabase, user.id, newTargetWalletId, newAmount);
    }

    return NextResponse.json({
      ...updated,
      amount: Number(updated.amount || 0),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal mengubah transaksi.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const { id } = await context.params;

    const { data: oldTx, error: fetchErr } = await supabase
      .from("transactions")
      .select("*")
      .eq("id", id)
      .eq("userid", user.id)
      .single();

    if (fetchErr || !oldTx) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    const { error: delErr } = await supabase
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("userid", user.id);

    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    // Rollback wallet balance
    const amt = Number(oldTx.amount || 0);
    if (oldTx.type === "income") {
      await adjustWalletBalance(supabase, user.id, oldTx.walletid, -amt);
    } else if (oldTx.type === "expense") {
      await adjustWalletBalance(supabase, user.id, oldTx.walletid, amt);
    } else if (oldTx.type === "transfer" && oldTx.targetwalletid) {
      await adjustWalletBalance(supabase, user.id, oldTx.walletid, amt);
      await adjustWalletBalance(supabase, user.id, oldTx.targetwalletid, -amt);
    }

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal menghapus transaksi.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

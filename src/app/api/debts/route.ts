import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { generateSequentialCode } from "@/lib/bootstrap";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const type = request.nextUrl.searchParams.get("type") || "";
    const status = request.nextUrl.searchParams.get("status") || "";

    let q = supabase
      .from("debts")
      .select("*")
      .eq("userid", user.id)
      .order("status", { ascending: true })
      .order("duedate", { ascending: true, nullsFirst: false })
      .order("createdat", { ascending: false });

    if (type && ["debt", "receivable"].includes(type)) q = q.eq("type", type);
    if (status && ["unpaid", "partial", "paid"].includes(status)) q = q.eq("status", status);

    const [debtsRes, paymentsRes] = await Promise.all([
      q,
      supabase
        .from("debtpayments")
        .select("*")
        .eq("userid", user.id)
        .order("paymentdate", { ascending: false })
        .limit(200),
    ]);

    if (debtsRes.error) {
      return NextResponse.json({ error: debtsRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      items: (debtsRes.data || []).map((d) => ({
        ...d,
        totalamount: Number(d.totalamount || 0),
        paidamount: Number(d.paidamount || 0),
      })),
      payments: (paymentsRes.data || []).map((p) => ({
        ...p,
        amount: Number(p.amount || 0),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat data hutang." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const body = await request.json();

    const type = body.type === "receivable" ? "receivable" : "debt";
    const personname = String(body.personname || "").trim();
    const totalamount = Number(body.totalamount || 0);
    const duedate = body.duedate ? String(body.duedate).slice(0, 10) : null;
    const note = String(body.note || "").trim();

    if (!personname) {
      return NextResponse.json({ error: "Nama pihak / orang wajib diisi." }, { status: 400 });
    }
    if (!Number.isFinite(totalamount) || totalamount <= 0) {
      return NextResponse.json({ error: "Nominal harus lebih dari 0." }, { status: 400 });
    }

    const code = await generateSequentialCode(supabase, "HTG");

    const { data, error } = await supabase
      .from("debts")
      .insert({
        userid: user.id,
        code,
        type,
        personname,
        totalamount,
        paidamount: 0,
        duedate,
        status: "unpaid",
        note,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal mencatat hutang." }, { status: 500 });
    }

    return NextResponse.json(
      {
        ...data,
        totalamount: Number(data.totalamount || 0),
        paidamount: Number(data.paidamount || 0),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mencatat hutang." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const body = await request.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "ID wajib disertakan." }, { status: 400 });

    const { data: existing } = await supabase
      .from("debts")
      .select("*")
      .eq("id", id)
      .eq("userid", user.id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: "Data hutang tidak ditemukan." }, { status: 404 });
    }

    const nextTotal =
      body.totalamount !== undefined ? Number(body.totalamount) : Number(existing.totalamount);
    const paid = Number(existing.paidamount || 0);
    const nextStatus = paid <= 0 ? "unpaid" : paid >= nextTotal ? "paid" : "partial";

    const { data, error } = await supabase
      .from("debts")
      .update({
        personname: body.personname !== undefined ? String(body.personname).trim() : existing.personname,
        totalamount: nextTotal,
        duedate: body.duedate !== undefined ? (body.duedate ? String(body.duedate).slice(0, 10) : null) : existing.duedate,
        note: body.note !== undefined ? String(body.note).trim() : existing.note,
        status: nextStatus,
      })
      .eq("id", id)
      .eq("userid", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal memperbarui hutang." }, { status: 500 });
    }
    return NextResponse.json({
      ...data,
      totalamount: Number(data.totalamount || 0),
      paidamount: Number(data.paidamount || 0),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui hutang." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const id = request.nextUrl.searchParams.get("id") || "";
    if (!id) return NextResponse.json({ error: "ID wajib disertakan." }, { status: 400 });

    const { error } = await supabase
      .from("debts")
      .delete()
      .eq("id", id)
      .eq("userid", user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus data hutang." },
      { status: 500 }
    );
  }
}

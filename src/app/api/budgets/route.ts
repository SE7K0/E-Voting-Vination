import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { getCurrentMonthKey } from "@/lib/format";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const monthKey = request.nextUrl.searchParams.get("month") || getCurrentMonthKey();

    const [yearStr, monStr] = monthKey.split("-");
    const year = Number(yearStr);
    const month = Number(monStr);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const [budgetsRes, catRes, txRes] = await Promise.all([
      supabase
        .from("budgets")
        .select("*")
        .eq("userid", user.id)
        .eq("monthkey", monthKey),
      supabase
        .from("categories")
        .select("id, name, color")
        .eq("userid", user.id)
        .eq("type", "expense"),
      supabase
        .from("transactions")
        .select("categoryid, amount")
        .eq("userid", user.id)
        .eq("type", "expense")
        .gte("transactiondate", start.toISOString())
        .lte("transactiondate", end.toISOString()),
    ]);

    if (budgetsRes.error) {
      return NextResponse.json({ error: budgetsRes.error.message }, { status: 500 });
    }

    const catMap = new Map(
      (catRes.data || []).map((c) => [c.id, { name: c.name, color: c.color }])
    );
    const spentMap = new Map<string, number>();
    for (const tx of txRes.data || []) {
      if (tx.categoryid) {
        spentMap.set(tx.categoryid, (spentMap.get(tx.categoryid) || 0) + Number(tx.amount || 0));
      }
    }

    const items = (budgetsRes.data || []).map((b) => {
      const cat = catMap.get(b.categoryid);
      return {
        ...b,
        limitamount: Number(b.limitamount || 0),
        categoryName: cat?.name || "Kategori",
        categoryColor: cat?.color || "#0D9488",
        spent: spentMap.get(b.categoryid) || 0,
      };
    });

    return NextResponse.json({ monthKey, items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat anggaran." },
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

    const categoryid = String(body.categoryid || "");
    const monthkey = String(body.monthkey || getCurrentMonthKey());
    const limitamount = Number(body.limitamount || 0);

    if (!categoryid) {
      return NextResponse.json({ error: "Kategori wajib dipilih." }, { status: 400 });
    }
    if (!Number.isFinite(limitamount) || limitamount <= 0) {
      return NextResponse.json({ error: "Batas anggaran harus lebih dari 0." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("budgets")
      .upsert(
        {
          userid: user.id,
          categoryid,
          monthkey,
          limitamount,
        },
        { onConflict: "userid,categoryid,monthkey" }
      )
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal menyimpan anggaran." }, { status: 500 });
    }

    return NextResponse.json({ ...data, limitamount: Number(data.limitamount || 0) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan anggaran." },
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
    if (!id) return NextResponse.json({ error: "ID anggaran wajib disertakan." }, { status: 400 });

    const { error } = await supabase
      .from("budgets")
      .delete()
      .eq("id", id)
      .eq("userid", user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus anggaran." },
      { status: 500 }
    );
  }
}

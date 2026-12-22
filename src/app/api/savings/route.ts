import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { generateSequentialCode } from "@/lib/bootstrap";

export async function GET() {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;

    const [goalsRes, txRes] = await Promise.all([
      supabase
        .from("savingsgoals")
        .select("*")
        .eq("userid", user.id)
        .order("kind", { ascending: true })
        .order("createdat", { ascending: false }),
      supabase
        .from("savingstransactions")
        .select("*")
        .eq("userid", user.id)
        .order("createdat", { ascending: false })
        .limit(200),
    ]);

    if (goalsRes.error) {
      return NextResponse.json({ error: goalsRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      items: (goalsRes.data || []).map((g) => ({
        ...g,
        targetamount: Number(g.targetamount || 0),
        currentamount: Number(g.currentamount || 0),
      })),
      transactions: (txRes.data || []).map((t) => ({
        ...t,
        amount: Number(t.amount || 0),
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat data simpanan." },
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

    const name = String(body.name || "").trim();
    const kind = body.kind === "emergency" ? "emergency" : "savings";
    const targetamount = Number(body.targetamount || 0);
    const currentamount = Math.max(0, Number(body.currentamount || 0));
    const targetdate = body.targetdate ? String(body.targetdate).slice(0, 10) : null;
    const color = String(body.color || (kind === "emergency" ? "#059669" : "#0284C7"));

    if (!name) return NextResponse.json({ error: "Nama simpanan wajib diisi." }, { status: 400 });
    if (!Number.isFinite(targetamount) || targetamount <= 0) {
      return NextResponse.json({ error: "Target nominal harus lebih dari 0." }, { status: 400 });
    }

    const code = await generateSequentialCode(supabase, "SMP");
    const { data, error } = await supabase
      .from("savingsgoals")
      .insert({
        userid: user.id,
        code,
        name,
        kind,
        targetamount,
        currentamount,
        targetdate,
        color,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal membuat target simpanan." }, { status: 500 });
    }

    return NextResponse.json(
      {
        ...data,
        targetamount: Number(data.targetamount || 0),
        currentamount: Number(data.currentamount || 0),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat target simpanan." },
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
    if (!id) return NextResponse.json({ error: "ID simpanan wajib disertakan." }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.kind !== undefined) updates.kind = body.kind === "emergency" ? "emergency" : "savings";
    if (body.targetamount !== undefined) updates.targetamount = Number(body.targetamount);
    if (body.targetdate !== undefined) {
      updates.targetdate = body.targetdate ? String(body.targetdate).slice(0, 10) : null;
    }
    if (body.color !== undefined) updates.color = String(body.color);

    const { data, error } = await supabase
      .from("savingsgoals")
      .update(updates)
      .eq("id", id)
      .eq("userid", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal mengubah simpanan." }, { status: 500 });
    }
    return NextResponse.json({
      ...data,
      targetamount: Number(data.targetamount || 0),
      currentamount: Number(data.currentamount || 0),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengubah simpanan." },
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
      .from("savingsgoals")
      .delete()
      .eq("id", id)
      .eq("userid", user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus simpanan." },
      { status: 500 }
    );
  }
}

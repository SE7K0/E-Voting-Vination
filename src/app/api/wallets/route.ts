import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";

export async function GET() {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const { data, error } = await supabase
      .from("wallets")
      .select("*")
      .eq("userid", user.id)
      .order("createdat", { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(
      (data || []).map((w) => ({ ...w, balance: Number(w.balance || 0) }))
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat dompet." },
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
    const type = String(body.type || "cash");
    const balance = Number(body.balance || 0);
    const color = String(body.color || "#059669");

    if (!name) {
      return NextResponse.json({ error: "Nama dompet wajib diisi." }, { status: 400 });
    }
    if (!["cash", "bank", "ewallet"].includes(type)) {
      return NextResponse.json({ error: "Jenis dompet tidak valid." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("wallets")
      .insert({ userid: user.id, name, type, balance, color })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal membuat dompet." }, { status: 500 });
    }
    return NextResponse.json({ ...data, balance: Number(data.balance || 0) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat dompet." },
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
    if (!id) return NextResponse.json({ error: "ID dompet wajib disertakan." }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.type !== undefined) updates.type = String(body.type);
    if (body.balance !== undefined) updates.balance = Number(body.balance);
    if (body.color !== undefined) updates.color = String(body.color);

    const { data, error } = await supabase
      .from("wallets")
      .update(updates)
      .eq("id", id)
      .eq("userid", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal mengubah dompet." }, { status: 500 });
    }
    return NextResponse.json({ ...data, balance: Number(data.balance || 0) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengubah dompet." },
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
    if (!id) return NextResponse.json({ error: "ID dompet wajib disertakan." }, { status: 400 });

    const { count } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("userid", user.id)
      .or(`walletid.eq.${id},targetwalletid.eq.${id}`);

    if ((count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Dompet ini masih dipakai oleh riwayat transaksi. Pindahkan atau hapus transaksi terkait terlebih dahulu.",
        },
        { status: 409 }
      );
    }

    const { error } = await supabase
      .from("wallets")
      .delete()
      .eq("id", id)
      .eq("userid", user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus dompet." },
      { status: 500 }
    );
  }
}

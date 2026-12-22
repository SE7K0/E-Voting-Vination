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
      .from("categories")
      .select("*")
      .eq("userid", user.id)
      .order("type", { ascending: true })
      .order("name", { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data || []);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat kategori." },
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
    const type = String(body.type || "expense");
    const icon = String(body.icon || "tag");
    const color = String(body.color || "#0D9488");

    if (!name) return NextResponse.json({ error: "Nama kategori wajib diisi." }, { status: 400 });
    if (!["income", "expense"].includes(type)) {
      return NextResponse.json({ error: "Tipe kategori tidak valid." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("categories")
      .insert({ userid: user.id, name, type, icon, color })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal menambah kategori." }, { status: 500 });
    }
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menambah kategori." },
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
    if (!id) return NextResponse.json({ error: "ID kategori wajib disertakan." }, { status: 400 });

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("userid", user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus kategori." },
      { status: 500 }
    );
  }
}

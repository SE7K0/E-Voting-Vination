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
    const month = request.nextUrl.searchParams.get("month") || "";

    let evQuery = supabase
      .from("calendarevents")
      .select("*")
      .eq("userid", user.id)
      .order("eventdate", { ascending: true });

    let debtQuery = supabase
      .from("debts")
      .select("*")
      .eq("userid", user.id)
      .not("duedate", "is", null)
      .order("duedate", { ascending: true });

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      const from = `${month}-01`;
      const to = `${month}-${lastDay < 10 ? "0" : ""}${lastDay}`;
      evQuery = evQuery.gte("eventdate", from).lte("eventdate", to);
      debtQuery = debtQuery.gte("duedate", from).lte("duedate", to);
    }

    const [evRes, debtRes] = await Promise.all([evQuery, debtQuery]);
    if (evRes.error) {
      return NextResponse.json({ error: evRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      events: (evRes.data || []).map((e) => ({
        ...e,
        amount: e.amount !== null ? Number(e.amount) : null,
      })),
      debtDueItems: (debtRes.data || []).map((d) => ({
        id: d.id,
        code: d.code,
        type: d.type,
        personname: d.personname,
        remaining: Math.max(0, Number(d.totalamount || 0) - Number(d.paidamount || 0)),
        duedate: d.duedate,
        status: d.status,
        note: d.note,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat kalender." },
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

    const title = String(body.title || "").trim();
    const eventdate = String(body.eventdate || "").slice(0, 10);
    const eventtype = ["bill", "duedate", "payday", "reminder"].includes(String(body.eventtype))
      ? String(body.eventtype)
      : "reminder";
    const amount =
      body.amount !== null && body.amount !== undefined && body.amount !== ""
        ? Number(body.amount)
        : null;
    const note = String(body.note || "").trim();

    if (!title) return NextResponse.json({ error: "Judul agenda wajib diisi." }, { status: 400 });
    if (!eventdate) return NextResponse.json({ error: "Tanggal wajib diisi." }, { status: 400 });

    const code = await generateSequentialCode(supabase, "KLD", `${eventdate}T00:00:00`);

    const { data, error } = await supabase
      .from("calendarevents")
      .insert({
        userid: user.id,
        code,
        title,
        eventdate,
        eventtype,
        amount: amount !== null && Number.isFinite(amount) && amount > 0 ? amount : null,
        iscompleted: false,
        note,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal menyimpan agenda." }, { status: 500 });
    }

    return NextResponse.json(
      { ...data, amount: data.amount !== null ? Number(data.amount) : null },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan agenda." },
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
    if (!id) return NextResponse.json({ error: "ID agenda wajib disertakan." }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (body.title !== undefined) updates.title = String(body.title).trim();
    if (body.eventdate !== undefined) updates.eventdate = String(body.eventdate).slice(0, 10);
    if (body.eventtype !== undefined) updates.eventtype = String(body.eventtype);
    if (body.amount !== undefined) {
      updates.amount =
        body.amount !== null && body.amount !== "" ? Number(body.amount) : null;
    }
    if (body.iscompleted !== undefined) updates.iscompleted = Boolean(body.iscompleted);
    if (body.note !== undefined) updates.note = String(body.note).trim();

    const { data, error } = await supabase
      .from("calendarevents")
      .update(updates)
      .eq("id", id)
      .eq("userid", user.id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Gagal memperbarui agenda." }, { status: 500 });
    }

    return NextResponse.json({
      ...data,
      amount: data.amount !== null ? Number(data.amount) : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui agenda." },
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
      .from("calendarevents")
      .delete()
      .eq("id", id)
      .eq("userid", user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus agenda." },
      { status: 500 }
    );
  }
}

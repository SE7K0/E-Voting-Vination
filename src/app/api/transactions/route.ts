import { NextRequest, NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/supabase/server";
import { adjustWalletBalance, generateSequentialCode } from "@/lib/bootstrap";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const sp = request.nextUrl.searchParams;

    const search = (sp.get("search") || "").trim();
    const type = (sp.get("type") || "").trim();
    const walletId = (sp.get("walletId") || "").trim();
    const categoryId = (sp.get("categoryId") || "").trim();
    const dateFrom = (sp.get("dateFrom") || "").trim();
    const dateTo = (sp.get("dateTo") || "").trim();
    const exportAll = sp.get("exportAll") === "1";

    const page = Math.max(1, Number(sp.get("page") || 1));
    const limit = Math.min(100, Math.max(5, Number(sp.get("limit") || 15)));
    const offset = (page - 1) * limit;

    // Fetch user's wallet names for enrichment
    const { data: walletsData } = await supabase
      .from("wallets")
      .select("id, name")
      .eq("userid", user.id);
    const walletMap = new Map((walletsData || []).map((w) => [w.id, w.name]));

    const escapedSearch = search.replace(/[%_,]/g, "");

    let dataQuery = supabase
      .from("transactions")
      .select("*", { count: "exact" })
      .eq("userid", user.id);

    let summaryQuery = supabase
      .from("transactions")
      .select("type, amount")
      .eq("userid", user.id);

    if (type && ["income", "expense", "transfer"].includes(type)) {
      dataQuery = dataQuery.eq("type", type);
      summaryQuery = summaryQuery.eq("type", type);
    }
    if (walletId) {
      dataQuery = dataQuery.or(`walletid.eq.${walletId},targetwalletid.eq.${walletId}`);
      summaryQuery = summaryQuery.or(`walletid.eq.${walletId},targetwalletid.eq.${walletId}`);
    }
    if (categoryId) {
      dataQuery = dataQuery.eq("categoryid", categoryId);
      summaryQuery = summaryQuery.eq("categoryid", categoryId);
    }
    if (dateFrom) {
      dataQuery = dataQuery.gte("transactiondate", `${dateFrom}T00:00:00`);
      summaryQuery = summaryQuery.gte("transactiondate", `${dateFrom}T00:00:00`);
    }
    if (dateTo) {
      dataQuery = dataQuery.lte("transactiondate", `${dateTo}T23:59:59.999`);
      summaryQuery = summaryQuery.lte("transactiondate", `${dateTo}T23:59:59.999`);
    }
    if (escapedSearch) {
      const orClause = `note.ilike.%${escapedSearch}%,categoryname.ilike.%${escapedSearch}%,code.ilike.%${escapedSearch}%`;
      dataQuery = dataQuery.or(orClause);
      summaryQuery = summaryQuery.or(orClause);
    }

    dataQuery = dataQuery.order("transactiondate", { ascending: false });

    if (!exportAll) {
      dataQuery = dataQuery.range(offset, offset + limit - 1);
    } else {
      dataQuery = dataQuery.limit(2000);
    }

    const [dataRes, summaryRes] = await Promise.all([dataQuery, summaryQuery]);

    if (dataRes.error) {
      return NextResponse.json({ error: dataRes.error.message }, { status: 500 });
    }

    let income = 0;
    let expense = 0;
    for (const row of summaryRes.data || []) {
      const amt = Number(row.amount || 0);
      if (row.type === "income") income += amt;
      else if (row.type === "expense") expense += amt;
    }

    const total = dataRes.count ?? (dataRes.data?.length || 0);
    const items = (dataRes.data || []).map((t) => ({
      ...t,
      amount: Number(t.amount || 0),
      walletName: walletMap.get(t.walletid) || "Dompet",
      targetWalletName: t.targetwalletid ? walletMap.get(t.targetwalletid) || "Dompet" : undefined,
    }));

    return NextResponse.json({
      items,
      total,
      page: exportAll ? 1 : page,
      limit: exportAll ? items.length || 1 : limit,
      totalPages: exportAll ? 1 : Math.max(1, Math.ceil(total / limit)),
      summary: {
        income,
        expense,
        surplus: income - expense,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal mengambil daftar transaksi.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

interface IncomingTxPayload {
  type: "income" | "expense" | "transfer";
  amount: number;
  categoryid?: string | null;
  categoryname?: string;
  walletid: string;
  targetwalletid?: string | null;
  note?: string;
  source?: "manual" | "voice" | "receipt" | "system";
  transactiondate?: string;
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthUser();
    if (!auth) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }
    const { supabase, user } = auth;
    const body = await request.json();

    const rawItems: IncomingTxPayload[] = Array.isArray(body?.items)
      ? body.items
      : [body];

    if (rawItems.length === 0) {
      return NextResponse.json({ error: "Data transaksi kosong." }, { status: 400 });
    }

    const created = [];

    for (const item of rawItems) {
      const txType = item.type;
      if (!["income", "expense", "transfer"].includes(txType)) {
        return NextResponse.json({ error: "Tipe transaksi tidak valid." }, { status: 400 });
      }
      const amount = Number(item.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ error: "Nominal transaksi harus lebih dari 0." }, { status: 400 });
      }
      if (!item.walletid) {
        return NextResponse.json({ error: "Dompet sumber wajib dipilih." }, { status: 400 });
      }
      if (txType === "transfer") {
        if (!item.targetwalletid) {
          return NextResponse.json({ error: "Dompet tujuan transfer wajib dipilih." }, { status: 400 });
        }
        if (item.targetwalletid === item.walletid) {
          return NextResponse.json(
            { error: "Dompet asal dan dompet tujuan transfer tidak boleh sama." },
            { status: 400 }
          );
        }
      }

      const txDate = item.transactiondate
        ? new Date(item.transactiondate).toISOString()
        : new Date().toISOString();

      const prefix = txType === "transfer" ? "TRF" : "TRX";
      const code = await generateSequentialCode(supabase, prefix, txDate);

      let resolvedCatName = (item.categoryname || "").trim();
      if (txType === "transfer") {
        resolvedCatName = "Transfer Dompet";
      } else if (item.categoryid && !resolvedCatName) {
        const { data: cat } = await supabase
          .from("categories")
          .select("name")
          .eq("id", item.categoryid)
          .eq("userid", user.id)
          .single();
        resolvedCatName = cat?.name || "Lainnya";
      } else if (!resolvedCatName) {
        resolvedCatName = "Lainnya";
      }

      const { data: inserted, error: insErr } = await supabase
        .from("transactions")
        .insert({
          userid: user.id,
          code,
          type: txType,
          amount,
          categoryid: txType === "transfer" ? null : item.categoryid || null,
          categoryname: resolvedCatName,
          walletid: item.walletid,
          targetwalletid: txType === "transfer" ? item.targetwalletid || null : null,
          note: String(item.note || "").trim(),
          source: item.source || "manual",
          transactiondate: txDate,
        })
        .select("*")
        .single();

      if (insErr || !inserted) {
        return NextResponse.json(
          { error: insErr?.message || "Gagal menyimpan transaksi." },
          { status: 500 }
        );
      }

      // Apply wallet balance changes
      if (txType === "income") {
        await adjustWalletBalance(supabase, user.id, item.walletid, amount);
      } else if (txType === "expense") {
        await adjustWalletBalance(supabase, user.id, item.walletid, -amount);
      } else if (txType === "transfer" && item.targetwalletid) {
        await adjustWalletBalance(supabase, user.id, item.walletid, -amount);
        await adjustWalletBalance(supabase, user.id, item.targetwalletid, amount);
      }

      created.push({
        ...inserted,
        amount: Number(inserted.amount || 0),
      });
    }

    return NextResponse.json(
      Array.isArray(body?.items) ? { items: created } : created[0],
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal menyimpan transaksi.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

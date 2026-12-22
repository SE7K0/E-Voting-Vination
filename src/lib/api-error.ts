import { NextResponse } from "next/server";
import { GasConfigError, GasUpstreamError } from "./gas";

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof GasConfigError) {
    return NextResponse.json(
      { ok: false, code: err.code, error: err.message },
      { status: 503 }
    );
  }
  if (err instanceof GasUpstreamError) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: err.status }
    );
  }
  const message = err instanceof Error ? err.message : "Terjadi kesalahan internal server.";
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { ok: false, error: "Sesi admin tidak valid atau telah berakhir. Silakan login kembali." },
    { status: 401 }
  );
}

import { NextResponse } from "next/server";
import { z } from "zod";

import { attemptLogin } from "@/lib/auth/login";
import { startSession } from "@/lib/auth/session";
import { data } from "@/lib/data";

const payload = z.object({
  staffId: z.uuid(),
  pin: z.string().max(32),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = payload.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ status: "invalid" }, { status: 400 });
  }

  const outcome = await attemptLogin({
    driver: data(),
    staffId: parsed.data.staffId,
    pin: parsed.data.pin,
  });

  if (outcome.status === "locked") {
    return NextResponse.json(
      { status: "locked", minutesLeft: outcome.minutesLeft },
      { status: 429 },
    );
  }

  if (outcome.status === "invalid") {
    return NextResponse.json({ status: "invalid" }, { status: 401 });
  }

  await startSession(outcome.staff);
  return NextResponse.json({ status: "ok" });
}

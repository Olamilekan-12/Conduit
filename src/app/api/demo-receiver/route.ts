import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A public webhook sink for demos. Point an endpoint at it and the whole delivery path (signing,
 * recording, health, replay) works without any third-party service. Append ?mode= to change behaviour:
 *   (none) 200 OK     fail 500     slow 200 after 2.5s     timeout holds past the 5s limit
 * It stores nothing and accepts anything, which is why it is safe to leave unauthenticated.
 */
export async function POST(request: Request) {
  const mode = new URL(request.url).searchParams.get("mode");
  if (mode === "slow") await sleep(2500);
  if (mode === "timeout") await sleep(7000);
  if (mode === "fail") return NextResponse.json({ received: false, error: "Simulated failure" }, { status: 500 });
  return NextResponse.json({ received: true, signed: request.headers.has("conduit-signature"), delivery: request.headers.get("conduit-delivery") });
}

export const GET = () => NextResponse.json({ ok: true, usage: "POST a Conduit webhook here. Optional ?mode=fail|slow|timeout." });

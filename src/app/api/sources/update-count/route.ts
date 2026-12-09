import { NextResponse } from "next/server";
import { handle, requireSession } from "@/lib/auth/server";
import { availableUpdateCount } from "@/lib/queries/sources";

export const dynamic = "force-dynamic";

/** The Sources badge in the menu (fetched by the shell so the app layout stays static). */
export const GET = handle(async () => {
  await requireSession();
  return NextResponse.json({ updates: await availableUpdateCount() });
});

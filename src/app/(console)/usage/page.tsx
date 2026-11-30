import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UsageView } from "@/components/usage/usage-view";
import { parseRange } from "@/lib/usage";
import { getUsage } from "@/lib/usage-data";
import { getWorkspaceContext } from "@/lib/workspace";

export const metadata: Metadata = { title: "Usage" };

export default async function UsagePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const range = parseRange(sp.range);
  const compare = sp.compare === "1";

  const ctx = await getWorkspaceContext();
  if (!ctx?.active) redirect("/overview");
  const data = await getUsage(ctx.active.id, range);

  return <UsageView key={ctx.active.id} range={range} compare={compare} windows={data.windows} rows={data.rows} keys={data.keys} />;
}

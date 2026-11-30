import type { Metadata } from "next";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Usage" };

export default function Page() {
  return (
    <>
      <PageHeader title="Usage" description="Request volume, errors and latency, compared across periods." />
      <EmptyState title="Nothing to chart yet" body="Usage appears after the first authenticated request." />
    </>
  );
}

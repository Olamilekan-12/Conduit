import type { Metadata } from "next";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return (
    <>
      <PageHeader title="Overview" description="Health of your API at a glance." />
      <EmptyState title="No traffic yet" body="Send your first request with a key and it will show up here within seconds." />
    </>
  );
}

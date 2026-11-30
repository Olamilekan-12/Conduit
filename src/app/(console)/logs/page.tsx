import type { Metadata } from "next";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Request logs" };

export default function Page() {
  return (
    <>
      <PageHeader title="Request logs" description="Every request, searchable by status, route, key and time." />
      <EmptyState title="No requests logged" body="Requests show up here as they arrive." />
    </>
  );
}

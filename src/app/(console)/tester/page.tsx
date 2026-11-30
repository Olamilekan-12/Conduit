import type { Metadata } from "next";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "API tester" };

export default function Page() {
  return (
    <>
      <PageHeader title="API tester" description="Compose and send requests with any of your keys." />
      <EmptyState title="Nothing sent yet" body="Build a request, send it, and the response lands here." />
    </>
  );
}

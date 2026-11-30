import type { Metadata } from "next";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Webhooks" };

export default function Page() {
  return (
    <>
      <PageHeader title="Webhooks" description="Endpoints, delivery attempts and replays." />
      <EmptyState title="No endpoints registered" body="Add an endpoint to start receiving events." />
    </>
  );
}

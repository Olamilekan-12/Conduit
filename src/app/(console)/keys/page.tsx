import type { Metadata } from "next";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "API keys" };

export default function Page() {
  return (
    <>
      <PageHeader title="API keys" description="Create, scope, rotate and revoke the keys your services use." />
      <EmptyState title="No keys in this workspace" body="Keys you create appear here. Secrets are shown once, at creation." />
    </>
  );
}

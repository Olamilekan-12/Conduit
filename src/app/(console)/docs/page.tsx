import type { Metadata } from "next";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Docs" };

export default function Page() {
  return (
    <>
      <PageHeader title="Docs" description="Reference for every endpoint, with runnable examples." />
      <EmptyState title="Docs are on the way" body="The interactive reference will live here." />
    </>
  );
}

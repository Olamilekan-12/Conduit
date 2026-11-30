"use client";

import { createContext, use } from "react";
import type { WorkspaceSummary } from "@/lib/workspace-types";

type Ctx = { workspaces: WorkspaceSummary[]; active: WorkspaceSummary };
const WorkspaceContext = createContext<Ctx | null>(null);

export function WorkspaceProvider({ value, children }: { value: Ctx; children: React.ReactNode }) {
  return <WorkspaceContext value={value}>{children}</WorkspaceContext>;
}

export function useWorkspaces() {
  const ctx = use(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspaces must be used inside <WorkspaceProvider>");
  return ctx;
}

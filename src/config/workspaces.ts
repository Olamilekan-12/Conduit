/** Placeholder data until workspaces move to Supabase. */
export type Workspace = { id: string; name: string; plan: "Pro" | "Free" | "Team"; hue: number };

export const workspaces: Workspace[] = [
  { id: "acme", name: "Acme Payments", plan: "Pro", hue: 125 },
  { id: "northwind", name: "Northwind Labs", plan: "Team", hue: 235 },
  { id: "sandbox", name: "Personal sandbox", plan: "Free", hue: 60 },
];

export type Command = {
  id: string;
  label: string;
  group: string;
  keywords?: string[];
  hint?: string;
};

/** 0 means no match. Higher is better: exact > prefix > substring > in-order letters. */
export function score(query: string, text: string): number {
  const q = query.trim().toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 1;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  const at = t.indexOf(q);
  if (at >= 0) return 60 - Math.min(at, 30);
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i === q.length ? 20 : 0;
}

export function filterCommands<T extends Command>(query: string, commands: T[]): T[] {
  return commands
    .map((c, order) => {
      const best = Math.max(
        score(query, c.label),
        ...(c.keywords ?? []).map((k) => score(query, k) * 0.6),
      );
      return { c, best, order };
    })
    .filter((r) => r.best > 0)
    .sort((a, b) => b.best - a.best || a.order - b.order)
    .map((r) => r.c);
}

/** Cluster results by group, keeping groups in order of their best-ranked item and rank order within each. */
export function groupInOrder<T extends Command>(items: T[]): T[] {
  const order: string[] = [];
  for (const i of items) if (!order.includes(i.group)) order.push(i.group);
  return order.flatMap((g) => items.filter((i) => i.group === g));
}

import { filterCommands, groupInOrder, score, type Command } from "./command-score";

const cmds: Command[] = [
  { id: "1", label: "API keys", group: "Go to", keywords: ["secret", "token"] },
  { id: "2", label: "Request logs", group: "Go to", keywords: ["errors"] },
  { id: "3", label: "Create API key", group: "Actions", keywords: ["new"] },
  { id: "4", label: "Webhooks", group: "Go to" },
];

describe("score", () => {
  it("ranks exact above prefix above substring above subsequence", () => {
    const s = ["keys", "key", "monkey", "kxexy"].map((t) => score("key", t));
    expect(s[1]).toBe(100);
    expect(s[0]).toBeGreaterThan(s[2]);
    expect(s[2]).toBeGreaterThan(s[3]);
    expect(s[3]).toBeGreaterThan(0);
  });
  it("returns 0 when letters are not present in order", () => {
    expect(score("zq", "webhooks")).toBe(0);
  });
  it("matches everything on empty query", () => {
    expect(score("  ", "anything")).toBeGreaterThan(0);
  });
});

describe("filterCommands", () => {
  it("keeps original order for an empty query", () => {
    expect(filterCommands("", cmds).map((c) => c.id)).toEqual(["1", "2", "3", "4"]);
  });
  it("prefers label prefix matches over keyword matches", () => {
    expect(filterCommands("api", cmds)[0].id).toBe("1");
  });
  it("matches on keywords", () => {
    expect(filterCommands("token", cmds).map((c) => c.id)).toEqual(["1"]);
  });
  it("returns nothing when nothing matches", () => {
    expect(filterCommands("zzz", cmds)).toEqual([]);
  });
});

describe("groupInOrder", () => {
  it("clusters groups so headers never repeat", () => {
    const ranked = [cmds[0], cmds[2], cmds[1], cmds[3]]; // Go to, Actions, Go to, Go to
    expect(groupInOrder(ranked).map((c) => c.id)).toEqual(["1", "2", "4", "3"]);
  });
});

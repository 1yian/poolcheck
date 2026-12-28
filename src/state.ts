import { useEffect, useState } from "preact/hooks";
import { find, ROLES, type Role } from "./data";

export type Slots = (string | null)[];
export type Side = "mine" | "theirs";
export type Draft = { role: Role; mine: Slots; theirs: Slots };
export type Saved = { at: number; draft: Draft; won: boolean | null };
export type Pool = string[][];

export const emptyDraft = (role: Role): Draft => ({ role, mine: Array(5).fill(null), theirs: Array(5).fill(null) });
export const emptyPool: Pool = [[], [], [], [], []];

export const example: { draft: Draft; pool: Pool } = {
  draft: {
    role: 2,
    mine: ["Ambessa", "XinZhao", null, "Corki", "Rakan"],
    theirs: ["Rumble", "Vi", "Azir", "Kaisa", "Nautilus"],
  },
  pool: [[], [], ["Ahri", "Galio", "Orianna", "Yone"], [], []],
};

const slots = (value: unknown): Slots =>
  ROLES.map((r) => {
    const id = Array.isArray(value) ? value[r] : null;
    return typeof id === "string" && find(id) ? id : null;
  });

const parseDraft = (value: any): Draft | null =>
  value && ROLES.includes(value.role) ? { role: value.role, mine: slots(value.mine), theirs: slots(value.theirs) } : null;

export const toLink = (draft: Draft) =>
  `${location.origin}/#${draft.role}/${draft.mine.map((c) => c ?? "").join("-")}/${draft.theirs.map((c) => c ?? "").join("-")}`;

export function fromLink(hash: string): Draft | null {
  const [role, mine, theirs] = hash.replace("#", "").split("/");
  return mine === undefined ? null : parseDraft({ role: Number(role), mine: mine.split("-"), theirs: theirs?.split("-") });
}

function stored<T>(key: string, parse: (value: any) => T): T {
  try {
    return parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return parse(null);
  }
}

export function useStored<T>(key: string, parse: (value: any) => T, first?: T | null) {
  const [value, set] = useState<T>(() => first ?? stored(key, parse));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
  }, [key, value]);
  return [value, set] as const;
}

export const readDraft = (value: any): Draft => parseDraft(value) ?? emptyDraft(2);
export const readPool = (value: any): Pool =>
  ROLES.map((r) => (Array.isArray(value?.[r]) ? value[r].filter((id: unknown) => typeof id === "string" && find(id)) : []));
export const readSaved = (value: any): Saved[] =>
  (Array.isArray(value) ? value : []).flatMap((v: any) => {
    const draft = parseDraft(v?.draft);
    return draft && typeof v.at === "number" ? [{ at: v.at, draft, won: typeof v.won === "boolean" ? v.won : null }] : [];
  });

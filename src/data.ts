import list from "./data/champions.json";
import meta from "./data/meta.json";

export type Role = 0 | 1 | 2 | 3 | 4;
export type Champion = {
  id: string;
  name: string;
  damage: "physical" | "magic" | "mixed";
  control: number;
  tough: number;
  ranged: boolean;
  hard: string;
  roles: number[];
};
export type Record = { games: number; wins: number };

export const ROLES: Role[] = [0, 1, 2, 3, 4];
export const ROLE_NAMES = ["Top", "Jungle", "Mid", "Bot", "Support"] as const;
export const champions = list as Champion[];
export const proGames = meta.games;
export const proFrom = meta.from;
export const proTo = meta.to;

const order = new Map(champions.map((c, i) => [c.id, i]));

export const find = (id: string): Champion | undefined => champions[order.get(id) ?? -1];
export const portrait = (id: string) => `/champions/${id}.webp`;

export type Pro = {
  lane: (role: Role, mine: string, theirs: string) => Record;
  pair: (role: Role, mine: string, otherRole: Role, ally: string) => Record;
};

const none: Record = { games: 0, wins: 0 };

export async function loadPro(): Promise<Pro> {
  const response = await fetch("/data/pro.json");
  if (!response.ok) throw new Error(`pro.json ${response.status}`);
  const raw = (await response.json()) as { lanes: number[][]; pairs: number[][] };
  const lanes = new Map(raw.lanes.map(([r, a, b, games, wins]) => [`${r}.${a}.${b}`, { games: games!, wins: wins! }]));
  const pairs = new Map(raw.pairs.map(([r, a, q, b, games, wins]) => [`${r}.${a}.${q}.${b}`, { games: games!, wins: wins! }]));
  return {
    lane(role, mine, theirs) {
      const a = order.get(mine)!;
      const b = order.get(theirs)!;
      if (a < b) return lanes.get(`${role}.${a}.${b}`) ?? none;
      const flipped = lanes.get(`${role}.${b}.${a}`);
      return flipped ? { games: flipped.games, wins: flipped.games - flipped.wins } : none;
    },
    pair(role, mine, otherRole, ally) {
      const a = order.get(mine)!;
      const b = order.get(ally)!;
      return pairs.get(role < otherRole ? `${role}.${a}.${otherRole}.${b}` : `${otherRole}.${b}.${role}.${a}`) ?? none;
    },
  };
}

import { find, ROLE_NAMES, ROLES, type Champion, type Pro, type Record, type Role } from "./data";
import type { Draft, Saved, Slots } from "./state";

export type Note = { text: string; tone: "good" | "watch" | "fact" };

export const team = (slots: Slots): Champion[] => slots.flatMap((id) => (id ? [find(id)!] : []));

export function read(members: Champion[]) {
  const magic = members.reduce((n, c) => n + (c.damage === "magic" ? 1 : c.damage === "mixed" ? 0.5 : 0), 0);
  return {
    size: members.length,
    magic,
    physical: members.length - magic,
    control: members.reduce((n, c) => n + c.control, 0),
    tough: members.filter((c) => c.tough >= 3),
    ranged: members.filter((c) => c.ranged).length,
  };
}

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export function teamNotes(members: Champion[], yours: boolean): Note[] {
  if (members.length < 3) return [];
  const r = read(members);
  const notes: Note[] = [];
  const bad = yours ? "watch" : "good";
  const good = yours ? "good" : "watch";
  if (r.magic <= 1) notes.push({ tone: bad, text: `Nearly all physical damage. Armor alone answers ${yours ? "you" : "them"}.` });
  else if (r.physical <= 1) notes.push({ tone: bad, text: `Nearly all magic damage. Magic resist alone answers ${yours ? "you" : "them"}.` });
  else notes.push({ tone: "fact", text: "Physical and magic damage are both covered." });
  if (r.tough.length === 0) notes.push({ tone: bad, text: "No sturdy front line." });
  else notes.push({ tone: r.tough.length > 1 ? good : "fact", text: `${list(r.tough.map((c) => c.name))} ${r.tough.length > 1 ? "make" : "makes"} a sturdy front line.` });
  if (r.control / members.length < 1.4) notes.push({ tone: bad, text: "Light on crowd control, so divers are hard to stop." });
  else if (r.control / members.length >= 2.2) notes.push({ tone: good, text: "Heavy crowd control. One catch can decide a fight." });
  return notes;
}

export function pickNotes(pick: Champion, role: Role, draft: Draft, pro: Pro | null): Note[] {
  const allies = team(draft.mine.map((id, r) => (r === role ? null : id)));
  const notes: Note[] = [];
  if (allies.length >= 2) {
    const before = read(allies);
    const after = read([...allies, pick]);
    if (before.magic <= 1 && pick.damage === "magic") notes.push({ tone: "good", text: "Adds the magic damage your team is short of" });
    else if (before.physical <= 1 && pick.damage === "physical") notes.push({ tone: "good", text: "Adds the physical damage your team is short of" });
    else if (after.magic <= 1 && after.size >= 4) notes.push({ tone: "watch", text: "Leaves you nearly all physical damage" });
    else if (after.physical <= 1 && after.size >= 4) notes.push({ tone: "watch", text: "Leaves you nearly all magic damage" });
    if (before.tough.length === 0 && pick.tough >= 3) notes.push({ tone: "good", text: "Your team's first sturdy front line" });
  }
  if (pick.hard) notes.push({ tone: "fact", text: `Hard crowd control on ${[...pick.hard].join(", ")}` });
  else notes.push({ tone: "fact", text: "No hard crowd control" });
  if (pro) {
    const best = ROLES.filter((r) => r !== role && draft.mine[r])
      .map((r) => ({ r, id: draft.mine[r]!, rec: pro.pair(role, pick.id, r, draft.mine[r]!) }))
      .sort((a, b) => b.rec.games - a.rec.games)[0];
    if (best && best.rec.games >= 5)
      notes.push({ tone: "fact", text: `With ${find(best.id)!.name} ${ROLE_NAMES[best.r]!.toLowerCase()}, pros won ${best.rec.wins} of ${best.rec.games}` });
  }
  return notes;
}

export function ownRecord(saved: Saved[], role: Role, mine: string, theirs: string | null): Record {
  const games = saved.filter(
    (s) => s.won !== null && s.draft.role === role && s.draft.mine[role] === mine && (!theirs || s.draft.theirs[role] === theirs),
  );
  return { games: games.length, wins: games.filter((s) => s.won).length };
}

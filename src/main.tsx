import { render } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import "@fontsource-variable/archivo/wdth.css";
import "./style.css";
import { find, loadPro, portrait, ROLE_NAMES, ROLES, type Pro, type Record, type Role } from "./data";
import { Picker } from "./picker";
import { ownRecord, pickNotes, read, team, teamNotes, type Note } from "./read";
import { emptyDraft, example, fromLink, readDraft, readPool, readSaved, toLink, useStored, type Draft, type Saved, type Side } from "./state";

type Open = { kind: "slot"; side: Side; role: Role } | { kind: "pool" } | null;

const Notes = ({ notes }: { notes: Note[] }) => (
  <ul class="notes">
    {notes.map((n) => (
      <li key={n.text} class={n.tone}>
        {n.text}
      </li>
    ))}
  </ul>
);

function Strip({ record }: { record: Record }) {
  const { games, wins } = record;
  if (!games) return <span class="strip empty" />;
  if (games > 36)
    return (
      <span class="strip bar">
        <i class="us" style={{ flexGrow: wins }} />
        <i class="them" style={{ flexGrow: games - wins }} />
      </span>
    );
  return (
    <span class="strip">
      {Array.from({ length: games }, (_, i) => (
        <i key={i} class={i < wins ? "us" : "them"} />
      ))}
    </span>
  );
}

function Slot({ id, side, role, you, onOpen }: { id: string | null; side: Side; role: Role; you: boolean; onOpen: () => void }) {
  const champion = id ? find(id) : null;
  const who = `${side === "mine" ? "Your team" : "Enemy"} ${ROLE_NAMES[role]!.toLowerCase()}`;
  return (
    <button type="button" class={`slot ${side}${you ? " you" : ""}`} aria-label={champion ? `${who}: ${champion.name}. Change` : `${who}: pick a champion`} onClick={onOpen}>
      {champion ? <img src={portrait(champion.id)} alt="" width="60" height="60" /> : <span class="blank" aria-hidden="true">+</span>}
    </button>
  );
}

function Lane({ role, draft, pro, onOpen }: { role: Role; draft: Draft; pro: Pro | null; onOpen: (side: Side) => void }) {
  const mine = draft.mine[role] ?? null;
  const theirs = draft.theirs[role] ?? null;
  const record = mine && theirs && pro ? pro.lane(role, mine, theirs) : null;
  const you = draft.role === role;
  return (
    <li class={you ? "lane you" : "lane"}>
      <Slot id={mine} side="mine" role={role} you={you} onOpen={() => onOpen("mine")} />
      <div class="middle">
        <p class="names">
          <span>{mine ? find(mine)!.name : you ? "You" : ""}</span>
          <b>{ROLE_NAMES[role]}</b>
          <span>{theirs ? find(theirs)!.name : ""}</span>
        </p>
        <Strip record={record ?? { games: 0, wins: 0 }} />
        <p class="count">
          {record?.games ? (
            <>
              <span class="us">{record.wins} won</span>
              <span class="them">{record.games - record.wins} lost</span>
            </>
          ) : (
            <span class="quiet">{record ? "Never met in this lane" : mine || theirs ? "Waiting for both picks" : ""}</span>
          )}
        </p>
      </div>
      <Slot id={theirs} side="theirs" role={role} you={false} onOpen={() => onOpen("theirs")} />
    </li>
  );
}

function PoolPanel(props: { draft: Draft; pool: string[]; saved: Saved[]; pro: Pro | null; onEdit: () => void; onPlace: (id: string | null) => void }) {
  const { draft, pool, saved, pro } = props;
  const role = draft.role;
  const foe = draft.theirs[role] ?? null;
  const locked = draft.mine[role] ?? null;
  const elsewhere = new Set([...draft.mine.filter((_, r) => r !== role), ...draft.theirs]);
  const name = ROLE_NAMES[role]!.toLowerCase();
  return (
    <section class="pool" aria-labelledby="pool-title">
      <div class="head">
        <h2 id="pool-title">Your {name} pool</h2>
        <button type="button" class="plain" onClick={props.onEdit}>
          {pool.length ? "Edit" : "Add champions"}
        </button>
      </div>
      {pool.length === 0 ? (
        <p class="quiet">Add the champions you actually play {name}. You'll see how each one fits the draft on the board.</p>
      ) : (
        <ul>
          {pool.map((id) => {
            const champion = find(id)!;
            const gone = elsewhere.has(id);
            const lane = foe && pro ? pro.lane(role, id, foe) : null;
            const own = ownRecord(saved, role, id, foe);
            return (
              <li key={id} class={gone ? "gone" : locked === id ? "locked" : ""}>
                <img src={portrait(id)} alt="" width="52" height="52" />
                <div>
                  <h3>
                    {champion.name}
                    {gone ? (
                      <small>Already taken</small>
                    ) : (
                      <button type="button" class="plain" onClick={() => props.onPlace(locked === id ? null : id)}>
                        {locked === id ? "Take off board" : "Try on board"}
                      </button>
                    )}
                  </h3>
                  {foe && !gone && lane && (
                    <div class="versus">
                      <Strip record={lane} />
                      <span>
                        {lane.games ? (
                          <>
                            Pros won <b>{lane.wins} of {lane.games}</b> into {find(foe)!.name}
                          </>
                        ) : (
                          `No pro games into ${find(foe)!.name}`
                        )}
                      </span>
                    </div>
                  )}
                  {own.games > 0 && (
                    <p class="own">
                      You: {own.wins} won, {own.games - own.wins} lost{foe ? ` into ${find(foe)!.name}` : ""}
                    </p>
                  )}
                  {!gone && <Notes notes={pickNotes(champion, role, draft, pro)} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Comp({ title, side, draft }: { title: string; side: Side; draft: Draft }) {
  const members = team(draft[side]);
  const r = read(members);
  const cells = members.toSorted((a, b) => a.damage.localeCompare(b.damage)).reverse();
  return (
    <div class={`comp ${side}`}>
      <h3>{title}</h3>
      <dl>
        <dt>Damage</dt>
        <dd>
          <span class="cells" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <i key={i} class={cells[i]?.damage ?? "none"} />
            ))}
          </span>
          {members.length ? `${r.physical} physical, ${r.magic} magic` : "No picks yet"}
        </dd>
        <dt>Crowd control</dt>
        <dd>
          <span class="meter" aria-hidden="true">
            <i style={{ width: `${(r.control / 15) * 100}%` }} />
          </span>
          {r.control} of 15
        </dd>
        <dt>Ranged</dt>
        <dd>
          {members.length ? `${r.ranged} of ${members.length}` : "No picks yet"}
        </dd>
      </dl>
      <Notes notes={teamNotes(members, side === "mine")} />
    </div>
  );
}

function History({ saved, onChange, onOpen }: { saved: Saved[]; onChange: (s: Saved[]) => void; onOpen: (d: Draft) => void }) {
  if (!saved.length) return null;
  const row = (slots: (string | null)[]) => (
    <span class="faces">
      {slots.map((id, i) => (id ? <img key={i} src={portrait(id)} alt={find(id)!.name} width="30" height="30" loading="lazy" /> : <i key={i} />))}
    </span>
  );
  return (
    <section class="history" aria-labelledby="history-title">
      <h2 id="history-title">Your drafts</h2>
      <p class="quiet">Mark the result after the game. Your own record then shows up next to each champion in your pool. This stays in your browser.</p>
      <ul>
        {saved.map((s) => (
          <li key={s.at}>
            <time dateTime={new Date(s.at).toISOString()}>{new Date(s.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
            <button type="button" class="open" aria-label="Open this draft" onClick={() => onOpen(s.draft)}>
              {row(s.draft.mine)}
              <span class="v">into</span>
              {row(s.draft.theirs)}
            </button>
            <span class="result" role="group" aria-label="Result">
              {([true, false] as const).map((won) => (
                <button key={String(won)} type="button" class={won ? "won" : "lost"} aria-pressed={s.won === won} onClick={() => onChange(saved.map((o) => (o.at === s.at ? { ...o, won: o.won === won ? null : won } : o)))}>
                  {won ? "Won" : "Lost"}
                </button>
              ))}
              <button type="button" class="plain" onClick={() => onChange(saved.filter((o) => o.at !== s.at))}>
                Remove
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function App() {
  const shared = useMemo(() => fromLink(location.hash), []);
  const [draft, setDraft] = useStored("poolcheck.draft", readDraft, shared);
  const [pool, setPool] = useStored("poolcheck.pool", readPool);
  const [saved, setSaved] = useStored("poolcheck.saved", readSaved);
  const [pro, setPro] = useState<Pro | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const [said, setSaid] = useState("");

  useEffect(() => {
    if (location.hash) history.replaceState(null, "", "/");
    loadPro().then(setPro, () => setFailed(true));
  }, []);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(""), 2600);
    return () => clearTimeout(timer);
  }, [said]);

  const place = (side: Side, role: Role, id: string | null) => setDraft((d) => ({ ...d, [side]: d[side].map((c, r) => (r === role ? id : c)) }));
  const picked = [...draft.mine, ...draft.theirs].filter((id) => id !== null);
  const blank = picked.length === 0 && pool.every((p) => p.length === 0);
  const full = draft.mine.every(Boolean) && draft.theirs.every(Boolean);

  const share = async () => {
    const link = toLink(draft);
    try {
      await navigator.clipboard.writeText(link);
      setSaid("Link copied");
    } catch {
      prompt("Copy this link", link);
    }
  };

  return (
    <>
      <section class="lead">
        <h1>Which of your champions fits this draft?</h1>
        <p>Put the picks on the board as they come in. Poolcheck compares the champions you play, side by side.</p>
        <div class="roles" role="radiogroup" aria-label="Your role">
          {ROLES.map((r) => (
            <button key={r} type="button" role="radio" aria-checked={draft.role === r} onClick={() => setDraft((d) => ({ ...d, role: r }))}>
              {ROLE_NAMES[r]}
            </button>
          ))}
        </div>
      </section>
      {blank && (
        <p class="start">
          New here?{" "}
          <button
            type="button"
            class="plain"
            onClick={() => {
              setDraft(example.draft);
              setPool(example.pool);
            }}
          >
            Load an example draft
          </button>
        </p>
      )}
      <div class="desk">
        <section class="board" aria-label="Draft board">
          <div class="sides">
            <h2 class="us">Your team</h2>
            <h2 class="them">Enemy team</h2>
          </div>
          <ol>
            {ROLES.map((r) => (
              <Lane key={r} role={r} draft={draft} pro={pro} onOpen={(side) => setOpen({ kind: "slot", side, role: r })} />
            ))}
          </ol>
          <p class="key">{failed ? "Pro game records didn't load. Refresh to try again." : "Each mark is one pro game between these two in that lane, colored by who won. Past 36 games, the marks become a bar."}</p>
          <div class="actions">
            <button
              type="button"
              disabled={!full}
              onClick={() => {
                setSaved((s) => [{ at: Date.now(), draft, won: null }, ...s]);
                setSaid("Saved below. Mark the result after the game.");
              }}
            >
              Save this draft
            </button>
            <button type="button" class="ghost" disabled={!picked.length} onClick={share}>
              Copy link
            </button>
            <button type="button" class="ghost" disabled={!picked.length} onClick={() => setDraft((d) => emptyDraft(d.role))}>
              Clear board
            </button>
            <span class="said" role="status">
              {said || (picked.length > 0 && !full ? "Fill all ten slots to save" : "")}
            </span>
          </div>
        </section>
        <PoolPanel
          draft={draft}
          pool={pool[draft.role]!}
          saved={saved}
          pro={pro}
          onEdit={() => setOpen({ kind: "pool" })}
          onPlace={(id) => place("mine", draft.role, id)}
        />
        <section class="comps" aria-labelledby="comps-title">
          <h2 id="comps-title">How the teams look</h2>
          <div>
            <Comp title="Your team" side="mine" draft={draft} />
            <Comp title="Enemy team" side="theirs" draft={draft} />
          </div>
        </section>
      </div>
      <History
        saved={saved}
        onChange={setSaved}
        onOpen={(d) => {
          setDraft(d);
          scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
      {open?.kind === "slot" && (
        <Picker
          title={`${open.side === "mine" ? "Your team" : "Enemy"}, ${ROLE_NAMES[open.role]!.toLowerCase()}`}
          role={open.role}
          taken={new Set(picked.filter((id) => id !== draft[open.side][open.role]))}
          canClear={draft[open.side][open.role] !== null}
          onPick={(id) => {
            place(open.side, open.role, id);
            setOpen(null);
          }}
          onClear={() => {
            place(open.side, open.role, null);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "pool" && (
        <Picker
          title={`Champions you play ${ROLE_NAMES[draft.role]!.toLowerCase()}`}
          role={draft.role}
          taken={new Set()}
          chosen={new Set(pool[draft.role])}
          onPick={(id) => setPool((p) => p.map((list, r) => (r !== draft.role ? list : list.includes(id) ? list.filter((c) => c !== id) : [...list, id])))}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

render(<App />, document.getElementById("app")!);

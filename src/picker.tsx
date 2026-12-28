import { useEffect, useRef, useState } from "preact/hooks";
import { champions, portrait, ROLE_NAMES, type Champion, type Role } from "./data";

const squash = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

export function Picker(props: {
  title: string;
  role: Role;
  taken: Set<string>;
  chosen?: Set<string>;
  canClear?: boolean;
  onPick: (id: string) => void;
  onClear?: () => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    box.current!.showModal();
    if (matchMedia("(hover: hover)").matches) search.current!.focus();
  }, []);

  const q = squash(query);
  const matches = champions.filter((c) => !q || squash(c.name).includes(q) || squash(c.id).includes(q));
  const usual = matches.filter((c) => (c.roles[props.role] ?? 0) >= 20).sort((a, b) => b.roles[props.role]! - a.roles[props.role]!);
  const ranked = q ? matches.sort((a, b) => Number(squash(b.name).startsWith(q)) - Number(squash(a.name).startsWith(q))) : [];
  const open = (c: Champion) => !props.taken.has(c.id);

  const grid = (list: Champion[]) => (
    <ul class="grid">
      {list.map((c) => (
        <li key={c.id}>
          <button type="button" disabled={!open(c)} aria-pressed={props.chosen ? props.chosen.has(c.id) : undefined} onClick={() => props.onPick(c.id)}>
            <img src={portrait(c.id)} alt="" width="56" height="56" loading="lazy" />
            <span>{c.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <dialog ref={box} class="picker" aria-label={props.title} onClose={props.onClose} onClick={(e) => e.target === box.current && box.current!.close()}>
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          const first = ranked.find(open);
          if (first) {
            props.onPick(first.id);
            setQuery("");
          }
        }}
      >
        <h2>{props.title}</h2>
        <button type="button" class="plain" onClick={() => box.current!.close()}>
          {props.chosen ? "Done" : "Close"}
        </button>
        <input
          ref={search}
          type="search"
          placeholder="Search champions"
          aria-label="Search champions"
          autocomplete="off"
          value={query}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        {props.canClear && (
          <button type="button" class="plain clear" onClick={props.onClear}>
            Empty this slot
          </button>
        )}
      </form>
      <div class="scroll">
        {q ? (
          ranked.length ? grid(ranked) : <p class="quiet">No champion matches "{query}".</p>
        ) : (
          <>
            <h3>Seen {ROLE_NAMES[props.role]!.toLowerCase()} in pro games</h3>
            {grid(usual)}
            <h3>Everyone</h3>
            {grid(champions)}
          </>
        )}
      </div>
    </dialog>
  );
}

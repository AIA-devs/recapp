import { useMemo, useState } from "react";
import type { Route } from "../data/address";
import { scenesOf, type SceneEntry } from "../data/scenes";
import type { Scheme } from "../product/library";
import { useView } from "../state/view";
import { Segmented } from "../ui/Segmented";
import { AnimationTile, SignSheet, type TileSettings } from "./Tile";

function grouped(entries: SceneEntry[]): { group: string; entries: SceneEntry[] }[] {
  const groups: { group: string; entries: SceneEntry[] }[] = [];
  for (const entry of entries) {
    const last = groups[groups.length - 1];
    if (last && last.group === entry.group) last.entries.push(entry);
    else groups.push({ group: entry.group, entries: [entry] });
  }
  return groups;
}

function anchor(group: string): string {
  return `group-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function Contents({ groups }: { groups: { group: string; entries: SceneEntry[] }[] }) {
  return (
    <nav className="catalog-contents" aria-label="Groups">
      {groups.map(({ group, entries }) => (
        <button key={group} type="button" className="ghost" onClick={() => document.getElementById(anchor(group))?.scrollIntoView({ block: "start" })}>
          {group} <span className="muted">{entries[0]?.number}</span>
        </button>
      ))}
    </nav>
  );
}

export function AnimationsPage({ route }: { route: Route }) {
  const view = useView();
  const [loop, setLoop] = useState(true);
  const groups = useMemo(() => grouped(scenesOf("animations")), []);
  const settings: TileSettings = { skin: view.skin, motion: view.motion, rate: view.rate };
  const wanted = route.path === "" ? "" : `anim/${route.path}`;
  return (
    <main className="catalog" data-testid="animations">
      <header className="catalog-head">
        <div>
          <h1>Every kind of animation, one at a time</h1>
          <p className="muted">
            Each tile is a tiny scene that plays one kind of action and starts over. Name a tile by its number, such as A06. "Open" shows it in the player, where the time slider works.
          </p>
        </div>
        <label className="check" title="Off: a tile plays only while the pointer is on it">
          <input type="checkbox" checked={loop} onChange={(event) => setLoop(event.target.checked)} />
          Play all that are on screen
        </label>
      </header>
      <Contents groups={groups} />
      {groups.map(({ group, entries }) => (
        <section key={group} id={anchor(group)} className="catalog-group">
          <h2>{group}</h2>
          <div className="tiles">
            {entries.map((entry) => (
              <AnimationTile key={entry.id} entry={entry} scheme={view.scheme} settings={settings} loop={loop} highlighted={entry.id === wanted} />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

type Themes = "both" | Scheme;

export function SignsPage({ route }: { route: Route }) {
  const view = useView();
  const [themes, setThemes] = useState<Themes>("both");
  const groups = useMemo(() => grouped(scenesOf("signs")), []);
  const settings: TileSettings = { skin: view.skin, motion: view.motion, rate: 1 };
  const schemes: readonly Scheme[] = themes === "both" ? ["light", "dark"] : [themes];
  const wanted = route.path === "" ? "" : `sign/${route.path}`;
  return (
    <main className="catalog" data-testid="signs">
      <header className="catalog-head">
        <div>
          <h1>Every sign: kinds, statuses, marks, badges and their combinations</h1>
          <p className="muted">Each sheet is one scene, standing still at one step, in both themes. Name a sheet by its number, such as S04. "Open" shows it in the player at full size.</p>
        </div>
        <Segmented
          label="Themes"
          value={themes}
          choices={[
            { value: "both", label: "Both themes" },
            { value: "light", label: "Light, wide" },
            { value: "dark", label: "Dark, wide" },
          ]}
          onChange={setThemes}
        />
      </header>
      <Contents groups={groups} />
      {groups.map(({ group, entries }) => (
        <section key={group} id={anchor(group)} className="catalog-group">
          <h2>{group}</h2>
          {entries.map((entry) => (
            <SignSheet key={entry.id} entry={entry} schemes={schemes} settings={settings} highlighted={entry.id === wanted} />
          ))}
        </section>
      ))}
    </main>
  );
}

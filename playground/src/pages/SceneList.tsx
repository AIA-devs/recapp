import { useEffect, useMemo, useRef, useState } from "react";
import { formatHash } from "../data/address";
import { BUILT_TEMPLATES, scenesOf, type SceneEntry, type Section } from "../data/scenes";

interface Bucket {
  title: string;
  note: string;
  groups: { title: string; entries: SceneEntry[] }[];
}

function bucketNote(section: Section, title: string): string {
  if (section !== "templates") return "";
  if (title === "deck") return "several scenes in a row";
  if (title === "composition") return "contract only";
  return BUILT_TEMPLATES.includes(title) ? "" : "not built";
}

function bucketsOf(section: Section, entries: SceneEntry[]): Bucket[] {
  const buckets: Bucket[] = [];
  for (const entry of entries) {
    const title = entry.bucket;
    let bucket = buckets.find((item) => item.title === title);
    if (!bucket) {
      bucket = { title, note: bucketNote(section, title), groups: [] };
      buckets.push(bucket);
    }
    const groupTitle = section === "templates" ? entry.group : "";
    let group = bucket.groups.find((item) => item.title === groupTitle);
    if (!group) {
      group = { title: groupTitle, entries: [] };
      bucket.groups.push(group);
    }
    group.entries.push(entry);
  }
  return buckets;
}

function shortName(entry: SceneEntry): string {
  if (entry.number) return entry.id.replace(/^[^/]+\//, "");
  if (entry.section === "generated") return entry.id.split("/").slice(2).join("/");
  return entry.id.split("/").slice(1).join("/");
}

function matches(entry: SceneEntry, wanted: string): boolean {
  return wanted === "" || `${entry.id} ${entry.title} ${entry.number ?? ""} ${entry.template}`.toLowerCase().includes(wanted);
}

export function SceneList({ section, current }: { section: Section; current: string }) {
  const [filter, setFilter] = useState("");
  const wanted = filter.trim().toLowerCase();
  const entries = useMemo(() => scenesOf(section).filter((entry) => matches(entry, wanted)), [section, wanted]);
  const buckets = useMemo(() => bucketsOf(section, entries), [section, entries]);
  const list = useRef<HTMLElement>(null);

  useEffect(() => {
    list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current, section]);

  return (
    <nav className="scene-list" aria-label="Scenes" data-testid="scene-list" ref={list}>
      <input className="scene-filter" type="search" placeholder={`Filter ${String(scenesOf(section).length)} scenes`} value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter the scenes" />
      {buckets.map((bucket) => (
        <details key={bucket.title} open={wanted !== "" || bucket.groups.some((group) => group.entries.some((entry) => entry.id === current)) || section !== "templates"}>
          <summary>
            <span className="bucket-title">{bucket.title}</span>
            <span className="bucket-count">
              {bucket.note ? `${bucket.note} · ` : ""}
              {bucket.groups.reduce((sum, group) => sum + group.entries.length, 0)}
            </span>
          </summary>
          {bucket.groups.map((group) => (
            <div key={group.title} className="scene-group">
              {group.title && <p className="scene-group-title">{group.title}</p>}
              <ul>
                {group.entries.map((entry) => (
                  <li key={entry.id}>
                    <a href={formatHash({ page: "scene", path: entry.id, query: {} })} aria-current={entry.id === current} title={`${entry.id} — ${entry.title}`}>
                      <span className="scene-name">
                        {entry.number && <b>{entry.number} </b>}
                        {shortName(entry)}
                      </span>
                      <span className="scene-title">{entry.section === "generated" ? `${entry.template} · ${entry.title}` : entry.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      ))}
      {entries.length === 0 && <p className="muted pad">Nothing matches.</p>}
    </nav>
  );
}

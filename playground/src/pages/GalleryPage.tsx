import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatHash, type Route } from "../data/address";
import { formatBytes, formatClock, pagesOf, parseClock, sceneOfGalleryPage, SECTION_TITLES, type GalleryPage as Page, type MediaFile, type MediaManifest } from "../data/media";
import { sceneById } from "../data/scenes";
import { linkTo, navigate } from "../state/route";
import { copyText } from "../ui/copy";

type Load = { status: "loading" } | { status: "ready"; manifest: MediaManifest } | { status: "missing" };

function url(file: MediaFile): string {
  return `/media/${file.path.split("/").map(encodeURIComponent).join("/")}`;
}

function routeOf(page: string, file?: string, time?: number): Route {
  const query: Record<string, string> = {};
  if (file) query["file"] = file;
  if (time !== undefined) query["t"] = formatClock(time);
  return { page: "gallery", path: page, query };
}

function refOf(file: MediaFile, time?: number): string {
  return `gallery/${file.path}${time === undefined ? "" : ` t=${formatClock(time)}`}`;
}

function CopyRef({ file, time, route }: { file: MediaFile; time?: () => number; route: () => Route }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="ghost accent"
      onClick={() => {
        void copyText(`${refOf(file, time?.())}  ${linkTo(route())}`).then((done) => {
          setCopied(done);
          window.setTimeout(() => setCopied(false), 1500);
        });
      }}
      title="Copy the address of this file and a link that opens it"
    >
      {copied ? "Copied" : "Copy ref and link"}
    </button>
  );
}

function Video({ page, file, start }: { page: Page; file: MediaFile; start: number | null }) {
  const video = useRef<HTMLVideoElement>(null);
  const [rate, setRate] = useState(1);
  const [time, setTime] = useState(start ?? 0);

  useEffect(() => {
    const element = video.current;
    if (element && start !== null) element.currentTime = start;
  }, [start]);

  useEffect(() => {
    if (video.current) video.current.playbackRate = rate;
  }, [rate]);

  return (
    <figure className="gallery-video" data-testid="video">
      <video ref={video} src={url(file)} controls preload="metadata" onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)} />
      <figcaption>
        <span className="player-ref">
          {refOf(file)} t={formatClock(time)}
        </span>
        <span className="muted">{formatBytes(file.bytes)}</span>
        <span className="spacer" />
        {[0.5, 1, 1.5, 2].map((value) => (
          <button key={value} type="button" className="ghost" aria-pressed={rate === value} onClick={() => setRate(value)}>
            {value}×
          </button>
        ))}
        <CopyRef file={file} time={() => video.current?.currentTime ?? 0} route={() => routeOf(page.path, file.name, video.current?.currentTime ?? 0)} />
      </figcaption>
    </figure>
  );
}

function Lightbox({ page, files, index, onMove, onClose }: { page: Page; files: MediaFile[]; index: number; onMove: (index: number) => void; onClose: () => void }) {
  const file = files[index];
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowRight") onMove(Math.min(index + 1, files.length - 1));
      else if (event.key === "ArrowLeft") onMove(Math.max(index - 1, 0));
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, files.length, onMove, onClose]);
  if (!file) return null;
  return (
    <div className="lightbox" role="dialog" aria-label={file.name} data-testid="lightbox">
      <header className="lightbox-bar">
        <span className="player-ref">{refOf(file)}</span>
        <span className="muted">
          {index + 1} of {files.length}
        </span>
        <span className="spacer" />
        <button type="button" className="ghost" disabled={index === 0} onClick={() => onMove(index - 1)} title="Previous (←)">
          Previous
        </button>
        <button type="button" className="ghost" disabled={index === files.length - 1} onClick={() => onMove(index + 1)} title="Next (→)">
          Next
        </button>
        <CopyRef file={file} route={() => routeOf(page.path, file.name)} />
        <a className="ghost link" href={url(file)} target="_blank" rel="noreferrer">
          Full size
        </a>
        <button type="button" className="ghost" onClick={onClose} title="Close (Esc)">
          Close
        </button>
      </header>
      <div className="lightbox-picture" onClick={onClose}>
        <img src={url(file)} alt={file.caption || file.name} />
      </div>
      {file.caption && <p className="lightbox-caption">{file.caption}</p>}
    </div>
  );
}

function PageView({ page, route }: { page: Page; route: Route }) {
  const images = useMemo(() => page.parts.flatMap((part) => part.files.filter((file) => file.kind === "image")), [page]);
  const wanted = route.query["file"];
  const open = wanted ? images.findIndex((file) => file.name === wanted || file.path.endsWith(`/${wanted}`)) : -1;
  const scene = sceneOfGalleryPage(page.path);
  const live = scene && sceneById(scene) ? scene : null;
  const show = useCallback((index: number) => navigate(routeOf(page.path, images[index]?.path.slice(page.path.length + 1))), [page, images]);
  const close = useCallback(() => navigate(routeOf(page.path)), [page]);

  return (
    <div className="gallery-main" data-testid="gallery-page">
      <header className="gallery-head">
        <div>
          <p className="panel-kicker">{SECTION_TITLES[page.section] ?? page.section}</p>
          <h1>{page.name}</h1>
          {page.note && <p className="muted">{page.note}</p>}
        </div>
        {live && (
          <a className="ghost accent link" href={formatHash({ page: "scene", path: live, query: {} })}>
            Open the live scene {live}
          </a>
        )}
      </header>
      {page.parts.map((part) => (
        <section key={part.title} className="gallery-part">
          {part.title && (
            <h2>
              {part.title} <span className="muted">{part.files.length}</span>
            </h2>
          )}
          {part.files
            .filter((file) => file.kind === "video")
            .map((file) => (
              <Video key={file.path} page={page} file={file} start={wanted === file.name ? parseClock(route.query["t"]) : null} />
            ))}
          <div className="thumbs" data-wide={part.files.length <= 4 || undefined}>
            {part.files
              .filter((file) => file.kind === "image")
              .map((file) => (
                <button key={file.path} type="button" className="thumb" onClick={() => show(images.indexOf(file))} title={file.caption || file.name}>
                  <img src={url(file)} alt="" loading="lazy" decoding="async" />
                  <span className="thumb-name">{file.name.replace(/\.png$/, "")}</span>
                  {file.caption && <span className="thumb-caption">{file.caption}</span>}
                </button>
              ))}
          </div>
          {part.files.some((file) => file.kind === "page") && (
            <ul className="gallery-pages">
              {part.files
                .filter((file) => file.kind === "page")
                .map((file) => (
                  <li key={file.path}>
                    <a href={url(file)} target="_blank" rel="noreferrer">
                      {file.name}
                    </a>
                  </li>
                ))}
            </ul>
          )}
        </section>
      ))}
      {open >= 0 && <Lightbox page={page} files={images} index={open} onMove={show} onClose={close} />}
    </div>
  );
}

export function GalleryPage({ route }: { route: Route }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  useEffect(() => {
    let current = true;
    fetch("/media/manifest.json")
      .then((response) => (response.ok ? (response.json() as Promise<MediaManifest>) : Promise.reject(new Error("missing"))))
      .then(
        (manifest) => current && setLoad({ status: "ready", manifest }),
        () => current && setLoad({ status: "missing" }),
      );
    return () => {
      current = false;
    };
  }, []);
  const pages = useMemo(() => (load.status === "ready" ? pagesOf(load.manifest) : []), [load]);
  const sections = useMemo(() => [...new Set(pages.map((page) => page.section))], [pages]);
  const current = pages.find((page) => page.path === route.path) ?? pages.find((page) => page.section.startsWith("04")) ?? pages[0];

  if (load.status !== "ready") {
    return (
      <main className="catalog">
        <p className="notice">{load.status === "loading" ? "Loading the list of files…" : "The export is not copied yet. Run npm run sync in playground/ and reload."}</p>
      </main>
    );
  }
  return (
    <div className="app-body" data-list>
      <nav className="scene-list" aria-label="Folders" data-testid="gallery-list">
        {sections.map((section) => (
          <details key={section} open>
            <summary>
              <span className="bucket-title">{SECTION_TITLES[section] ?? section}</span>
              <span className="bucket-count">{pages.filter((page) => page.section === section).reduce((sum, page) => sum + page.count, 0)}</span>
            </summary>
            <ul>
              {pages
                .filter((page) => page.section === section)
                .map((page) => (
                  <li key={page.path}>
                    <a href={formatHash(routeOf(page.path))} aria-current={page.path === current?.path}>
                      <span className="scene-name">{page.name}</span>
                      <span className="scene-title">
                        {page.count} files{page.note ? ` · ${page.note}` : ""}
                      </span>
                    </a>
                  </li>
                ))}
            </ul>
          </details>
        ))}
      </nav>
      {current ? <PageView key={current.path} page={current} route={route} /> : <p className="notice">The export has no files.</p>}
    </div>
  );
}

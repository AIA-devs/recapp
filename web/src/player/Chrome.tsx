import { queryWithTime } from "../../../src/player/timeline.js";
import { Logo } from "../Icon";
import { useRecaps } from "../recaps/RecapsProvider";
import { PanelToggle } from "../voice/MicButton";

export function Crumbs({ project, title }: { project: string; title: string }) {
  const parent = useRecaps()?.parent ?? null;
  return (
    <div className="crumbs" title={project ? `${project} / ${title}` : title} data-child={parent !== null || undefined}>
      {parent !== null && (
        <a className="crumbs-back" href={`/r/${encodeURIComponent(parent.id)}${queryWithTime("", parent.time)}`} data-testid="crumbs-back" title="Back to the recap this one goes deeper into">
          <span aria-hidden="true">&larr;</span> {parent.title ?? "The recap"}
        </a>
      )}
      {project !== "" && (
        <>
          <span className="crumbs-project">{project}</span>
          <span className="crumbs-slash" aria-hidden="true">
            /
          </span>
        </>
      )}
      <h1 className="crumbs-title">{title || "Preparing a recap of this thread"}</h1>
    </div>
  );
}

export function Chrome({ project, title, slot }: { project: string; title: string; slot: (element: HTMLElement | null) => void }) {
  return (
    <div className="chrome">
      <a className="brand" href="/" title="All recapps">
        <Logo />
      </a>
      <span className="chrome-divider" aria-hidden="true" />
      <Crumbs project={project} title={title} />
      <div className="chrome-address" ref={slot} />
      <PanelToggle />
    </div>
  );
}

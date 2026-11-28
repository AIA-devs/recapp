import type { ReactNode } from "react";
import { Logo } from "../Icon";
import { PanelToggle } from "../voice/MicButton";

export function Crumbs({ project, title }: { project: string; title: string }) {
  return (
    <div className="crumbs" title={project ? `${project} / ${title}` : title}>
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

export function Chrome({ project, title, slot, swap = null }: { project: string; title: string; slot: (element: HTMLElement | null) => void; swap?: ReactNode }) {
  return (
    <div className="chrome">
      <a className="brand" href="/" title="All recapps">
        <Logo />
      </a>
      <span className="chrome-divider" aria-hidden="true" />
      <Crumbs project={project} title={title} />
      {swap}
      <div className="chrome-address" ref={slot} />
      <PanelToggle />
    </div>
  );
}

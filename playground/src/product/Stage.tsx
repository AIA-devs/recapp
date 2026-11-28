import type { CSSProperties, ReactNode } from "react";

export type StageLayout = "browser" | "split" | "diagram";

export interface Viewport {
  width: number;
  height: number;
}

export const VIEWPORT: Viewport = { width: 1280, height: 800 };

export function Stage({ layout, viewport, screen, side, phoneHeight }: { layout: StageLayout; viewport: Viewport; screen: ReactNode; side: ReactNode; phoneHeight?: number }) {
  const style = { "--frame-ratio": viewport.width / viewport.height, ...(phoneHeight ? { "--phone-height": `${String(phoneHeight)}px` } : {}) } as CSSProperties;
  return (
    <div className="stage" data-layout={layout} data-phone={phoneHeight ? "" : undefined} style={style} data-testid="stage">
      {layout !== "diagram" && <div className="stage-cell stage-screen">{screen}</div>}
      {side !== null && <div className="stage-cell stage-side">{side}</div>}
    </div>
  );
}

export function BrowserFrame({ address, children }: { address: string; children: ReactNode }) {
  return (
    <div className="browser">
      <div className="address">
        <span className="lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="address-text" data-testid="address" title={address}>
          {address}
        </span>
      </div>
      {children}
    </div>
  );
}

import { useState, type CSSProperties } from "react";
import type { Gallery } from "../../../src/player/frame.js";
import { pictureUrl } from "../api";

export function GalleryView({ gallery, recapId }: { gallery: Gallery; recapId: string }) {
  const [shapes, setShapes] = useState<Record<string, number>>({});
  const measure = (file: string, image: HTMLImageElement | null) => {
    if (!image || image.naturalWidth <= 0 || image.naturalHeight <= 0) return;
    const shape = image.naturalWidth / image.naturalHeight;
    setShapes((before) => (before[file] === shape ? before : { ...before, [file]: shape }));
  };
  return (
    <figure className="diagram gallery" data-testid="gallery" data-count={gallery.images.length}>
      <div className="gallery-row">
        {gallery.images.map((image) => (
          <div className="gallery-item" key={image.file} data-testid="gallery-item" style={{ "--shape": shapes[image.file] ?? 1 } as CSSProperties}>
            {image.label !== "" && <span className="gallery-label">{image.label}</span>}
            <img
              ref={(element) => {
                if (element?.complete) measure(image.file, element);
              }}
              className="gallery-image"
              src={pictureUrl(recapId, image.file)}
              alt={image.label}
              draggable={false}
              onLoad={(event) => measure(image.file, event.currentTarget)}
            />
          </div>
        ))}
      </div>
      {gallery.caption !== "" && <figcaption className="diagram-caption">{gallery.caption}</figcaption>}
    </figure>
  );
}

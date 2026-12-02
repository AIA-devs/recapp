import type { Gallery } from "../../../src/player/frame.js";
import { pictureUrl } from "../api";

export function GalleryView({ gallery, recapId }: { gallery: Gallery; recapId: string }) {
  return (
    <figure className="diagram gallery" data-testid="gallery" data-count={gallery.images.length}>
      <div className="gallery-row">
        {gallery.images.map((image) => (
          <div className="gallery-item" key={image.file} data-testid="gallery-item">
            {image.label !== "" && <span className="gallery-label">{image.label}</span>}
            <img className="gallery-image" src={pictureUrl(recapId, image.file)} alt={image.label} draggable={false} />
          </div>
        ))}
      </div>
      {gallery.caption !== "" && <figcaption className="diagram-caption">{gallery.caption}</figcaption>}
    </figure>
  );
}

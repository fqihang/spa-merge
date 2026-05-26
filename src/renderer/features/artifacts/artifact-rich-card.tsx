import type { ArtifactRichBody, ArtifactRichMedia } from "../../../shared/artifact-rich-body";
import { buildLeadImageUrl } from "../../utils/lead-utils";

interface ArtifactRichCardProps {
  body: ArtifactRichBody;
  apiBase: string;
}

export function ArtifactRichCard({ body, apiBase }: ArtifactRichCardProps) {
  const visibleMedia = body.media.filter((media) => media.role === "evidence_visible" || media.role === "inspiration_visible");
  const collapsedMedia = body.media.filter((media) => media.role === "source_collapsed" || media.role === "context_collapsed");

  return (
    <article className="artifact-rich-card">
      <header className="artifact-rich-card__header">
        <div>
          <p className="artifact-rich-card__eyebrow">{body.type.replace("_", " ")}</p>
          <h2>{body.title}</h2>
        </div>
        {body.reason ? <p className="artifact-rich-card__reason">{body.reason}</p> : null}
      </header>

      {visibleMedia.length > 0 ? (
        <div className="artifact-rich-card__media-grid">
          {visibleMedia.map((media) => (
            <ArtifactMedia key={media.id} media={media} apiBase={apiBase} />
          ))}
        </div>
      ) : null}

      <div className="artifact-rich-card__sections">
        {body.sections.map((section) => (
          <section key={section.id} className={`artifact-rich-card__section artifact-rich-card__section--${section.tone ?? "plain"}`}>
            <h3>{section.title}</h3>
            {section.body.split(/\n{2,}/).map((paragraph, index) => (
              <p key={`${section.id}-${index}`}>{paragraph}</p>
            ))}
          </section>
        ))}
      </div>

      {body.topic_names.length > 0 || body.tags.length > 0 ? (
        <footer className="artifact-rich-card__chips">
          {[...body.topic_names, ...body.tags].map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </footer>
      ) : null}

      {collapsedMedia.length > 0 ? (
        <details className="artifact-rich-card__sources">
          <summary>Source attachments</summary>
          <div className="artifact-rich-card__media-list">
            {collapsedMedia.map((media) => (
              <ArtifactMedia key={media.id} media={media} apiBase={apiBase} />
            ))}
          </div>
        </details>
      ) : null}
    </article>
  );
}

function ArtifactMedia({ media, apiBase }: { media: ArtifactRichMedia; apiBase: string }) {
  if (media.kind === "image" && media.url) {
    const src = media.url.startsWith("http") || media.url.startsWith("/") ? media.url : buildLeadImageUrl(apiBase, media.url);
    return (
      <figure className="artifact-rich-card__media">
        <img src={src} alt={media.alt || media.filename || "Artifact image"} />
        {media.filename ? <figcaption>{media.filename}</figcaption> : null}
      </figure>
    );
  }

  if (media.kind === "link" && media.url) {
    return (
      <a className="artifact-rich-card__attachment" href={media.url}>
        {media.filename || media.url}
      </a>
    );
  }

  return <span className="artifact-rich-card__attachment">{media.filename || media.alt || "Attachment"}</span>;
}

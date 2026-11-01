/**
 * Typographic "spec card" standing in for a project image: an icon, a mono
 * label, and the real artifact (an endpoint, an author line, a patent
 * number) set like a document. Fills .pq-show-media, so the panel layout
 * is identical to the old image version.
 */
export const ProjectTile = ({ icon: Icon, label, artifact, cite, sub, long }) => {
  /* The citation chip stays glued to the last word, never alone on a line. */
  const cut = artifact.lastIndexOf(" ") + 1;

  return (
    <div className="pq-tile">
      <div className="pq-tile-top">
        <Icon className="pq-tile-icon" size={28} aria-hidden="true" />
        <span className="pq-tile-label">{label}</span>
      </div>
      <div className="pq-tile-body">
        <span className="pq-tile-rule" aria-hidden="true" />
        <p className={`pq-tile-artifact${long ? " pq-tile-artifact-long" : ""}`}>
          {cite ? (
            <>
              {artifact.slice(0, cut)}
              <span className="pq-tile-nowrap">
                {artifact.slice(cut)}
                <span className="pq-cite">{cite}</span>
              </span>
            </>
          ) : (
            artifact
          )}
        </p>
        <p className="pq-tile-sub">{sub}</p>
      </div>
    </div>
  );
};

import React, { useEffect } from "react";

export function ArchiveDrawer({ isOpen, onClose, history, onLoadSpecimen }) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="archive-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Specimen Rotation Vault"
      >
        <div className="drawer-header">
          <div className="drawer-header-left">
            <span className="drawer-tag">ROTATION VAULT</span>
            <h2 className="drawer-title">Generated Specimens</h2>
            <p className="drawer-caption">
              Synchronized 10-slot rotation stream. Oldest entries cycle out automatically.
            </p>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close archive"
          >
            ✕
          </button>
        </div>

        <div className="drawer-content">
          {history.length === 0 ? (
            <div className="archive-empty">
              <span className="empty-glyph">∅</span>
              <p className="empty-title">Vault Empty</p>
              <span className="empty-sub">
                Formulate an animation prompt in the atelier. Your rendered MP4s and Manim scripts will materialize here.
              </span>
            </div>
          ) : (
            <div className="specimen-list">
              {history.map((specimen, idx) => (
                <article key={specimen.jobId || idx} className="specimen-card">
                  <div className="specimen-meta">
                    <span className="specimen-index">
                      {String(idx + 1).padStart(2, "0")} {"//"}
                    </span>
                    <span className="specimen-ratio">{specimen.aspectRatio || "16:9"}</span>
                    <span className="specimen-time">{specimen.timestamp}</span>
                  </div>

                  <p className="specimen-prompt">"{specimen.prompt}"</p>

                  <div className="specimen-actions">
                    <button
                      type="button"
                      className="btn-specimen-action primary"
                      onClick={() => {
                        onLoadSpecimen(specimen);
                        onClose();
                      }}
                    >
                      ▶ VIEW & EDIT CODE
                    </button>
                    {specimen.videoUrl && (
                      <a
                        href={specimen.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        download={`${specimen.jobId || "morphly_specimen"}.mp4`}
                        className="btn-specimen-action secondary"
                      >
                        ⬇ MP4 STREAM
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="drawer-footer">
          <span className="drawer-capacity">
            CAPACITY: {history.length} / 10 SPECIMENS RETAINED
          </span>
        </div>
      </aside>
    </div>
  );
}

import React, { useState, useEffect } from "react";

export function StudioNavbar({ archiveCount, onOpenArchive, onScrollToStudio }) {
  const [gmtTime, setGmtTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setGmtTime(
        now.toUTCString().slice(17, 25) + " UTC"
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="atelier-navbar">
      <div className="navbar-left">
        <a href="#hero" className="brand-lockup">
          <span className="brand-glyph">∿</span>
          <span className="brand-title">MORPHLY</span>
          <span className="brand-sub">STUDIO // 2.0</span>
        </a>
      </div>

      <div className="navbar-center">
        <div className="gmt-clock">{gmtTime}</div>
      </div>

      <div className="navbar-right">
        <button
          type="button"
          className="btn-archive-trigger"
          onClick={onOpenArchive}
          title="Open specimen rotation archive"
        >
          <span className="archive-bracket">[</span>
          <span className="archive-label">ARCHIVE</span>
          <span className="archive-count">{archiveCount}/10</span>
          <span className="archive-bracket">]</span>
        </button>

        <button
          type="button"
          className="btn-tactile-nav"
          onClick={onScrollToStudio}
        >
          OPEN CONSOLE ↵
        </button>
      </div>
    </header>
  );
}

export const AtelierNavbar = StudioNavbar;

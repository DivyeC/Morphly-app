import React from "react";

const MARQUEE_ITEMS = [
  "AUTONOMOUS MATHEMATICAL CHOREOGRAPHY",
  "MANIM COMMUNITY EDITION v0.18",
  "HEADLESS DOCKER COMPILATION",
  "60FPS H.264 VECTOR STREAM",
  "LATEX FORMULA RENDERING",
  "10-SLOT SYNCHRONIZED ROTATION",
  "16:9 CINEMA & 9:16 KINETIC SHORTS",
];

export function KineticMarquee() {
  return (
    <div className="kinetic-marquee-container" aria-hidden="true">
      <div className="marquee-track">
        {MARQUEE_ITEMS.concat(MARQUEE_ITEMS).map((item, idx) => (
          <div key={idx} className="marquee-item">
            <span className="marquee-glyph">∿</span>
            <span className="marquee-text">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

import React from "react";
import { TiltCard } from "./TiltCard";
import { Link } from "react-router-dom";

export function BentoShowcase() {
  return (
    <section className="bento-section">
      <div className="section-header-row">
        <div className="section-tag-group">
          <span className="section-index-marker">{"// 02"}</span>
          <span className="section-tag">SPATIAL CAPABILITIES</span>
        </div>
        <h2 className="section-headline">Architected for Mathematical Depth</h2>
        <p className="section-description">
          A high-performance animation framework built for publication-grade mathematical reasoning, responsive 3D spatial depth, and cross-format publication.
        </p>
      </div>

      <div className="bento-grid">
        {/* Card 1: Dual-Format Cinema & Mobile Kinetics (Wide) */}
        <TiltCard
          className="bento-card card-wide"
          cursorLabel="GEOMETRY"
          maxTilt={8}
        >
          <div className="bento-card-top">
            <span className="bento-tag">DUAL-RATIO PROJECTION</span>
            <span className="bento-num">01</span>
          </div>

          <div className="bento-ratio-visual">
            <div className="ratio-box cinema">
              <span className="ratio-label">16:9 CINEMA</span>
              <span className="ratio-sub">1920 × 1080 · PRESENTATIONS &amp; PAPERS</span>
            </div>
            <div className="ratio-box vertical">
              <span className="ratio-label">9:16 VERTICAL</span>
              <span className="ratio-sub">1080 × 1920 · TIKTOK &amp; SHORTS</span>
            </div>
          </div>

          <h3 className="bento-title">Multi-Format Vector Choreography</h3>
          <p className="bento-desc">
            Autonomous frame compensation dynamically repositions equations, axes, and coordinate labels for widescreen monitors or vertical mobile viewports.
          </p>
        </TiltCard>

        {/* Card 2: Code Studio & In-Browser Re-compilation */}
        <TiltCard
          className="bento-card"
          cursorLabel="CODE STUDIO"
          maxTilt={12}
        >
          <div className="bento-card-top">
            <span className="bento-tag">AST SYNTHESIS</span>
            <span className="bento-num">02</span>
          </div>

          <div className="code-mini-preview">
            <div className="code-line"><span className="code-kw">from</span> manim <span className="code-kw">import</span> *</div>
            <div className="code-line"><span className="code-kw">class</span> <span className="code-fn">Main</span>(Scene):</div>
            <div className="code-line indent">curve = FunctionGraph(...)</div>
            <div className="code-line indent">self.play(Create(curve))</div>
          </div>

          <h3 className="bento-title">In-Browser Code Atelier</h3>
          <p className="bento-desc">
            Directly inspect, edit, and re-compile generated ManimCE scripts with one click without re-prompting the AI.
          </p>
        </TiltCard>

        {/* Card 3: 10-Slot Synchronized Cloud Rotation */}
        <TiltCard
          className="bento-card"
          cursorLabel="ROTATION"
          maxTilt={12}
        >
          <div className="bento-card-top">
            <span className="bento-tag">STREAM CDN</span>
            <span className="bento-num">03</span>
          </div>

          <div className="rotation-mini-graphic">
            <div className="slot-pill active">SLOT 01 // LIVE</div>
            <div className="slot-pill">SLOT 02 // CACHED</div>
            <div className="slot-pill">SLOT 03 // CACHED</div>
            <div className="slot-pill ghost">SLOT 10 // ROTATED</div>
          </div>

          <h3 className="bento-title">10-Slot Synchronized Rotation</h3>
          <p className="bento-desc">
            GitHub Actions syncs with GitHub Pages CDN to retain strictly the 10 most recent videos, eliminating repository storage bloat.
          </p>
        </TiltCard>

        {/* Card 4: Interactive Launch Action Card */}
        <TiltCard
          className="bento-card card-accent"
          cursorLabel="LAUNCH"
          maxTilt={10}
        >
          <div className="bento-card-top">
            <span className="bento-tag accent">CONSOLE WORKSPACE</span>
            <span className="bento-num">04</span>
          </div>

          <div className="launch-card-content">
            <span className="launch-glyph">∿</span>
            <h3 className="bento-title">Step Inside the Atelier</h3>
            <p className="bento-desc">
              Formulate your mathematical thesis in plain English and watch cloud runners compile 60fps vector animations in real time.
            </p>
            <Link to="/console" className="btn-bento-launch">
              ENTER CONSOLE WORKSPACE ↵
            </Link>
          </div>
        </TiltCard>
      </div>
    </section>
  );
}

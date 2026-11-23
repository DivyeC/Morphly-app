import React from "react";

const PIPELINE_STAGES = [
  {
    num: "01",
    title: "NATURAL REASONING & AST MAPPING",
    description:
      "Your prompt is parsed by an instruction-tuned LLM engine engineered specifically for ManimCE v0.18. It generates syntax-hardened Python AST without legacy constructs.",
    telemetry: "LATENCY: ~1.8s · OUTPUT: PURE PYTHON",
  },
  {
    num: "02",
    title: "CLOUD DOCKER WORKFLOW DISPATCH",
    description:
      "The generated script is committed to a dedicated core repository, triggering an isolated GitHub Actions virtual machine running headless Ubuntu with Cairo & FFmpeg.",
    telemetry: "CONTAINER: UBUNTU-LATEST · CAIRO GRAPHICS",
  },
  {
    num: "03",
    title: "LATEX & 60FPS VECTOR COMPILATION",
    description:
      "Manim Community Edition compiles LaTeX math formulas, draws parametric bezier curves, and interpolates transformation matrix frames at 60fps.",
    telemetry: "OUTPUT: H.264 MP4 · 480P / 720P / 1080P",
  },
  {
    num: "04",
    title: "10-SLOT SYNCHRONIZED ROTATION",
    description:
      "The compiled MP4 is deployed directly to GitHub Pages CDN with zero history bloat. The runner pulls the live branch, prunes older files, and guarantees strictly the last 10 unique videos are retained.",
    telemetry: "CDN: GITHUB PAGES · ROTATION: STRICT LIFO 10",
  },
];

export function KineticPipeline() {
  return (
    <section className="pipeline-section">
      <div className="section-header-row">
        <div className="section-tag-group">
          <span className="section-index-marker">{"// 04"}</span>
          <span className="section-tag">ARCHITECTURE</span>
        </div>
        <h2 className="section-headline">The Distributed Kinetic Pipeline</h2>
        <p className="section-description">
          A four-stage asynchronous engine executing between natural language thought, cloud compilation, and CDN delivery.
        </p>
      </div>

      <div className="pipeline-grid">
        {PIPELINE_STAGES.map((stage) => (
          <div key={stage.num} className="pipeline-card">
            <div className="pipeline-card-top">
              <span className="pipeline-num">{stage.num}</span>
              <span className="pipeline-pulse-marker">●</span>
            </div>
            <h3 className="pipeline-title">{stage.title}</h3>
            <p className="pipeline-desc">{stage.description}</p>
            <div className="pipeline-telemetry">
              <code>{stage.telemetry}</code>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

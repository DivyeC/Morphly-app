import React, { useState } from "react";

const DOMAINS = [
  {
    index: "01",
    domain: "CALCULUS & CONTINUOUS FLUX",
    subtitle: "Differential Geometry · Dynamic Tangent Bounds · Contour Integrals",
    formula: "f'(x) = lim_{h→0} \\frac{f(x+h) - f(x)}{h}",
    prompt:
      "Show a parabola y = x^2 with a moving tangent line and dynamic slope triangle updating in real time with the derivative formula.",
    complexity: "STANDARD",
  },
  {
    index: "02",
    domain: "LINEAR MAPS & SPECTRAL BASES",
    subtitle: "Shear Transformations · Eigenvector Invariance · Matrix Projections",
    formula: "A \\vec{v} = \\lambda \\vec{v}",
    prompt:
      "Show a 2D Cartesian grid getting sheared by a 2x2 matrix [[1.5, 0.5], [0, 1.2]], highlighting two invariant eigenvectors in gold and cyan.",
    complexity: "ADVANCED",
  },
  {
    index: "03",
    domain: "FOURIER HARMONICS & WAVEFIELDS",
    subtitle: "Epicyclic Decomposition · Frequency Phasors · Interference Trajectories",
    formula: "\\hat{f}(\\xi) = \\int_{-\\infty}^{\\infty} f(x) e^{-2\\pi i x \\xi} dx",
    prompt:
      "Show a square wave constructed from rotating Fourier epicycles with 4 harmonic circles rotating and drawing the waveform.",
    complexity: "HIGH DENSITY",
  },
  {
    index: "04",
    domain: "NEURAL MANIFOLDS & TENSORS",
    subtitle: "Layer Activations · Forward Propagation Flow · Latent Hyperplanes",
    formula: "\\mathbf{z}^{(l+1)} = \\sigma(\\mathbf{W}^{(l)} \\mathbf{a}^{(l)} + \\mathbf{b}^{(l)})",
    prompt:
      "Draw a 3-layer neural network with glowing connections transmitting pulse signals from input layer to output classification node.",
    complexity: "COMPLEX GRAPH",
  },
];

export function TaxonomyIndex({ onSelectPrompt }) {
  const [hoveredIdx, setHoveredIdx] = useState(0);

  return (
    <section className="taxonomy-section">
      <div className="section-header-row">
        <div className="section-tag-group">
          <span className="section-index-marker">{"// 03"}</span>
          <span className="section-tag">MATHEMATICAL TAXONOMY</span>
        </div>
        <h2 className="section-headline">Curated Generative Disciplines</h2>
        <p className="section-description">
          Hover over any discipline to examine mathematical geometry. Click any formulation to inject it directly into the Atelier workspace.
        </p>
      </div>

      <div className="taxonomy-grid">
        {/* Left: Interactive Swiss Index List */}
        <div className="taxonomy-list">
          {DOMAINS.map((d, i) => {
            const isHovered = hoveredIdx === i;
            return (
              <div
                key={d.index}
                className={`taxonomy-row ${isHovered ? "active" : ""}`}
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => onSelectPrompt(d.prompt)}
              >
                <div className="taxonomy-row-main">
                  <span className="taxonomy-num">{d.index}</span>
                  <div className="taxonomy-titles">
                    <h3 className="taxonomy-name">{d.domain}</h3>
                    <span className="taxonomy-sub">{d.subtitle}</span>
                  </div>
                </div>
                <div className="taxonomy-row-right">
                  <span className="taxonomy-complexity">{d.complexity}</span>
                  <span className="taxonomy-arrow">→</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Specimen Preview Card (Zero Reflow) */}
        <div className="taxonomy-preview-panel">
          <div className="preview-specimen-box">
            <div className="specimen-box-header">
              <span className="specimen-badge">ACTIVE SPECIMEN SPECIFICATION</span>
              <span className="specimen-id">REF // {DOMAINS[hoveredIdx].index}</span>
            </div>

            <div className="specimen-formula-row">
              <span className="specimen-formula-label">GOVERNING RELATION:</span>
              <code className="specimen-formula">{DOMAINS[hoveredIdx].formula}</code>
            </div>

            <div className="specimen-prompt-preview">
              <span className="specimen-prompt-label">SYNTHESIS PROMPT:</span>
              <p className="specimen-prompt-text">
                "{DOMAINS[hoveredIdx].prompt}"
              </p>
            </div>

            <div className="specimen-box-footer">
              <button
                type="button"
                className="btn-inject-formulation"
                onClick={() => onSelectPrompt(DOMAINS[hoveredIdx].prompt)}
              >
                LOAD FORMULATION INTO CONSOLE ↵
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

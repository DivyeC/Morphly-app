import React from "react";
import { useNavigate, Link } from "react-router-dom";
import { MathCenterpiece3D } from "../components/MathCenterpiece3D";
import { MagneticButton } from "../components/MagneticButton";
import { KineticMarquee } from "../components/KineticMarquee";
import { BentoShowcase } from "../components/BentoShowcase";
import { TaxonomyIndex } from "../components/TaxonomyIndex";
import { KineticPipeline } from "../components/KineticPipeline";

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="page-wrapper landing-page">
      {/* Pinned Architectural Header */}
      <header className="atelier-navbar">
        <div className="navbar-left">
          <Link to="/" className="brand-lockup">
            <span className="brand-glyph">∿</span>
            <span className="brand-title">MORPHLY</span>
            <span className="brand-sub">ATELIER // 2.0</span>
          </Link>
        </div>

        <div className="navbar-center">
          <div className="telemetry-pill">
            <span className="pulse-dot" />
            <span className="telemetry-text">NODE ACTIVE // MANIM_CE v0.18</span>
          </div>
          <span className="landing-nav-tag">PUBLICATION-GRADE ANIMATION ENGINE</span>
        </div>

        <div className="navbar-right">
          <Link
            to="/console"
            className="btn-tactile-nav"
            data-cursor="LAUNCH"
          >
            OPEN CONSOLE ↵
          </Link>
        </div>
      </header>

      {/* 01 // HERO MANIFESTO & INTERACTIVE 3D CENTERPIECE */}
      <section className="hero-manifesto-section">
        <div className="hero-meta-strip">
          <span className="hero-index-tag">{"// 01"} &nbsp; MANIFESTO &amp; SPATIAL CORE</span>
          <span className="hero-tech-tag">WEBGL 3D MANIFOLD · 60FPS VECTOR COMPILER</span>
          <span className="hero-status-tag">CLOUD RUNNER DISPATCH</span>
        </div>

        <div className="hero-spatial-grid">
          {/* Left Wing: Editorial Manifesto & Magnetic CTA */}
          <div className="hero-editorial-column">
            <div className="hero-masked-wrapper">
              <h1 className="hero-manifesto-title">
                <span className="mask-line">
                  <span className="mask-inner">Where mathematical</span>
                </span>
                <span className="mask-line">
                  <span className="mask-inner serif-italic">intuition crystallizes</span>
                </span>
                <span className="mask-line">
                  <span className="mask-inner">into motion.</span>
                </span>
              </h1>
            </div>

            <p className="hero-description">
              Transform natural language statements and formulas into publication-grade mathematical choreography. Powered by 3Blue1Brown’s Manim Community Edition, headless cloud workers, and a synchronized 10-slot CDN stream.
            </p>

            <div className="hero-cta-cluster">
              <MagneticButton
                className="btn-primary-magnetic"
                cursorLabel="LAUNCH"
                onClick={() => navigate("/console")}
              >
                ENTER CONSOLE WORKSPACE ↵
              </MagneticButton>

              <div className="hero-specs-badge">
                <span className="spec-item">OUTPUT: 60FPS H.264</span>
                <span className="spec-divider">/</span>
                <span className="spec-item">16:9 &amp; 9:16 KINETIC</span>
              </div>
            </div>
          </div>

          {/* Right Wing: Interactive 3D Centerpiece Sculpture */}
          <div className="hero-3d-column">
            <MathCenterpiece3D />
          </div>
        </div>
      </section>

      {/* Kinetic Infinite Telemetry Marquee */}
      <KineticMarquee />

      {/* 02 // 3D PERSPECTIVE TILT BENTO SHOWCASE */}
      <BentoShowcase />

      {/* 03 // MATHEMATICAL TAXONOMY (INTERACTIVE HOVER INDEX) */}
      <TaxonomyIndex
        onSelectPrompt={(selectedPrompt) => {
          navigate(`/console?prompt=${encodeURIComponent(selectedPrompt)}`);
        }}
      />

      {/* 04 // DISTRIBUTED KINETIC PIPELINE */}
      <KineticPipeline />

      {/* 05 // COLOPHON & ARCHITECTURAL FOOTER */}
      <footer className="colophon-footer">
        <div className="footer-top-row">
          <div className="footer-brand-column">
            <span className="footer-logo">MORPHLY // ATELIER 2.0</span>
            <p className="footer-tagline">
              Autonomous mathematical animation synthesis engineered for researchers, educators, and creators.
            </p>
          </div>

          <div className="footer-links-column">
            <span className="footer-heading">NAVIGATION</span>
            <ul className="footer-list">
              <li><Link to="/console">Interactive Console</Link></li>
              <li><a href="#hero">Manifesto &amp; Spatial Core</a></li>
              <li><a href="#bento">Bento Architecture</a></li>
              <li><a href="#taxonomy">Mathematical Taxonomy</a></li>
            </ul>
          </div>

          <div className="footer-links-column">
            <span className="footer-heading">TECHNOLOGIES</span>
            <ul className="footer-list">
              <li>Three.js &amp; WebGL Core</li>
              <li>Manim Community Edition v0.18</li>
              <li>OpenRouter LLM AST Pipeline</li>
              <li>GitHub Pages 10-Slot Rotation CDN</li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom-row">
          <span className="footer-copyright">
            © {new Date().getFullYear()} MORPHLY ATELIER. ALL SPECIMENS SYNCHRONIZED.
          </span>
          <span className="footer-build">
            ROUTING // MULTI-PAGE HIGH-CRAFT ARCHITECTURE
          </span>
        </div>
      </footer>
    </div>
  );
}

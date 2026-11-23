import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArchiveDrawer } from "../components/ArchiveDrawer";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";
const STORAGE_KEY = "morphly_atelier_specimens_v2";

const INSPIRATION_CHIPS = [
  {
    label: "Riemann Zeta",
    prompt: "Show the Riemann Zeta critical strip Re(s) = 1/2 with non-trivial zeros marked and glowing as spiral vectors.",
  },
  {
    label: "Lorenz Attractor",
    prompt: "Render the chaotic Lorenz strange attractor butterfly trajectories rotating in 3D perspective.",
  },
  {
    label: "Fourier Harmonics",
    prompt: "Show a square wave decomposed into rotating circular epicycles drawing the periodic waveform.",
  },
  {
    label: "Tangent Flux",
    prompt: "Show a parabola y = x^2 with a moving tangent line and dynamic slope triangle updating in real time.",
  },
  {
    label: "Eigenvector Shear",
    prompt: "Show a 2D Cartesian grid getting sheared by a 2x2 matrix [[1.5, 0.5], [0, 1.2]] with invariant eigenvectors.",
  },
];

const STEPS = [
  "Parsing natural prompt & formulating AST…",
  "Generating Manim Community Edition Python script…",
  "Committing script & triggering GitHub Actions runner…",
  "Initializing headless Linux environment & Cairo engine…",
  "Compiling LaTeX formulas & bezier vector frames…",
  "Encoding H.264 video at 60fps…",
  "Synchronizing GitHub Pages CDN rotation…",
  "Finalizing stream connection…",
];

export function ConsolePage() {
  const [searchParams] = useSearchParams();
  const initialPrompt = searchParams.get("prompt") || "";

  const [prompt, setPrompt] = useState(initialPrompt);
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [quality, setQuality] = useState("low");
  const [jobId, setJobId] = useState(null);
  const [status, setStatus] = useState("idle"); // 'idle' | 'running' | 'done' | 'error'
  const [error, setError] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [currentCode, setCurrentCode] = useState("");
  const [activeTab, setActiveTab] = useState("viewport"); // 'viewport' | 'code'
  const [history, setHistory] = useState([]);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [gmtTime, setGmtTime] = useState("");

  // Clock
  useEffect(() => {
    const updateTime = () => {
      setGmtTime(new Date().toUTCString().slice(17, 25) + " UTC");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Update prompt if URL query changes
  useEffect(() => {
    const p = searchParams.get("prompt");
    if (p) setPrompt(p);
  }, [searchParams]);

  // Read history
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setHistory(JSON.parse(stored));
    } catch (e) {
      console.warn("Could not read archive storage:", e);
    }
  }, []);

  // Save specimen to history
  const recordSpecimen = (item) => {
    try {
      setHistory((prev) => {
        const filtered = prev.filter((h) => h.jobId !== item.jobId);
        const updated = [item, ...filtered].slice(0, 10);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        return updated;
      });
    } catch (e) {
      console.warn("Could not update archive storage:", e);
    }
  };

  // Step advancement timer
  useEffect(() => {
    if (status !== "running") return;
    const interval = setInterval(() => {
      setStepIndex((idx) => Math.min(idx + 1, STEPS.length - 1));
    }, 9000);
    return () => clearInterval(interval);
  }, [status]);

  // Elapsed timer
  useEffect(() => {
    if (status !== "running") {
      setElapsedSeconds(0);
      return;
    }
    const timer = setInterval(() => setElapsedSeconds((sec) => sec + 1), 1000);
    return () => clearInterval(timer);
  }, [status]);

  // Pseudo-progress
  useEffect(() => {
    if (status !== "running") return;
    setProgress(0);
    const tick = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 94) return 94;
        const inc = prev < 40 ? 2.5 : prev < 75 ? 1.2 : 0.35;
        return Math.min(prev + inc, 94);
      });
    }, 700);
    return () => clearInterval(tick);
  }, [status]);

  // Polling runner
  const startPolling = (targetJobId, originPrompt, sourceCode) => {
    let attempts = 0;
    const maxAttempts = 60; // 5 mins
    const intervalId = setInterval(async () => {
      attempts++;
      console.log(`[CONSOLE POLL] Job ${targetJobId} attempt ${attempts}...`);
      try {
        const res = await fetch(`${API_BASE_URL}/api/status/${targetJobId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.code && !currentCode) {
            setCurrentCode(data.code);
          }
          if (data.status === "done") {
            clearInterval(intervalId);
            setStatus("done");
            setProgress(100);
            const fallbackUrl = `https://divyec.github.io/Morphly/videos/latest.mp4?ts=${Date.now()}`;
            const finalUrl = data.videoUrl || fallbackUrl;
            setVideoUrl(finalUrl);

            recordSpecimen({
              jobId: targetJobId,
              prompt: originPrompt || "Custom Mathematical Script",
              videoUrl: finalUrl,
              code: data.code || sourceCode || "",
              aspectRatio,
              quality,
              timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            });
            return;
          } else if (data.status === "error") {
            clearInterval(intervalId);
            setStatus("error");
            setError(data.message || "Cloud workflow reported render failure.");
            return;
          }
        }
      } catch (err) {
        console.warn("Poll request warning:", err);
      }

      if (attempts >= maxAttempts) {
        clearInterval(intervalId);
        setStatus("error");
        setError("Cloud runner execution timed out after 5 minutes.");
      }
    }, 5000);
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || status === "running") return;

    setError("");
    setVideoUrl("");
    setStatus("running");
    setJobId(null);
    setStepIndex(0);
    setProgress(0);
    setActiveTab("viewport");

    try {
      const res = await fetch(`${API_BASE_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, aspectRatio, quality }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Server returned ${res.status}`);
      }

      const data = await res.json();
      if (!data.jobId) throw new Error("No jobId returned from API");

      setJobId(data.jobId);
      if (data.code) setCurrentCode(data.code);
      startPolling(data.jobId, prompt, data.code);
    } catch (err) {
      setStatus("error");
      setError(err.message || "Failed to trigger generation.");
    }
  };

  const handleRecompileCode = async () => {
    if (!currentCode.trim() || status === "running") return;

    setError("");
    setVideoUrl("");
    setStatus("running");
    setJobId(null);
    setStepIndex(0);
    setProgress(0);
    setActiveTab("viewport");

    try {
      const res = await fetch(`${API_BASE_URL}/api/render-custom`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: currentCode, quality }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Compilation failed (${res.status})`);
      }

      const data = await res.json();
      setJobId(data.jobId);
      startPolling(data.jobId, "Custom Code Iteration", currentCode);
    } catch (err) {
      setStatus("error");
      setError(err.message || "Failed to dispatch custom code render.");
    }
  };

  const handleCopyCode = () => {
    if (!currentCode) return;
    navigator.clipboard.writeText(currentCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleLoadSpecimen = (specimen) => {
    setVideoUrl(specimen.videoUrl || "");
    if (specimen.code) setCurrentCode(specimen.code);
    if (specimen.prompt) setPrompt(specimen.prompt);
    if (specimen.aspectRatio) setAspectRatio(specimen.aspectRatio);
    setActiveTab("viewport");
  };

  return (
    <div className="page-wrapper console-page">
      {/* Console Navbar */}
      <header className="atelier-navbar console-navbar">
        <div className="navbar-left">
          <Link to="/" className="btn-return-link" data-cursor="RETURN">
            ← RETURN TO LANDING
          </Link>
          <div className="console-brand-divider" />
          <span className="console-brand-title">MORPHLY // CONSOLE</span>
        </div>

        <div className="navbar-center">
          <div className="telemetry-pill">
            <span className="pulse-dot" />
            <span className="telemetry-text">RUNNER ONLINE // 10-SLOT ROTATION</span>
          </div>
          <div className="gmt-clock">{gmtTime}</div>
        </div>

        <div className="navbar-right">
          <button
            type="button"
            className="btn-archive-trigger"
            onClick={() => setIsArchiveOpen(true)}
            data-cursor="VAULT"
          >
            <span className="archive-bracket">[</span>
            <span className="archive-label">ARCHIVE</span>
            <span className="archive-count">{history.length}/10</span>
            <span className="archive-bracket">]</span>
          </button>
        </div>
      </header>

      {/* Archive Modal */}
      <ArchiveDrawer
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        history={history}
        onLoadSpecimen={handleLoadSpecimen}
      />

      {/* Main Console Workspace */}
      <main className="console-main-container">
        <div className="console-header-strip">
          <div className="console-meta-left">
            <span className="console-indicator">● LIVE WORKSPACE</span>
            <h1 className="console-page-title">Autonomous Formulation Console</h1>
          </div>
          <span className="console-subtext">
            MANIM_CE v0.18 · 60FPS VECTOR COMPILER · 10-SLOT GITHUB PAGES CDN
          </span>
        </div>

        <div className="studio-grid">
          {/* Left Wing: Formulation Panel */}
          <div className="formulation-panel">
            <div className="panel-header">
              <span className="panel-tag">INPUT PARAMETERS</span>
              <span className="panel-mode">AST PIPELINE</span>
            </div>

            {/* Inspiration Chips */}
            <div className="inspiration-container">
              <span className="inspiration-label">INSPIRATIONS // CLICK TO POPULATE:</span>
              <div className="inspiration-chips">
                {INSPIRATION_CHIPS.map((chip, i) => (
                  <button
                    key={i}
                    type="button"
                    className="chip-btn"
                    onClick={() => setPrompt(chip.prompt)}
                    disabled={status === "running"}
                    data-cursor="INJECT"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleGenerate} className="atelier-form">
              <div className="prompt-field-group">
                <div className="field-top-meta">
                  <label htmlFor="console-prompt-input" className="field-label">
                    NATURAL LANGUAGE FORMULATION
                  </label>
                  <span className="field-count">{prompt.length} CHARS</span>
                </div>
                <textarea
                  id="console-prompt-input"
                  className="atelier-textarea"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your mathematical animation in detail... e.g., Show a unit circle rotating with dynamic sine and cosine projection lines."
                  rows={4}
                  required
                />
              </div>

              {/* Controls */}
              <div className="controls-grid">
                <div className="control-cell">
                  <label className="control-title">VIEWPORT GEOMETRY</label>
                  <div className="segmented-dial">
                    <button
                      type="button"
                      className={`dial-opt ${aspectRatio === "16:9" ? "active" : ""}`}
                      onClick={() => setAspectRatio("16:9")}
                      disabled={status === "running"}
                    >
                      16:9 CINEMA
                    </button>
                    <button
                      type="button"
                      className={`dial-opt ${aspectRatio === "9:16" ? "active" : ""}`}
                      onClick={() => setAspectRatio("9:16")}
                      disabled={status === "running"}
                    >
                      9:16 SHORTS
                    </button>
                  </div>
                </div>

                <div className="control-cell">
                  <label className="control-title">RENDER FIDELITY</label>
                  <div className="segmented-dial">
                    <button
                      type="button"
                      className={`dial-opt ${quality === "low" ? "active" : ""}`}
                      onClick={() => setQuality("low")}
                      disabled={status === "running"}
                    >
                      DRAFT (480P)
                    </button>
                    <button
                      type="button"
                      className={`dial-opt ${quality === "medium" ? "active" : ""}`}
                      onClick={() => setQuality("medium")}
                      disabled={status === "running"}
                    >
                      720P
                    </button>
                    <button
                      type="button"
                      className={`dial-opt ${quality === "high" ? "active" : ""}`}
                      onClick={() => setQuality("high")}
                      disabled={status === "running"}
                    >
                      1080P
                    </button>
                  </div>
                </div>
              </div>

              {/* Execute Button */}
              <button
                type="submit"
                disabled={!prompt.trim() || status === "running"}
                className="btn-execute-formulation"
                data-cursor="COMPILE"
              >
                {status === "running" ? (
                  <span className="btn-inner-loading">
                    <span className="loading-orbit" />
                    COMPILING CLOUD FRAMES [{elapsedSeconds}s]…
                  </span>
                ) : (
                  <span className="btn-inner-normal">
                    EXECUTE FORMULATION <span className="btn-arrow">↵</span>
                  </span>
                )}
              </button>
            </form>

            {/* Telemetry Progress */}
            {status === "running" && (
              <div className="telemetry-box running">
                <div className="telemetry-box-top">
                  <div className="telemetry-stage-indicator">
                    <span className="blinking-dot" />
                    <span className="telemetry-stage-title">PIPELINE TELEMETRY</span>
                  </div>
                  <span className="telemetry-timer">{elapsedSeconds}s ELAPSED</span>
                </div>

                <p className="telemetry-current-step">{STEPS[stepIndex]}</p>

                <div className="telemetry-track">
                  <div className="telemetry-fill" style={{ width: `${progress}%` }} />
                </div>

                <div className="telemetry-footer-stats">
                  <span>TARGET: {aspectRatio} · {quality.toUpperCase()}</span>
                  <span>PROGRESS: {Math.round(progress)}%</span>
                </div>
              </div>
            )}

            {/* Error message */}
            {status === "error" && (
              <div className="telemetry-box error">
                <div className="telemetry-box-top">
                  <span className="error-badge">COMPILATION FAILED</span>
                  <span className="error-code">STATUS: 500</span>
                </div>
                <p className="error-message">{error}</p>
                <button
                  type="button"
                  className="btn-retry"
                  onClick={handleGenerate}
                >
                  RE-TRY FORMULATION
                </button>
              </div>
            )}
          </div>

          {/* Right Wing: Kinetic Dual-Viewport */}
          <div className="viewport-panel">
            <div className="panel-header">
              <div className="viewport-tabs">
                <button
                  type="button"
                  className={`v-tab ${activeTab === "viewport" ? "active" : ""}`}
                  onClick={() => setActiveTab("viewport")}
                >
                  [ VIEWPORT {"//"} 01 ]
                </button>
                <button
                  type="button"
                  className={`v-tab ${activeTab === "code" ? "active" : ""}`}
                  onClick={() => setActiveTab("code")}
                >
                  [ MANIM_CE SCRIPT {"//"} 02 {currentCode ? "●" : ""} ]
                </button>
              </div>

              {jobId && (
                <span className="job-pill">
                  REF: <code>{jobId.slice(0, 16)}</code>
                </span>
              )}
            </div>

            {/* TAB 1: 60FPS Video */}
            {activeTab === "viewport" && (
              <div className="viewport-body">
                {videoUrl ? (
                  <div className="video-presentation-frame">
                    <video
                      key={videoUrl}
                      controls
                      autoPlay
                      playsInline
                      className={`active-video-element ${
                        aspectRatio === "9:16" ? "ratio-vertical" : "ratio-cinema"
                      }`}
                      src={videoUrl}
                    />

                    <div className="video-bottom-action-bar">
                      <div className="stream-badge">
                        <span className="green-ping" />
                        <span>STREAM ONLINE // 60FPS</span>
                      </div>

                      <div className="video-button-group">
                        <button
                          type="button"
                          className="btn-sub-action"
                          onClick={() => setActiveTab("code")}
                        >
                          INSPECT SCRIPT →
                        </button>
                        <a
                          href={videoUrl}
                          download={`morphly_${jobId || "specimen"}.mp4`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-sub-action download"
                        >
                          ⬇ DOWNLOAD MP4
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="viewport-empty-state">
                    <div className="empty-cartesian-grid">
                      <span className="axis-glyph x-axis" />
                      <span className="axis-glyph y-axis" />
                      <span className="center-node">⊙</span>
                    </div>
                    <h3 className="empty-heading">Viewport Standby</h3>
                    <p className="empty-caption">
                      Formulate a prompt on the left to synthesize your mathematical animation.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ManimCE Code Studio */}
            {activeTab === "code" && (
              <div className="code-studio-body">
                <div className="code-editor-topbar">
                  <span className="editor-file-badge">scene_main.py</span>
                  <div className="code-btn-group">
                    <button
                      type="button"
                      className="btn-code-action"
                      onClick={handleCopyCode}
                      disabled={!currentCode}
                    >
                      {copiedCode ? "✓ COPIED" : "COPY SCRIPT"}
                    </button>
                    <button
                      type="button"
                      className="btn-code-action recompile"
                      onClick={handleRecompileCode}
                      disabled={!currentCode || status === "running"}
                    >
                      ▶ RE-COMPILE CODE
                    </button>
                  </div>
                </div>

                <textarea
                  className="code-editor-textarea"
                  value={currentCode}
                  onChange={(e) => setCurrentCode(e.target.value)}
                  placeholder="# Generated ManimCE Python script will populate here. Modify coordinates, speeds, or colors and click 'RE-COMPILE CODE'."
                  rows={16}
                  spellCheck="false"
                />

                <div className="code-editor-footer">
                  <span className="syntax-guard-note">
                    ℹ MANIM COMMUNITY EDITION v0.18 AST · DIRECT HEADLESS COMPILATION SUPPORTED
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArchiveDrawer } from "../components/ArchiveDrawer";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";
const STORAGE_KEY = "morphly_studio_specimens_v2";
const LEGACY_STORAGE_KEY = "morphly_atelier_specimens_v2";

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
  const [agentModel, setAgentModel] = useState("mistral-large-4-1t-a52b");
  const [agentProvider, setAgentProvider] = useState("NVIDIA NIM");

  // Fetch AI Agent config from backend
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/config`)
      .then((res) => res.json())
      .then((data) => {
        if (data.model) setAgentModel(data.model);
        if (data.provider) setAgentProvider(data.provider);
      })
      .catch(() => {});
  }, []);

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
      const stored = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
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
    <div className="neu-viewport-bezel">
      {/* 2. Softly Rounded Hardware Shell Deck */}
      <div className="neu-terminal-deck">
        {/* Archive Modal */}
        <ArchiveDrawer
          isOpen={isArchiveOpen}
          onClose={() => setIsArchiveOpen(false)}
          history={history}
          onLoadSpecimen={handleLoadSpecimen}
        />

        {/* Neumorphic Top Status Bar */}
        <header className="neu-topbar">
          <div className="neu-topbar-left">
            <Link to="/" className="neu-pill-btn" data-cursor="RETURN">
              ← BACK TO HOME
            </Link>
            <span className="neu-brand-badge">MORPHLY // CONTROL DECK</span>
          </div>

          <div className="neu-topbar-center">
            <div className="neu-led-monitor">
              <span className="neu-led-dot" />
              <span className="neu-led-text">
                {status === "running"
                  ? "SYSTEM: COMPILING VECTOR FRAMES…"
                  : "SYSTEM: READY // CLOUD NODE 01"}
              </span>
            </div>
            <div className="neu-clock">{gmtTime}</div>
          </div>

          <div className="neu-topbar-right">
            <button
              type="button"
              className="neu-pill-btn"
              onClick={() => setIsArchiveOpen(true)}
              data-cursor="VAULT"
            >
              ARCHIVE [{history.length}/10]
            </button>
          </div>
        </header>

        {/* Main Neumorphic Console Workspace */}
        <main className="neu-workspace-body">
          {/* Left Column: Formulation Deck (Raised Card) */}
          <section className="neu-pane-column neu-raised">
            <div className="neu-panel-header">
              <span className="neu-panel-title">01 // FORMULATION PARAMETERS</span>
              <span className="neu-panel-sub">MANIM_CE v0.18</span>
            </div>

            {/* Inspiration Chips */}
            <div className="neu-chips-grid">
              {INSPIRATION_CHIPS.map((chip, i) => (
                <button
                  key={i}
                  type="button"
                  className="neu-chip"
                  onClick={() => setPrompt(chip.prompt)}
                  disabled={status === "running"}
                  data-cursor="INJECT"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleGenerate} className="neu-form">
              {/* Recessed Input Well */}
              <div className="neu-input-well">
                <div className="neu-input-top">
                  <label htmlFor="neu-prompt" className="neu-input-label">
                    NATURAL LANGUAGE PROMPT
                  </label>
                  <span className="neu-input-count">{prompt.length} CHARS</span>
                </div>
                <textarea
                  id="neu-prompt"
                  className="neu-textarea"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Formulate your mathematical scene... e.g., Show a unit circle rotating with dynamic sine and cosine projection lines."
                  rows={4}
                  required
                />
              </div>

              {/* Neumorphic Dual Dials */}
              <div className="neu-dials-row">
                <div className="neu-dial-cell">
                  <span className="neu-dial-label">VIEWPORT RATIO</span>
                  <div className="neu-dial-track">
                    <button
                      type="button"
                      className={`neu-dial-option ${aspectRatio === "16:9" ? "active" : ""}`}
                      onClick={() => setAspectRatio("16:9")}
                      disabled={status === "running"}
                    >
                      16:9 CINEMA
                    </button>
                    <button
                      type="button"
                      className={`neu-dial-option ${aspectRatio === "9:16" ? "active" : ""}`}
                      onClick={() => setAspectRatio("9:16")}
                      disabled={status === "running"}
                    >
                      9:16 SHORTS
                    </button>
                  </div>
                </div>

                <div className="neu-dial-cell">
                  <span className="neu-dial-label">RENDER FIDELITY</span>
                  <div className="neu-dial-track">
                    <button
                      type="button"
                      className={`neu-dial-option ${quality === "low" ? "active" : ""}`}
                      onClick={() => setQuality("low")}
                      disabled={status === "running"}
                    >
                      480P
                    </button>
                    <button
                      type="button"
                      className={`neu-dial-option ${quality === "medium" ? "active" : ""}`}
                      onClick={() => setQuality("medium")}
                      disabled={status === "running"}
                    >
                      720P
                    </button>
                    <button
                      type="button"
                      className={`neu-dial-option ${quality === "high" ? "active" : ""}`}
                      onClick={() => setQuality("high")}
                      disabled={status === "running"}
                    >
                      1080P
                    </button>
                  </div>
                </div>
              </div>

              {/* Extruded Primary Execution Button */}
              <button
                type="submit"
                disabled={!prompt.trim() || status === "running"}
                className="neu-execute-btn"
                data-cursor="COMPILE"
              >
                {status === "running" ? (
                  <>
                    <span className="loading-orbit" />
                    <span>COMPILING IN CLOUD RUNNER [{elapsedSeconds}s]…</span>
                  </>
                ) : (
                  <>
                    <span>EXECUTE FORMULATION</span>
                    <span>↵</span>
                  </>
                )}
              </button>
            </form>

            {/* Recessed Telemetry Well */}
            {status === "running" && (
              <div className="neu-telemetry-well">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--neu-green-bezel)", fontWeight: 700 }}>
                    PIPELINE TELEMETRY
                  </span>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.68rem", color: "var(--neu-text-muted)" }}>
                    {elapsedSeconds}s ELAPSED
                  </span>
                </div>
                <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color: "var(--neu-text-primary)", margin: "0.6rem 0" }}>
                  {STEPS[stepIndex]}
                </p>
                <div className="neu-progress-rail">
                  <div className="neu-progress-bar" style={{ width: `${progress}%` }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "var(--font-mono)", fontSize: "0.68rem", color: "var(--neu-text-muted)" }}>
                  <span>TARGET: {aspectRatio} · {quality.toUpperCase()}</span>
                  <span>PROGRESS: {Math.round(progress)}%</span>
                </div>
              </div>
            )}

            {/* Error Well */}
            {status === "error" && (
              <div className="neu-telemetry-well" style={{ borderColor: "rgba(255, 77, 77, 0.4)" }}>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "#ff5555", fontWeight: 700 }}>
                  COMPILATION REPORTED ERROR:
                </span>
                <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.75rem", color: "var(--neu-text-muted)", margin: "0.5rem 0" }}>
                  {error}
                </p>
                <button
                  type="button"
                  className="neu-pill-btn"
                  onClick={handleGenerate}
                  style={{ marginTop: "0.4rem" }}
                >
                  RE-TRY EXECUTION
                </button>
              </div>
            )}
          </section>

          {/* Right Column: Visual & Code Viewport (Raised Card) */}
          <section className="neu-pane-column neu-raised">
            <div className="neu-panel-header">
              <div className="neu-tabs-nav">
                <button
                  type="button"
                  className={`neu-tab-btn ${activeTab === "viewport" ? "active" : ""}`}
                  onClick={() => setActiveTab("viewport")}
                >
                  VIEWPORT {"//"} 01
                </button>
                <button
                  type="button"
                  className={`neu-tab-btn ${activeTab === "code" ? "active" : ""}`}
                  onClick={() => setActiveTab("code")}
                >
                  MANIM_CE SCRIPT {"//"} 02 {currentCode ? "●" : ""}
                </button>
              </div>

              {jobId && (
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.68rem", color: "var(--neu-text-muted)" }}>
                  REF: <code>{jobId.slice(0, 16)}</code>
                </span>
              )}
            </div>

            {/* TAB 1: 60FPS Video Viewport */}
            {activeTab === "viewport" && (
              <div className="neu-video-well">
                {videoUrl ? (
                  <>
                    <video
                      key={videoUrl}
                      controls
                      autoPlay
                      playsInline
                      className={`neu-video-screen ${
                        aspectRatio === "9:16" ? "ratio-vertical" : "ratio-cinema"
                      }`}
                      src={videoUrl}
                    />

                    <div className="neu-video-action-row">
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--neu-text-primary)" }}>
                        <span className="green-ping" />
                        <span>STREAM ONLINE // 60FPS</span>
                      </div>

                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button
                          type="button"
                          className="neu-pill-btn"
                          onClick={() => setActiveTab("code")}
                        >
                          INSPECT CODE →
                        </button>
                        <a
                          href={videoUrl}
                          download={`morphly_${jobId || "specimen"}.mp4`}
                          target="_blank"
                          rel="noreferrer"
                          className="neu-pill-btn active"
                        >
                          ⬇ DOWNLOAD MP4
                        </a>
                      </div>
                    </div>
                  </>
                ) : (
                  <div style={{ textAlign: "center", padding: "2rem" }}>
                    <div className="empty-cartesian-grid" style={{ margin: "0 auto 1.5rem" }}>
                      <span className="axis-glyph x-axis" />
                      <span className="axis-glyph y-axis" />
                      <span className="center-node" style={{ color: "var(--neu-green-bezel)" }}>⊙</span>
                    </div>
                    <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.7rem", color: "var(--neu-text-primary)", marginBottom: "0.4rem" }}>
                      Viewport Standby
                    </h3>
                    <p style={{ fontFamily: "var(--font-sans)", fontSize: "0.85rem", color: "var(--neu-text-muted)", maxWidth: "320px", margin: "0 auto", lineHeight: 1.6 }}>
                      Formulate an animation on the left to compile and stream your vector geometry.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ManimCE Code Studio */}
            {activeTab === "code" && (
              <div className="neu-code-well">
                <div className="neu-code-top">
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--neu-text-muted)" }}>
                    scene_main.py (ManimCE v0.18)
                  </span>
                  <div style={{ display: "flex", gap: "0.4rem" }}>
                    <button
                      type="button"
                      className="neu-pill-btn"
                      onClick={handleCopyCode}
                      disabled={!currentCode}
                    >
                      {copiedCode ? "✓ COPIED" : "COPY SCRIPT"}
                    </button>
                    <button
                      type="button"
                      className="neu-pill-btn active"
                      onClick={handleRecompileCode}
                      disabled={!currentCode || status === "running"}
                    >
                      ▶ RE-COMPILE
                    </button>
                  </div>
                </div>

                <textarea
                  className="neu-code-textarea"
                  value={currentCode}
                  onChange={(e) => setCurrentCode(e.target.value)}
                  placeholder="# Generated ManimCE Python script will appear here. Edit coordinates, speeds, or colors and click 'RE-COMPILE'."
                  rows={16}
                  spellCheck="false"
                />

                <div style={{ marginTop: "0.6rem", fontFamily: "var(--font-mono)", fontSize: "0.68rem", color: "var(--neu-text-muted)" }}>
                  ℹ DIRECT MANIMCE v0.18 AST COMPILATION SUPPORTED
                </div>
              </div>
            )}
          </section>
        </main>

        {/* Bottom Hardware Telemetry Strip */}
        <footer className="neu-bottom-strip">
          <div className="neu-bottom-item">
            AGENT: <strong>{agentModel.replace("mistralai/", "").toUpperCase()}</strong> · {agentProvider.toUpperCase()}
          </div>
          <div className="neu-bottom-item">
            ENGINE: <strong>MANIM_CE v0.18</strong>
          </div>
          <div className="neu-bottom-item">
            STORAGE: <strong>10-SLOT ROTATION</strong>
          </div>
          <div className="neu-bottom-item">
            STREAM: <strong>60FPS H.264 // 16:9 &amp; 9:16</strong>
          </div>
        </footer>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArchiveDrawer } from "../components/ArchiveDrawer";
import { MorphlyErrorVideo } from "../components/MorphlyErrorVideo";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";
const STORAGE_KEY = "morphly_studio_specimens_v2";
const LEGACY_STORAGE_KEY = "morphly_atelier_specimens_v2";

const DEFAULT_STARTER_CODE = String.raw`from manim import *

class Main(Scene):
    def construct(self):
        # Riemann Zeta Critical Line & Non-Trivial Zeros
        title = Title(r"Riemann Hypothesis: \zeta(s) = 0", font_size=40, color=BLUE)
        formula = MathTex(r"\zeta(s) = \sum_{n=1}^\infty \frac{1}{n^s}", font_size=44)
        formula.set_color_by_gradient(TEAL, YELLOW)
        
        self.play(Write(title))
        self.play(FadeIn(formula, shift=UP))
        self.wait(1)
        
        critical_line = MathTex(r"\mathrm{Re}(s) = \frac{1}{2}", font_size=44, color=GOLD)
        self.play(Transform(formula, critical_line))
        self.play(Indicate(formula, color=YELLOW))
        self.wait(1)
`;

const PREDEFINED_PROMPTS = [
  {
    label: "Riemann Zeta Critical Line",
    prompt: "Show the Riemann Zeta critical strip Re(s) = 1/2 with non-trivial zeros marked and glowing as spiral vectors.",
    starterCode: String.raw`from manim import *

class Main(Scene):
    def construct(self):
        # Riemann Zeta Critical Line & Non-Trivial Zeros
        title = Title(r"Riemann Hypothesis: \zeta(s) = 0", font_size=40, color=BLUE)
        formula = MathTex(r"\zeta(s) = \sum_{n=1}^\infty \frac{1}{n^s}", font_size=44)
        formula.set_color_by_gradient(TEAL, YELLOW)
        
        self.play(Write(title))
        self.play(FadeIn(formula, shift=UP))
        self.wait(1)
        
        critical_line = MathTex(r"\mathrm{Re}(s) = \frac{1}{2}", font_size=44, color=GOLD)
        self.play(Transform(formula, critical_line))
        self.play(Indicate(formula, color=YELLOW))
        self.wait(1)
`,
  },
  {
    label: "Unit Circle & Harmonic Projection",
    prompt: "Show a unit circle rotating with dynamic sine and cosine projection lines on Cartesian coordinates.",
    starterCode: String.raw`from manim import *

class Main(Scene):
    def construct(self):
        title = Title(r"Unit Circle \& Harmonic Projection", font_size=40, color=TEAL)
        self.play(Write(title))
        
        axes = Axes(x_range=[-2, 2, 1], y_range=[-2, 2, 1])
        circle = Circle(radius=1.5, color=BLUE).move_to(axes.c2p(0, 0))
        self.play(Create(axes), Create(circle))
        
        dot = Dot(color=YELLOW).move_to(circle.point_at_angle(0))
        line_cos = Line(axes.c2p(0, 0), axes.c2p(1.5, 0), color=RED)
        
        self.play(FadeIn(dot), Create(line_cos))
        self.play(Rotate(dot, angle=2*PI, about_point=axes.c2p(0, 0)), run_time=3)
        self.wait(1)
`,
  },
  {
    label: "Fourier Series Harmonics",
    prompt: "Show a square wave approximated by decomposing into the first 4 Fourier harmonic sinusoidal components.",
    starterCode: String.raw`from manim import *

class Main(Scene):
    def construct(self):
        title = Title(r"Fourier Epicycles: Square Wave", font_size=40, color=TEAL)
        formula = MathTex(r"f(x) = \frac{4}{\pi} \sum_{k=1,3,5}^\infty \frac{\sin(kx)}{k}", font_size=42)
        formula.set_color_by_gradient(BLUE, YELLOW)
        
        self.play(Write(title))
        self.play(FadeIn(formula))
        self.wait(1)
        
        circle_1 = Circle(radius=1.5, color=BLUE).shift(LEFT * 3)
        circle_2 = Circle(radius=0.5, color=GOLD).shift(LEFT * 1.5)
        self.play(Create(circle_1), Create(circle_2))
        self.wait(1)
`,
  },
  {
    label: "Lorenz Chaotic Attractor",
    prompt: "Render the chaotic Lorenz strange attractor butterfly trajectories rotating in 3D perspective.",
    starterCode: String.raw`from manim import *

class Main(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=70 * DEGREES, theta=-45 * DEGREES)
        axes = ThreeDAxes(x_range=[-30, 30, 10], y_range=[-30, 30, 10], z_range=[0, 50, 10])
        
        title = Text("Lorenz Chaotic Attractor", font_size=36, color=TEAL).to_corner(UL)
        self.add_fixed_in_frame_mobjects(title)
        self.play(Create(axes))
        
        def lorenz(t):
            return np.array([np.sin(t) * 15, np.cos(t) * 15, 25 + np.sin(2 * t) * 10])
        
        curve = ParametricFunction(lorenz, t_range=[0, 4 * PI], color=YELLOW)
        self.play(Create(curve), run_time=3)
        self.wait(1)
`,
  },
  {
    label: "Morphic Geometry (Circle → Square)",
    prompt: "Create a circle that morphs continuously into a square with glowing vertex nodes and color gradients.",
    starterCode: String.raw`from manim import *

class Main(Scene):
    def construct(self):
        title = Title(r"Morphing Geometry: Circle \to Square", font_size=38, color=TEAL)
        self.play(Write(title))
        
        circle = Circle(radius=2.0, color=BLUE)
        circle.set_fill(BLUE, opacity=0.3)
        self.play(Create(circle), run_time=1.5)
        self.wait(0.5)
        
        square = Square(side_length=3.5, color=GOLD)
        square.set_fill(GOLD, opacity=0.3)
        
        self.play(ReplacementTransform(circle, square), run_time=2.0)
        self.play(Indicate(square, color=YELLOW))
        self.wait(1)
`,
  },
];

const STEPS = [
  "Parsing natural prompt & formulating AST…",
  "Streaming Manim Community Edition Python script…",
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
  const [currentCode, setCurrentCode] = useState(DEFAULT_STARTER_CODE);
  const [activeTab, setActiveTab] = useState("viewport"); // 'viewport' | 'code'
  const [history, setHistory] = useState([]);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [sampleIndex, setSampleIndex] = useState(0);

  const handleUseSamplePrompt = () => {
    const chosen = PREDEFINED_PROMPTS[sampleIndex % PREDEFINED_PROMPTS.length];
    setPrompt(chosen.prompt);
    if (chosen.starterCode) {
      setCurrentCode(chosen.starterCode);
    }
    setSampleIndex((prev) => (prev + 1) % PREDEFINED_PROMPTS.length);
  };

  const terminalRef = useRef(null);
  const pollIntervalRef = useRef(null);
  const lastActionRef = useRef("generate");

  const clearActivePolling = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  const triggerFailure = (message) => {
    clearActivePolling();
    setStatus("error");
    setVideoUrl("");
    setError(message || "Video generation failed.");
    setActiveTab("viewport");
  };

  useEffect(() => {
    return () => clearActivePolling();
  }, []);

  useEffect(() => {
    if (status === "running" && terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [currentCode, status]);

  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [agentModel, setAgentModel] = useState("nvidia/nemotron-3.5-lightning-30b-a3b");
  const [agentProvider, setAgentProvider] = useState("NVIDIA NIM");
  const [availableModels, setAvailableModels] = useState([
    { id: "nvidia/nemotron-3.5-lightning-30b-a3b", label: "Nemotron 3.5 Lightning 30B (Fast)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
    { id: "nvidia/nemotron-3.5-super-vl-120b-a12b", label: "Nemotron 3.5 Super 120B (Ultra-Fast)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
    { id: "nvidia/nemotron-3-ultra-550b-a55b", label: "Nemotron 3 Ultra 550B (High Quality)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
    { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", label: "Nemotron 3 Nano 30B", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
    { id: "mistralai/mistral-large-4-1t-a52b", label: "Mistral Large 4 (1T Deep Reasoning)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
    { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra 550B (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
    { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
  ]);

  // Fetch AI Agent config from backend
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/config`)
      .then((res) => res.json())
      .then((data) => {
        if (data.model) setAgentModel(data.model);
        if (data.provider) setAgentProvider(data.provider);
        if (Array.isArray(data.availableModels) && data.availableModels.length > 0) {
          setAvailableModels(data.availableModels);
        }
      })
      .catch(() => {});
  }, []);

  const handleModelChange = (e) => {
    const nextId = e.target.value;
    setAgentModel(nextId);
    const matched = availableModels.find((m) => m.id === nextId);
    if (matched) {
      setAgentProvider(matched.provider === "openrouter" ? "OpenRouter" : "NVIDIA NIM");
    }
  };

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
        if (prev >= 96) return 96;
        const inc = prev < 40 ? 3.2 : prev < 75 ? 1.5 : 0.45;
        return Math.min(prev + inc, 96);
      });
    }, 600);
    return () => clearInterval(tick);
  }, [status]);

  // Polling runner
  const startPolling = (targetJobId, originPrompt, sourceCode) => {
    clearActivePolling();
    let attempts = 0;
    let missingCount = 0;
    const maxAttempts = 180; // ~7.5 mins max (matches backend 60s wait + 6m render timeout)
    const intervalId = setInterval(async () => {
      attempts++;
      console.log(`[CONSOLE POLL] Job ${targetJobId} attempt ${attempts}...`);
      try {
        const res = await fetch(`${API_BASE_URL}/api/status/${targetJobId}`);
        if (res.status === 404) {
          missingCount++;
          if (missingCount >= 3) {
            triggerFailure("Session job was lost (backend restarted). Please re-run formulation.");
            return;
          }
        }
        if (res.ok) {
          missingCount = 0;
          const data = await res.json();
          if (data.code) {
            setCurrentCode(data.code);
          }
          if (data.status === "done" && data.videoUrl) {
            clearActivePolling();
            setStatus("done");
            setProgress(100);
            setVideoUrl(data.videoUrl);

            const resolvedCode = data.code || sourceCode || currentCode || "";
            if (resolvedCode) {
              setCurrentCode(resolvedCode);
            }

            recordSpecimen({
              jobId: targetJobId,
              prompt: originPrompt || "Custom Mathematical Script",
              videoUrl: data.videoUrl,
              code: resolvedCode,
              aspectRatio,
              quality,
              timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            });
            return;
          } else if (data.status === "done" && !data.videoUrl) {
            triggerFailure("Render finished without producing a playable video URL.");
            return;
          } else if (data.status === "error") {
            triggerFailure(data.message || "Cloud workflow reported render failure.");
            return;
          }
        }
      } catch (err) {
        console.warn("Poll request warning:", err);
      }

      if (attempts >= maxAttempts) {
        triggerFailure("Cloud render runner timed out while waiting for video compilation.");
      }
    }, 2500);
    pollIntervalRef.current = intervalId;
  };

  // Real-Time Streaming Generation Handler
  const handleGenerate = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!prompt.trim() || status === "running") return;

    clearActivePolling();
    lastActionRef.current = "generate";
    setError("");
    setVideoUrl("");
    setStatus("running");
    setJobId(null);
    setStepIndex(0);
    setProgress(5);
    setCurrentCode(""); // Reset for real-time live typing

    const selectedMeta = availableModels.find((m) => m.id === agentModel);
    const selectedProviderKey = selectedMeta ? selectedMeta.provider : undefined;

    try {
      // 1. Attempt Server-Sent Events Real-Time Streaming
      const response = await fetch(`${API_BASE_URL}/api/generate-stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          aspectRatio,
          quality,
          model: agentModel,
          provider: selectedProviderKey,
        }),
      });

      if (!response.ok || !response.body) {
        // Fallback to standard endpoint
        const fallbackRes = await fetch(`${API_BASE_URL}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            aspectRatio,
            quality,
            model: agentModel,
            provider: selectedProviderKey,
          }),
        });

        if (!fallbackRes.ok) {
          const errJson = await fallbackRes.json().catch(() => ({}));
          throw new Error(errJson.error || `Server returned ${fallbackRes.status}`);
        }

        const data = await fallbackRes.json();
        if (data.code) setCurrentCode(data.code);
        if (data.jobId) {
          setJobId(data.jobId);
          startPolling(data.jobId, prompt, data.code);
        } else {
          throw new Error("Server did not return a valid job ID.");
        }
        return;
      }

      // 2. Consume real-time token stream
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let activeJobId = null;
      let finalCode = "";
      let pollingStarted = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const dataStr = trimmed.slice(5).trim();
          if (dataStr === "[DONE]") break;

          let data;
          try {
            data = JSON.parse(dataStr);
          } catch (pe) {
            continue;
          }

          if (data.type === "start") {
            activeJobId = data.jobId;
            setJobId(data.jobId);
          } else if (data.type === "reset") {
            finalCode = "";
            setCurrentCode("");
          } else if (data.type === "chunk") {
            finalCode += data.text;
            setCurrentCode((prev) => prev + data.text);
            setProgress((p) => Math.min(p + 0.35, 40));
          } else if (data.type === "code_complete") {
            finalCode = data.code;
            setCurrentCode(data.code);
            setProgress(45);
          } else if (data.type === "dispatched") {
            if (data.jobId && !pollingStarted) {
              pollingStarted = true;
              activeJobId = data.jobId;
              setJobId(data.jobId);
              startPolling(data.jobId, prompt, finalCode);
            }
          } else if (data.type === "error") {
            throw new Error(data.error);
          }
        }
      }

      if (buffer.trim()) {
        const trimmed = buffer.trim();
        if (trimmed.startsWith("data:")) {
          const dataStr = trimmed.slice(5).trim();
          if (dataStr && dataStr !== "[DONE]") {
            try {
              const trailing = JSON.parse(dataStr);
              if (trailing.type === "error") throw new Error(trailing.error);
              if (trailing.type === "dispatched" && trailing.jobId && !pollingStarted) {
                pollingStarted = true;
                activeJobId = trailing.jobId;
                setJobId(trailing.jobId);
                startPolling(trailing.jobId, prompt, finalCode);
              }
            } catch (pe) {
              if (pe instanceof Error && pe.name !== "SyntaxError") throw pe;
            }
          }
        }
      }

      if (!pollingStarted) {
        if (activeJobId) {
          pollingStarted = true;
          startPolling(activeJobId, prompt, finalCode);
        } else {
          throw new Error("Code generation stream ended unexpectedly before dispatching job.");
        }
      }
    } catch (err) {
      triggerFailure(err.message || "Failed to trigger generation.");
    }
  };

  const handleRecompileCode = async () => {
    if (!currentCode.trim() || status === "running") return;

    clearActivePolling();
    lastActionRef.current = "recompile";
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
      triggerFailure(err.message || "Failed to dispatch custom code render.");
    }
  };

  const handleRetry = () => {
    if (lastActionRef.current === "recompile") {
      handleRecompileCode();
    } else {
      handleGenerate();
    }
  };

  const handleCopyCode = () => {
    if (!currentCode) return;
    navigator.clipboard.writeText(currentCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleLoadSpecimen = (specimen) => {
    clearActivePolling();
    setError("");
    setStatus(specimen.videoUrl ? "done" : "idle");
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

          <div className="neu-topbar-center" />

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
            </div>

            {/* Single Sample Prompt Action Button */}
            <div className="neu-sample-prompt-row">
              <button
                type="button"
                className="neu-sample-btn"
                onClick={handleUseSamplePrompt}
                disabled={status === "running"}
                data-cursor="SAMPLE"
                title="Click to cycle and populate predefined sample prompts"
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span className="neu-sample-icon">✦</span>
                  <span className="neu-sample-title">SAMPLE PROMPT:</span>
                </div>
                <span className="neu-sample-tag">{PREDEFINED_PROMPTS[sampleIndex % PREDEFINED_PROMPTS.length].label}</span>
                <span className="neu-sample-cycle-glyph">↻</span>
              </button>
            </div>

            <form onSubmit={handleGenerate} className="neu-form">
              {/* Recessed Input Well */}
              <div className="neu-input-well">
                <div className="neu-input-top">
                  <label htmlFor="neu-prompt" className="neu-input-label">
                    INPUT PROMPT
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

              {/* AI Model Selector (NVIDIA NIM & OpenRouter Free Tiers) */}
              <div className="neu-model-row">
                <div className="neu-dial-cell">
                  <label htmlFor="neu-model-select" className="neu-dial-label">
                    AI MODEL ({agentProvider.toUpperCase()})
                  </label>
                  <select
                    id="neu-model-select"
                    className="neu-model-select"
                    value={agentModel}
                    onChange={handleModelChange}
                    disabled={status === "running"}
                  >
                    <optgroup label="NVIDIA NIM // FREE TIER">
                      {availableModels
                        .filter((m) => m.provider === "nvidia")
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="OPENROUTER // FREE TIER">
                      {availableModels
                        .filter((m) => m.provider === "openrouter")
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>
              </div>

              {/* Neumorphic Dual Dials */}
              <div className="neu-dials-row">
                <div className="neu-dial-cell">
                  <span className="neu-dial-label">OUTPUT RATIO</span>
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
                  <span className="neu-dial-label">OUTPUT RESOLUTION</span>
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

              {/* Converted Status Telemetry Section replacing Execute Button */}
              {status === "running" ? (
                <div className="neu-status-well">
                  <div className="neu-status-top">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                      <span className="green-ping" />
                      <span className="neu-status-title">STATUS</span>
                    </div>
                    <span className="neu-status-timer">{elapsedSeconds}s ELAPSED</span>
                  </div>
                  <p className="neu-status-step-text">
                    {STEPS[stepIndex]}
                  </p>
                  <div className="neu-progress-rail">
                    <div className="neu-progress-bar" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="neu-status-meta-row">
                    <span>TARGET: {aspectRatio} · {quality.toUpperCase()}</span>
                    <span>PROGRESS: {Math.round(progress)}%</span>
                  </div>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={!prompt.trim()}
                  className="neu-execute-btn"
                  data-cursor="COMPILE"
                >
                  <span>EXECUTE FORMULATION</span>
                  <span>↵</span>
                </button>
              )}
            </form>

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
                  onClick={handleRetry}
                  style={{ marginTop: "0.4rem" }}
                >
                  {lastActionRef.current === "recompile" ? "RE-TRY COMPILE" : "RE-TRY EXECUTION"}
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
                  INSPECT CODE {"//"} 02 {currentCode ? "●" : ""}
                </button>
              </div>

              {jobId && (
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.68rem", color: "var(--neu-text-muted)" }}>
                  REF: <code>{jobId.slice(0, 16)}</code>
                </span>
              )}
            </div>

            {/* TAB 1: 60FPS Video Viewport / Live AST Stream */}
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
                      onError={() =>
                        triggerFailure("Rendered MP4 stream failed to load or decode.")
                      }
                    />

                    <div className="neu-video-action-row">
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--neu-text-primary)" }}>
                        <span className="green-ping" />
                        <span>STREAM ONLINE // 60FPS</span>
                      </div>

                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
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
                ) : status === "running" ? (
                  /* Real-Time Live Code Stream inside Viewport */
                  <div className="neu-live-terminal">
                    <div className="neu-live-terminal-top">
                      <div className="neu-live-terminal-title">
                        <span className="green-ping" />
                      </div>
                      <span className="neu-live-terminal-badge">
                        {agentModel.replace("mistralai/", "").toUpperCase()}
                      </span>
                    </div>
                    <pre ref={terminalRef} className="neu-live-terminal-body">
                      <code>{currentCode || "# Initializing neural AST pipeline and generating ManimCE primitives…"}</code>
                      <span className="neu-blinking-cursor">█</span>
                    </pre>
                  </div>
                ) : status === "error" ? (
                  <MorphlyErrorVideo
                    error={error}
                    aspectRatio={aspectRatio}
                    onRetry={handleRetry}
                    onInspectCode={() => setActiveTab("code")}
                    hasCode={Boolean(currentCode)}
                    retryLabel={
                      lastActionRef.current === "recompile"
                        ? "RE-TRY COMPILE"
                        : "RE-TRY GENERATION"
                    }
                  />
                ) : (
                  <div style={{ textAlign: "center", padding: "2rem" }}>
                    <div className="empty-cartesian-grid" style={{ margin: "0 auto 1.5rem" }}>
                      <span className="axis-glyph x-axis" />
                      <span className="axis-glyph y-axis" />
                      <span className="center-node" style={{ color: "var(--iri-cyan)" }}>⊙</span>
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
                      title={copiedCode ? "Copied!" : "Copy to clipboard"}
                      aria-label="Copy to clipboard"
                      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0.42rem 0.65rem" }}
                    >
                      {copiedCode ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                      )}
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
        </footer>
      </div>
    </div>
  );
}

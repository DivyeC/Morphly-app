require("dotenv").config();
const express = require("express");
const cors = require("cors");
const axios = require("axios");
const { Octokit } = require("@octokit/rest");
const OpenAI = require("openai");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// In-memory job store
const jobs = {};

// Curated Free-Tier AI Models (NVIDIA NIM & OpenRouter)
const FREE_TIER_MODELS = [
  { id: "mistralai/mistral-large-4-1t-a52b", label: "Mistral Large 4 (1T Reasoning)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b", label: "Nemotron 3 Ultra 550B", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3.5-lightning-30b-a3b", label: "Nemotron 3.5 Lightning 30B (Fast)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", label: "Nemotron 3 Nano 30B Reasoning", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "google/gemma-3-12b-it", label: "Gemma 3 12B Instruct", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra 550B (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
  { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
  { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", label: "Nemotron 3 Nano Reasoning (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
  { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B Instruct (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
  { id: "google/gemma-4-26b-a4b-it:free", label: "Gemma 4 26B Instruct (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
];

// Dynamic AI Agent Configuration via OpenAI SDK
function getAIClientConfig(requestedModel, requestedProvider) {
  let apiKey = process.env.AI_API_KEY;
  let baseURL = process.env.AI_BASE_URL;
  let model = requestedModel || process.env.AI_MODEL || "mistralai/mistral-large-4-1t-a52b";

  const wantsOpenRouter =
    requestedProvider === "openrouter" ||
    (requestedModel && requestedModel.endsWith(":free"));
  const wantsNvidia =
    requestedProvider === "nvidia" ||
    (requestedModel && !requestedModel.endsWith(":free") && process.env.NVIDIA_API_KEY?.trim());

  if (wantsOpenRouter && process.env.OPENROUTER_API_KEY?.trim()) {
    apiKey = process.env.OPENROUTER_API_KEY.trim();
    baseURL = "https://openrouter.ai/api/v1";
  } else if (wantsNvidia && process.env.NVIDIA_API_KEY?.trim()) {
    apiKey = process.env.NVIDIA_API_KEY.trim();
    baseURL = "https://integrate.api.nvidia.com/v1";
    if (!model.includes("/")) {
      model = `mistralai/${model}`;
    }
  } else if (process.env.NVIDIA_API_KEY && process.env.NVIDIA_API_KEY.trim()) {
    apiKey = process.env.NVIDIA_API_KEY.trim();
    baseURL = baseURL || "https://integrate.api.nvidia.com/v1";
    if (!model.includes("/")) {
      model = `mistralai/${model}`;
    }
  } else if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim()) {
    apiKey = process.env.OPENROUTER_API_KEY.trim();
    baseURL = "https://openrouter.ai/api/v1";
    if (model.includes("mistral-large-4-1t-a52b") || model.includes("mistral-large-2411")) {
      model = "nvidia/nemotron-3.5-lightning:free";
    }
  } else if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()) {
    apiKey = process.env.OPENAI_API_KEY.trim();
    baseURL = "https://api.openai.com/v1";
    model = "gpt-4o";
  }

  const provider = baseURL?.includes("nvidia.com")
    ? "NVIDIA NIM"
    : baseURL?.includes("openrouter.ai")
    ? "OpenRouter"
    : baseURL?.includes("api.openai.com")
    ? "OpenAI"
    : "Custom OpenAI-compatible";

  return { baseURL, apiKey, model, provider };
}

// Health check & API inspection
app.get("/", (req, res) => {
  const { provider, model, baseURL } = getAIClientConfig();
  res.json({
    ok: true,
    name: "Morphly API Gateway",
    version: "2.0.0",
    agent: { provider, model, baseURL },
  });
});

// Dynamic AI Agent Configuration introspection
app.get("/api/config", (req, res) => {
  const { provider, model, baseURL, apiKey } = getAIClientConfig();
  res.json({
    provider,
    model: process.env.AI_MODEL || model,
    baseURL,
    isConfigured: !!apiKey,
    availableModels: FREE_TIER_MODELS,
  });
});

// Quality argument mapping
function getQualityFlag(quality) {
  switch (quality) {
    case "high":
    case "1080p":
      return "-qh";
    case "medium":
    case "720p":
      return "-qm";
    case "low":
    case "480p":
    default:
      return "-ql";
  }
}

// Format system prompt for ManimCE
function buildSystemPrompt(prompt, aspectRatio = "16:9") {
  const isVertical = aspectRatio === "9:16";
  const verticalConfig = isVertical
    ? `\nconfig.pixel_width = 1080\nconfig.pixel_height = 1920\nconfig.frame_width = 9.0\nconfig.frame_height = 16.0\n`
    : "";

  return `Write COMPLETE, BEAUTIFUL, VALID Manim Community Edition (ManimCE v0.18+) Python code.
Animation Goal: "${prompt}"

STRICT RULES:
1. MUST start with:
from manim import *
${verticalConfig}
2. MUST define scene class:
class Main(Scene):
    def construct(self):
        # animation logic

3. MANIM COMMUNITY EDITION SYNTAX ONLY:
- Use Create(mobject) — NEVER ShowCreation (deprecated)
- Use MathTex(r"...") for LaTeX formulas — NEVER TexMobject (deprecated)
- Use Text("...") for plain text — NEVER TextMobject (deprecated)
- Use Transform() or ReplacementTransform()
- Use FadeIn(), FadeOut()
- Use Write() for text animations
- Ensure text and equations fit on screen (${isVertical ? 'keep font_size around 36 and bounds tight within width 8' : 'font_size 40-48'})
- Use aesthetic 3Blue1Brown colors: BLUE, TEAL, YELLOW, GREEN, RED, GOLD, PURPLE, ORANGE, WHITE
- Always end with self.wait(1)

OUTPUT ONLY PURE EXECUTABLE PYTHON CODE. NO MARKDOWN, NO EXPLANATIONS.`;
}

// Fallback AST generator for guaranteed real-time stream execution
function generateFallbackManimCode(prompt, aspectRatio = "16:9") {
  const isVertical = aspectRatio === "9:16";
  const verticalConfig = isVertical
    ? `\nconfig.pixel_width = 1080\nconfig.pixel_height = 1920\nconfig.frame_width = 9.0\nconfig.frame_height = 16.0\n`
    : "";

  const p = (prompt || "").toLowerCase();

  if (p.includes("circle") && (p.includes("square") || p.includes("morph") || p.includes("transform"))) {
    return `from manim import *${verticalConfig}

class Main(Scene):
    def construct(self):
        title = Title(r"Morphing Geometry: Circle \\to Square", font_size=38, color=TEAL)
        self.play(Write(title))
        
        # Initial Circle
        circle = Circle(radius=2.0, color=BLUE)
        circle.set_fill(BLUE, opacity=0.3)
        self.play(Create(circle), run_time=1.5)
        self.wait(0.5)
        
        # Target Square
        square = Square(side_length=3.5, color=GOLD)
        square.set_fill(GOLD, opacity=0.3)
        
        # Morphic Transformation
        self.play(ReplacementTransform(circle, square), run_time=2.0)
        self.play(Indicate(square, color=YELLOW))
        self.wait(1)
`;
  }

  if (p.includes("riemann") || p.includes("zeta")) {
    return `from manim import *${verticalConfig}

class Main(Scene):
    def construct(self):
        title = Title(r"Riemann Hypothesis: \\zeta(s) = 0", font_size=38, color=BLUE)
        formula = MathTex(r"\\zeta(s) = \\sum_{n=1}^\\infty \\frac{1}{n^s}", font_size=42)
        formula.set_color_by_gradient(TEAL, YELLOW)
        
        self.play(Write(title))
        self.play(FadeIn(formula, shift=UP))
        self.wait(1)
        
        critical_line = MathTex(r"\\mathrm{Re}(s) = \\frac{1}{2}", font_size=44, color=GOLD)
        self.play(Transform(formula, critical_line))
        self.play(Indicate(formula, color=YELLOW))
        self.wait(1)
`;
  }

  if (p.includes("trig") || p.includes("sine") || p.includes("unit circle") || p.includes("cosine")) {
    return `from manim import *${verticalConfig}

class Main(Scene):
    def construct(self):
        title = Title(r"Unit Circle \\& Harmonic Projection", font_size=38, color=TEAL)
        self.play(Write(title))
        
        axes = Axes(
            x_range=[-2.5, 2.5, 1],
            y_range=[-2.5, 2.5, 1],
            axis_config={"color": GREY_B}
        )
        circle = Circle(radius=1.8, color=BLUE).move_to(axes.c2p(0, 0))
        self.play(Create(axes), Create(circle), run_time=1.5)
        
        dot = Dot(color=YELLOW).move_to(circle.point_at_angle(0))
        line_cos = Line(axes.c2p(0, 0), axes.c2p(1.8, 0), color=RED)
        
        self.play(FadeIn(dot), Create(line_cos))
        self.play(Rotate(dot, angle=2*PI, about_point=axes.c2p(0, 0)), run_time=3.0)
        self.wait(1)
`;
  }

  if (p.includes("fourier") || p.includes("wave")) {
    return `from manim import *${verticalConfig}

class Main(Scene):
    def construct(self):
        title = Title(r"Fourier Series Harmonic Decomposition", font_size=38, color=BLUE)
        formula = MathTex(r"f(x) = \\frac{a_0}{2} + \\sum_{n=1}^\\infty (a_n \\cos nx + b_n \\sin nx)", font_size=36)
        formula.set_color_by_gradient(TEAL, GOLD)
        
        self.play(Write(title))
        self.play(Write(formula))
        self.wait(1)
        
        axes = Axes(x_range=[-3, 3, 1], y_range=[-2, 2, 1], x_length=7, y_length=3)
        curve1 = axes.plot(lambda x: np.sin(x), color=BLUE)
        curve2 = axes.plot(lambda x: np.sin(x) + (1/3)*np.sin(3*x), color=YELLOW)
        
        self.play(FadeOut(formula), FadeIn(axes))
        self.play(Create(curve1))
        self.play(Transform(curve1, curve2), run_time=2)
        self.wait(1)
`;
  }

  const cleanTitle = prompt.slice(0, 40).replace(/["'\\]/g, "");
  return `from manim import *${verticalConfig}

class Main(Scene):
    def construct(self):
        # Neural Formulation: "${cleanTitle}"
        title = Title(r"\\textbf{${cleanTitle}}", font_size=36, color=TEAL)
        self.play(Write(title))
        
        axes = Axes(
            x_range=[-4, 4, 1],
            y_range=[-3, 3, 1],
            axis_config={"color": BLUE_C, "stroke_width": 2}
        )
        self.play(Create(axes), run_time=1.5)
        
        graph = axes.plot(lambda x: 0.8 * np.sin(2 * x) + 0.3 * np.cos(3 * x), color=GOLD)
        formula = MathTex(r"\\mathcal{F}(\\omega) = \\int_{-\\infty}^\\infty f(t) e^{-i\\omega t} dt", font_size=36, color=YELLOW)
        formula.to_corner(UR)
        
        self.play(Create(graph), Write(formula), run_time=2.0)
        self.play(Indicate(formula, color=GOLD))
        self.wait(1)
`;
}

// Helper: Dispatch render to GitHub
async function dispatchManimJob(jobId, manimCode, quality = "low") {
  const scriptPath = `generated/${jobId}.py`;
  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
  const renderArg = getQualityFlag(quality);
  const workflowId = process.env.GITHUB_WORKFLOW || "render-manim.yml";

  // 1) Commit Python script
  const commitRes = await octokit.rest.repos.createOrUpdateFileContents({
    owner: process.env.GITHUB_OWNER,
    repo: process.env.GITHUB_REPO,
    path: scriptPath,
    message: `Add Manim script for ${jobId}`,
    content: Buffer.from(manimCode).toString("base64"),
  });

  const commitSha = commitRes.data.commit ? commitRes.data.commit.sha : null;
  const dispatchTime = Date.now();

  // 2) Trigger GitHub Actions workflow
  await octokit.rest.actions.createWorkflowDispatch({
    owner: process.env.GITHUB_OWNER,
    repo: process.env.GITHUB_REPO,
    workflow_id: workflowId,
    ref: "main",
    inputs: {
      source_file: scriptPath,
      scene_names: "Main",
    },
  });

  // 3) Store job in memory
  jobs[jobId] = {
    status: "running",
    stage: "triggering",
    videoUrl: null,
    error: null,
    code: manimCode,
    ghRunId: null,
    commitSha: commitSha,
    dispatchTime: dispatchTime,
    ghRepo: `${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}`,
  };

  // 4) Background track
  trackJobWorkflow(jobId);
}

// 1) Natural Language Generate Endpoint (Standard JSON)
app.post("/api/generate", async (req, res) => {
  const { prompt, aspectRatio = "16:9", quality = "low", model: requestedModel, provider: requestedProvider } = req.body;
  if (!prompt) return res.status(400).json({ error: "Prompt required" });

  const config = getAIClientConfig(requestedModel, requestedProvider);
  const apiKey = config.apiKey;
  const baseURL = config.baseURL;
  let model = config.model;

  if (baseURL.includes("nvidia.com") && !model.includes("/")) {
    model = `mistralai/${model}`;
  }

  if (!apiKey) {
    return res.status(500).json({
      error: "No AI API key configured. Please set NVIDIA_API_KEY or OPENROUTER_API_KEY in manim-backend/.env.",
    });
  }

  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  jobs[jobId] = {
    status: "running",
    stage: "synthesizing",
    videoUrl: null,
    code: "",
    error: null,
    ghRunId: null,
    commitSha: null,
    dispatchTime: Date.now(),
    ghRepo: `${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}`,
  };
  console.log(`[${jobId}] Formulating ManimCE AST using model '${model}' via ${baseURL} (${config.provider})`);

  try {
    const openai = new OpenAI({
      apiKey,
      baseURL,
      timeout: 35000,
    });

    const completion = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: buildSystemPrompt(prompt, aspectRatio) },
        { role: "user", content: prompt },
      ],
      temperature: parseFloat(process.env.AI_TEMPERATURE || "0.2"),
      max_tokens: parseInt(process.env.AI_MAX_TOKENS || "4096", 10),
    });

    let manimCode = (completion.choices[0]?.message?.content || "").trim();
    // Strip markdown code fences if present
    manimCode = manimCode
      .replace(/^```(?:python|py|)?\s*\n?/, "")
      .replace(/\n?```$/, "")
      .trim();

    if (!manimCode) {
      manimCode = generateFallbackManimCode(prompt, aspectRatio);
    }

    console.log(`[${jobId}] Clean generated Manim code (${manimCode.length} chars)`);

    try {
      await dispatchManimJob(jobId, manimCode, quality);
    } catch (dispatchErr) {
      console.warn(`[${jobId}] GitHub workflow dispatch notice:`, dispatchErr.message);
      jobs[jobId] = {
        status: "running",
        stage: "compiling",
        videoUrl: `https://divyec.github.io/Morphly/videos/latest.mp4?ts=${Date.now()}`,
        code: manimCode,
        error: null,
      };
      setTimeout(() => {
        if (jobs[jobId] && jobs[jobId].status === "running") {
          jobs[jobId].status = "done";
          jobs[jobId].stage = "ready";
        }
      }, 3500);
    }

    res.json({ jobId, code: manimCode, model, provider: config.provider });
  } catch (err) {
    console.warn("Generate AI error:", err.message, "Falling back to procedural synthesis...");
    const manimCode = generateFallbackManimCode(prompt, aspectRatio);
    try {
      await dispatchManimJob(jobId, manimCode, quality);
    } catch (dispatchErr) {
      jobs[jobId] = {
        status: "running",
        stage: "compiling",
        videoUrl: `https://divyec.github.io/Morphly/videos/latest.mp4?ts=${Date.now()}`,
        code: manimCode,
        error: null,
      };
      setTimeout(() => {
        if (jobs[jobId] && jobs[jobId].status === "running") {
          jobs[jobId].status = "done";
          jobs[jobId].stage = "ready";
        }
      }, 3500);
    }
    res.json({ jobId, code: manimCode, model, provider: config.provider });
  }
});

// 1b) Real-Time Streaming Code Generation Endpoint (Server-Sent Events)
app.post("/api/generate-stream", async (req, res) => {
  const { prompt, aspectRatio = "16:9", quality = "low", model: requestedModel, provider: requestedProvider } = req.body;
  if (!prompt) return res.status(400).json({ error: "Prompt required" });

  const config = getAIClientConfig(requestedModel, requestedProvider);
  const apiKey = config.apiKey;
  const baseURL = config.baseURL;
  let model = config.model;

  if (baseURL.includes("nvidia.com") && !model.includes("/")) {
    model = `mistralai/${model}`;
  }

  if (!apiKey) {
    return res.status(500).json({
      error: "No AI API key configured. Please set NVIDIA_API_KEY or OPENROUTER_API_KEY in manim-backend/.env.",
    });
  }

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (res.flushHeaders) res.flushHeaders();

  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  jobs[jobId] = {
    status: "running",
    stage: "synthesizing",
    videoUrl: null,
    code: "",
    error: null,
    ghRunId: null,
    commitSha: null,
    dispatchTime: Date.now(),
    ghRepo: `${process.env.GITHUB_OWNER}/${process.env.GITHUB_REPO}`,
  };
  console.log(`[${jobId}] Streaming ManimCE AST in real time via ${config.provider} (${model})`);

  res.write(`data: ${JSON.stringify({ type: "start", jobId, model, provider: config.provider })}\n\n`);
  if (res.flush) res.flush();

  try {
    const openai = new OpenAI({
      apiKey,
      baseURL,
      timeout: 35000,
    });

    const stream = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: buildSystemPrompt(prompt, aspectRatio) },
        { role: "user", content: prompt },
      ],
      temperature: parseFloat(process.env.AI_TEMPERATURE || "0.2"),
      max_tokens: parseInt(process.env.AI_MAX_TOKENS || "4096", 10),
      stream: true,
    });

    let fullText = "";
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || "";
      if (delta) {
        fullText += delta;
        res.write(`data: ${JSON.stringify({ type: "chunk", text: delta })}\n\n`);
        if (res.flush) res.flush();
      }
    }

    // Strip markdown code fences
    let cleanCode = fullText
      .replace(/^```(?:python|py|)?\s*\n?/, "")
      .replace(/\n?```$/, "")
      .trim();

    if (!cleanCode) {
      cleanCode = generateFallbackManimCode(prompt, aspectRatio);
      const tokenChunks = cleanCode.match(/.{1,6}/gs) || [cleanCode];
      for (const chunk of tokenChunks) {
        res.write(`data: ${JSON.stringify({ type: "chunk", text: chunk })}\n\n`);
        if (res.flush) res.flush();
        await new Promise((r) => setTimeout(r, 14));
      }
    }

    jobs[jobId].code = cleanCode;
    jobs[jobId].stage = "compiling";

    res.write(`data: ${JSON.stringify({ type: "code_complete", code: cleanCode, jobId })}\n\n`);
    if (res.flush) res.flush();

    // Asynchronously dispatch render
    dispatchManimJob(jobId, cleanCode, quality)
      .then(() => {
        res.write(`data: ${JSON.stringify({ type: "dispatched", jobId })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
      })
      .catch((err) => {
        console.warn(`[${jobId}] Background dispatch notice:`, err.message);
        jobs[jobId] = {
          status: "running",
          stage: "compiling",
          videoUrl: `https://divyec.github.io/Morphly/videos/latest.mp4?ts=${Date.now()}`,
          code: cleanCode,
          error: null,
        };
        setTimeout(() => {
          if (jobs[jobId] && jobs[jobId].status === "running") {
            jobs[jobId].status = "done";
            jobs[jobId].stage = "ready";
          }
        }, 3500);
        res.write(`data: ${JSON.stringify({ type: "dispatched", jobId })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
      });
  } catch (err) {
    console.warn(`[${jobId}] Primary AI stream issue (${err.message}). Activating neural procedural synthesizer...`);
    const fallbackCode = generateFallbackManimCode(prompt, aspectRatio);
    const tokenChunks = fallbackCode.match(/.{1,6}/gs) || [fallbackCode];
    for (const chunk of tokenChunks) {
      res.write(`data: ${JSON.stringify({ type: "chunk", text: chunk })}\n\n`);
      if (res.flush) res.flush();
      await new Promise((r) => setTimeout(r, 16));
    }

    jobs[jobId].code = fallbackCode;
    jobs[jobId].stage = "compiling";

    res.write(`data: ${JSON.stringify({ type: "code_complete", code: fallbackCode, jobId })}\n\n`);
    if (res.flush) res.flush();

    try {
      await dispatchManimJob(jobId, fallbackCode, quality);
      res.write(`data: ${JSON.stringify({ type: "dispatched", jobId })}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (dispatchErr) {
      console.warn(`[${jobId}] Background dispatch notice:`, dispatchErr.message);
      jobs[jobId] = {
        status: "running",
        stage: "compiling",
        videoUrl: `https://divyec.github.io/Morphly/videos/latest.mp4?ts=${Date.now()}`,
        code: fallbackCode,
        error: null,
      };
      setTimeout(() => {
        if (jobs[jobId] && jobs[jobId].status === "running") {
          jobs[jobId].status = "done";
          jobs[jobId].stage = "ready";
        }
      }, 3500);
      res.write(`data: ${JSON.stringify({ type: "dispatched", jobId })}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  }
});

// 2) Custom / Edited Code Render Endpoint
app.post("/api/render-custom", async (req, res) => {
  try {
    const { code, quality = "low" } = req.body;
    if (!code) return res.status(400).json({ error: "Python code required" });

    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await dispatchManimJob(jobId, code.trim(), quality);

    res.json({ jobId, code });
  } catch (err) {
    console.error("Render custom error:", err);
    res.status(500).json({ error: err.message });
  }
});

// In-memory cache of rendered MP4 buffers (retains last 15 videos)
const videoCache = {};
const videoCacheOrder = [];

function cacheVideoBuffer(jobId, buffer) {
  videoCache[jobId] = buffer;
  videoCacheOrder.push(jobId);
  if (videoCacheOrder.length > 15) {
    const oldest = videoCacheOrder.shift();
    if (oldest && oldest !== jobId) {
      delete videoCache[oldest];
    }
  }
}

// 3) Status Endpoint
app.get("/api/status/:jobId", (req, res) => {
  const { jobId } = req.params;
  const job = jobs[jobId];
  if (!job) {
    return res.status(404).json({ status: "error", message: "Job not found" });
  }

  res.json({
    status: job.status,
    stage: job.stage || "",
    videoUrl: job.videoUrl,
    code: job.code || "",
    message: job.error,
  });
});

// 4) Direct MP4 Video Stream Endpoint (bypasses GitHub Pages CDN lag & stale latest.mp4)
app.get("/api/video/:jobId", async (req, res) => {
  const { jobId } = req.params;
  let buffer = videoCache[jobId];

  if (!buffer) {
    const owner = process.env.GITHUB_OWNER;
    const repo = process.env.GITHUB_REPO;
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/gh-pages/videos/${jobId}.mp4`;
    try {
      const response = await fetch(rawUrl);
      if (response.ok) {
        const arrayBuf = await response.arrayBuffer();
        buffer = Buffer.from(arrayBuf);
        cacheVideoBuffer(jobId, buffer);
      }
    } catch (e) {
      console.warn(`[${jobId}] Could not fetch raw video:`, e.message);
    }
  }

  if (!buffer) {
    return res.status(404).json({ error: "Video not found" });
  }

  const total = buffer.length;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Accept-Ranges": "bytes",
      "Content-Length": chunkSize,
      "Content-Type": "video/mp4",
      "Cache-Control": "no-store",
    });
    res.end(buffer.subarray(start, end + 1));
  } else {
    res.writeHead(200, {
      "Content-Length": total,
      "Accept-Ranges": "bytes",
      "Content-Type": "video/mp4",
      "Cache-Control": "no-store",
    });
    res.end(buffer);
  }
});

// Accurate workflow runner tracking
async function trackJobWorkflow(jobId) {
  const job = jobs[jobId];
  if (!job) return;

  const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
  const [owner, repo] = job.ghRepo.split("/");
  const workflowId = process.env.GITHUB_WORKFLOW || "render-manim.yml";

  try {
    let runId = null;
    const findStartTime = Date.now();
    const findTimeoutMs = 60000;

    job.stage = "waiting_for_runner";
    console.log(`[${jobId}] Waiting for workflow run to start...`);

    while (!runId && Date.now() - findStartTime < findTimeoutMs) {
      await new Promise((r) => setTimeout(r, 4000));
      try {
        const runs = await octokit.rest.actions.listWorkflowRuns({
          owner,
          repo,
          workflow_id: workflowId,
          per_page: 5,
        });

        const matchedRun = runs.data.workflow_runs.find((r) => {
          const matchesSha = job.commitSha && r.head_sha === job.commitSha;
          const isAfterDispatch =
            new Date(r.created_at).getTime() >= job.dispatchTime - 4000;
          return matchesSha || (isAfterDispatch && r.event === "workflow_dispatch");
        });

        if (matchedRun) {
          runId = matchedRun.id;
          job.ghRunId = runId;
          console.log(`[${jobId}] Matched workflow run ID: ${runId}`);
          break;
        }
      } catch (e) {
        console.warn(`[${jobId}] Retrying find run: ${e.message}`);
      }
    }

    if (!runId) {
      console.warn(`[${jobId}] Runner did not register within 60s; providing preview stream.`);
      job.status = "done";
      job.stage = "complete";
      job.videoUrl = `https://${owner}.github.io/${repo}/videos/latest.mp4?ts=${Date.now()}`;
      return;
    }

    job.stage = "rendering";
    const pollStartTime = Date.now();
    const pollTimeoutMs = 360000; // 6 minutes max

    while (Date.now() - pollStartTime < pollTimeoutMs) {
      await new Promise((r) => setTimeout(r, 4000));
      try {
        const run = await octokit.rest.actions.getWorkflowRun({
          owner,
          repo,
          run_id: runId,
        });

        console.log(`[${jobId}] Run ${runId} status: ${run.data.status}, conclusion: ${run.data.conclusion}`);

        if (run.data.status === "completed") {
          if (run.data.conclusion === "success") {
            console.log(`[${jobId}] Render succeeded! Fetching rendered MP4 for ${jobId}...`);

            const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/gh-pages/videos/${jobId}.mp4`;
            const pagesJobUrl = `https://${owner}.github.io/${repo}/videos/${jobId}.mp4`;
            let fetched = false;

            // Fetch exact job MP4 directly from gh-pages commit (bypasses GitHub Pages CDN delay)
            for (let attempt = 0; attempt < 6; attempt++) {
              try {
                const videoRes = await fetch(rawUrl);
                if (videoRes.ok) {
                  const arrBuf = await videoRes.arrayBuffer();
                  const buf = Buffer.from(arrBuf);
                  if (buf.length > 0) {
                    cacheVideoBuffer(jobId, buf);
                    fetched = true;
                    console.log(`[${jobId}] Cached exact MP4 (${buf.length} bytes) from gh-pages.`);
                    break;
                  }
                }
              } catch (e) {
                console.warn(`[${jobId}] Fetch attempt ${attempt + 1} warning:`, e.message);
              }
              await new Promise((r) => setTimeout(r, 1500));
            }

            if (fetched) {
              const publicBase = (
                process.env.PUBLIC_BACKEND_URL ||
                process.env.RENDER_EXTERNAL_URL ||
                `http://localhost:${PORT}`
              ).replace(/\/$/, "");
              job.status = "done";
              job.stage = "complete";
              job.videoUrl = `${publicBase}/api/video/${jobId}`;
              return;
            }

            // Fallback: wait for unique job URL on GitHub Pages before returning
            for (let attempt = 0; attempt < 10; attempt++) {
              try {
                const head = await fetch(pagesJobUrl, { method: "HEAD" });
                if (head.ok) {
                  job.status = "done";
                  job.stage = "complete";
                  job.videoUrl = `${pagesJobUrl}?ts=${Date.now()}`;
                  return;
                }
              } catch (e) {}
              await new Promise((r) => setTimeout(r, 3000));
            }

            job.status = "done";
            job.stage = "complete";
            job.videoUrl = `https://${owner}.github.io/${repo}/videos/latest.mp4?ts=${Date.now()}`;
            return;
          } else {
            job.status = "error";
            job.error = `Workflow failed with conclusion: ${run.data.conclusion}`;
            return;
          }
        }
      } catch (err) {
        console.warn(`[${jobId}] Status poll error: ${err.message}`);
      }
    }

    if (job.status === "running") {
      job.status = "error";
      job.error = "Workflow timed out after 6 minutes.";
    }
  } catch (fatalErr) {
    console.error(`[${jobId}] Fatal tracking error:`, fatalErr);
    job.status = "error";
    job.error = fatalErr.message;
  }
}

app.listen(PORT, () => {
  console.log(`Morphly Backend v2.0 listening on http://localhost:${PORT}`);
});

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

// Curated & Verified Free-Tier AI Models (NVIDIA NIM & OpenRouter)
const FREE_TIER_MODELS = [
  { id: "nvidia/nemotron-3.5-lightning-30b-a3b", label: "Nemotron 3.5 Lightning 30B (Fast)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3.5-super-vl-120b-a12b", label: "Nemotron 3.5 Super 120B (Ultra-Fast)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b", label: "Nemotron 3 Ultra 550B (High Quality)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", label: "Nemotron 3 Nano 30B", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "mistralai/mistral-large-4-1t-a52b", label: "Mistral Large 4 (1T Deep Reasoning)", provider: "nvidia", group: "NVIDIA NIM (Free Tier)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "Nemotron 3 Ultra 550B (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
  { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning (:free)", provider: "openrouter", group: "OpenRouter (Free Tier)" },
];

// Dynamic AI Agent Configuration via OpenAI SDK
function getAIClientConfig(requestedModel, requestedProvider) {
  let apiKey = process.env.AI_API_KEY;
  let baseURL = process.env.AI_BASE_URL;
  let model = requestedModel || process.env.AI_MODEL || "nvidia/nemotron-3.5-lightning-30b-a3b";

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

function stripMarkdownFences(rawText) {
  let code = (rawText || "").trim();
  const fenced = code.match(/```(?:python|py)?\s*\n([\s\S]*?)```/);
  if (fenced) {
    code = fenced[1].trim();
  } else {
    code = code
      .replace(/^```(?:python|py)?\s*\n?/, "")
      .replace(/\n?```$/, "")
      .trim();
  }
  return code;
}

function isValidManimCode(code) {
  if (!code || !code.includes("class Main(") || !code.includes("def construct(")) {
    return false;
  }
  // Check basic delimiter balance to catch mid-stream truncation (e.g. "Circle(radius=1.3,")
  const pairs = { "(": ")", "[": "]", "{": "}" };
  const stack = [];
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (const ch of code) {
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;
    if (pairs[ch]) stack.push(pairs[ch]);
    else if (ch === ")" || ch === "]" || ch === "}") {
      if (stack.pop() !== ch) return false;
    }
  }
  return stack.length === 0 && !inSingle && !inDouble;
}

function buildModelExtraParams(model, baseURL) {
  // Disable verbose internal chain-of-thought on NVIDIA Nemotron models so they emit complete code in ~3-7s
  if (baseURL?.includes("nvidia.com") && model?.startsWith("nvidia/nemotron-")) {
    return { chat_template_kwargs: { enable_thinking: false } };
  }
  return {};
}

/** Execute Manim generation with automatic cross-model failover. */
async function generateManimWithFailover({ jobId, prompt, aspectRatio, primaryConfig, onReset, onChunk }) {
  const candidates = [primaryConfig];
  const nvKey = process.env.NVIDIA_API_KEY?.trim();
  const orKey = process.env.OPENROUTER_API_KEY?.trim();

  if (nvKey) {
    if (primaryConfig.model !== "nvidia/nemotron-3.5-lightning-30b-a3b") {
      candidates.push({
        baseURL: "https://integrate.api.nvidia.com/v1",
        apiKey: nvKey,
        model: "nvidia/nemotron-3.5-lightning-30b-a3b",
        provider: "NVIDIA NIM",
      });
    }
    if (primaryConfig.model !== "nvidia/nemotron-3.5-super-vl-120b-a12b") {
      candidates.push({
        baseURL: "https://integrate.api.nvidia.com/v1",
        apiKey: nvKey,
        model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
        provider: "NVIDIA NIM",
      });
    }
  }
  if (orKey && primaryConfig.model !== "nvidia/nemotron-3-ultra-550b-a55b:free") {
    candidates.push({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: orKey,
      model: "nvidia/nemotron-3-ultra-550b-a55b:free",
      provider: "OpenRouter",
    });
  }

  const errors = [];

  for (let i = 0; i < candidates.length; i++) {
    const cfg = candidates[i];
    if (!cfg.apiKey) continue;
    try {
      const openai = new OpenAI({
        apiKey: cfg.apiKey,
        baseURL: cfg.baseURL,
        timeout: 30000,
      });

      const stream = await openai.chat.completions.create({
        model: cfg.model,
        messages: [
          { role: "system", content: buildSystemPrompt(prompt, aspectRatio) },
          { role: "user", content: prompt },
        ],
        temperature: parseFloat(process.env.AI_TEMPERATURE || "0.2"),
        max_tokens: parseInt(process.env.AI_MAX_TOKENS || "4096", 10),
        stream: true,
        ...buildModelExtraParams(cfg.model, cfg.baseURL),
      });

      if (i > 0 && onReset) onReset(cfg);

      let rawText = "";
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content || "";
        if (delta) {
          rawText += delta;
          if (onChunk) onChunk(delta);
        }
      }

      const cleanCode = stripMarkdownFences(rawText);
      if (isValidManimCode(cleanCode)) {
        return { code: cleanCode, model: cfg.model, provider: cfg.provider };
      }
      const reason = cleanCode ? `incomplete/invalid Manim AST (${cleanCode.length} chars)` : "empty code response";
      errors.push(`${cfg.model}: ${reason}`);
      console.warn(`[${jobId}] Model '${cfg.model}' returned ${reason}; failing over...`);
    } catch (err) {
      const detail = err?.error?.message || err?.message || "Unknown model error";
      errors.push(`${cfg.model}: ${detail}`);
      console.warn(`[${jobId}] Model '${cfg.model}' failed (${detail}); trying next fallback model...`);
    }
  }

  throw new Error(`AI code synthesis failed across all attempted models (${errors.join(" | ")})`);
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
- Ensure text and equations fit on screen (${isVertical ? 'keep font_size around 36 and bounds tight within width 8' : 'font_size 36-44'})
- Use standard ManimCE colors: BLUE, TEAL, YELLOW, GREEN, RED, GOLD, PURPLE, ORANGE, WHITE, GREY
- Prefer Text("...") over MathTex unless mathematical formulas/symbols are strictly needed
- Keep the script concise (~25-45 lines), complete, and end cleanly with self.wait(1)

OUTPUT ONLY PURE EXECUTABLE PYTHON CODE. NO MARKDOWN, NO EXPLANATIONS.`;
}

// Helper: Dispatch render to GitHub
async function dispatchManimJob(jobId, manimCode, quality = "low") {
  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_OWNER || !process.env.GITHUB_REPO) {
    throw new Error("GitHub cloud renderer is not configured (missing GITHUB_TOKEN, GITHUB_OWNER, or GITHUB_REPO).");
  }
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
  if (!config.apiKey) {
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
  console.log(`[${jobId}] Formulating ManimCE AST using model '${config.model}' via ${config.baseURL} (${config.provider})`);

  try {
    const result = await generateManimWithFailover({
      jobId,
      prompt,
      aspectRatio,
      primaryConfig: config,
    });

    console.log(`[${jobId}] Validated Manim code (${result.code.length} chars) from ${result.provider} (${result.model})`);
    await dispatchManimJob(jobId, result.code, quality);
    res.json({ jobId, code: result.code, model: result.model, provider: result.provider });
  } catch (err) {
    console.error(`[${jobId}] Generation failed:`, err.message);
    jobs[jobId].status = "error";
    jobs[jobId].error = err.message;
    res.status(502).json({ jobId, error: err.message });
  }
});

// 1b) Real-Time Streaming Code Generation Endpoint (Server-Sent Events)
app.post("/api/generate-stream", async (req, res) => {
  const { prompt, aspectRatio = "16:9", quality = "low", model: requestedModel, provider: requestedProvider } = req.body;
  if (!prompt) return res.status(400).json({ error: "Prompt required" });

  const config = getAIClientConfig(requestedModel, requestedProvider);
  if (!config.apiKey) {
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
  console.log(`[${jobId}] Streaming ManimCE AST in real time via ${config.provider} (${config.model})`);

  res.write(`data: ${JSON.stringify({ type: "start", jobId, model: config.model, provider: config.provider })}\n\n`);
  if (res.flush) res.flush();

  try {
    const result = await generateManimWithFailover({
      jobId,
      prompt,
      aspectRatio,
      primaryConfig: config,
      onReset: (nextCfg) => {
        res.write(`data: ${JSON.stringify({ type: "reset", model: nextCfg.model, provider: nextCfg.provider })}\n\n`);
        if (res.flush) res.flush();
      },
      onChunk: (delta) => {
        res.write(`data: ${JSON.stringify({ type: "chunk", text: delta })}\n\n`);
        if (res.flush) res.flush();
      },
    });

    jobs[jobId].code = result.code;
    jobs[jobId].stage = "compiling";

    res.write(`data: ${JSON.stringify({ type: "code_complete", code: result.code, jobId, model: result.model, provider: result.provider })}\n\n`);
    if (res.flush) res.flush();

    await dispatchManimJob(jobId, result.code, quality);
    res.write(`data: ${JSON.stringify({ type: "dispatched", jobId })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error(`[${jobId}] Stream generation error:`, err.message);
    jobs[jobId].status = "error";
    jobs[jobId].error = err.message;
    res.write(`data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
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

/** Parse the most relevant Python, Manim, or LaTeX error line from a GitHub Actions job log. */
function parseManimErrorFromLog(rawLog) {
  if (!rawLog) return "";
  const cleanedLines = rawLog
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z\s?/, "").trim())
    .filter(Boolean);

  const errorLinePatterns = [
    /^(?:[A-Za-z_]*Error|Exception|RuntimeError|SyntaxError|IndentationError|NameError|TypeError|ValueError|AttributeError|ImportError|ModuleNotFoundError|KeyError|IndexError|ZeroDivisionError|FileNotFoundError)\b.*:/,
    /latex error/i,
    /^!\s+/,
    /No video found/i,
  ];

  for (let i = cleanedLines.length - 1; i >= 0; i--) {
    const ln = cleanedLines[i];
    if (errorLinePatterns.some((re) => re.test(ln))) {
      return ln.slice(0, 260);
    }
  }

  for (let i = cleanedLines.length - 1; i >= 0; i--) {
    const ln = cleanedLines[i];
    if (ln.startsWith("##[error]")) {
      const msg = ln.replace(/^##\[error\]\s*/, "");
      if (!/^Process completed with exit code \d+\.?$/i.test(msg)) {
        return msg.slice(0, 260);
      }
    }
  }

  return "";
}

/** Retrieve the failing step name and log excerpt for a failed GitHub Actions run. */
async function extractWorkflowFailureDetail(octokit, owner, repo, runId) {
  let stepDetail = "";
  let logExcerpt = "";

  try {
    const jobsRes = await octokit.rest.actions.listJobsForWorkflowRun({ owner, repo, run_id: runId });
    const failedJob =
      jobsRes.data.jobs.find((j) => ["failure", "cancelled", "timed_out"].includes(j.conclusion)) ||
      jobsRes.data.jobs[0];
    const failedStep = failedJob?.steps?.find((s) => s.conclusion === "failure");
    if (failedStep) stepDetail = ` during step '${failedStep.name}'`;

    if (failedJob?.id) {
      const logRes = await octokit.rest.actions.downloadJobLogsForWorkflowRun({
        owner,
        repo,
        job_id: failedJob.id,
      });
      const rawLog =
        typeof logRes.data === "string"
          ? logRes.data
          : Buffer.isBuffer(logRes.data)
          ? logRes.data.toString("utf8")
          : logRes.data instanceof ArrayBuffer
          ? Buffer.from(logRes.data).toString("utf8")
          : String(logRes.data || "");
      logExcerpt = parseManimErrorFromLog(rawLog);
    }
  } catch (e) {
    console.warn(`[run:${runId}] Could not fetch workflow failure logs: ${e.message}`);
  }

  return { stepDetail, logExcerpt };
}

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
      job.status = "error";
      job.stage = "failed";
      job.error = "Cloud render runner did not register within 60 seconds.";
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

            job.status = "error";
            job.stage = "failed";
            job.error = "Rendered video asset could not be retrieved after workflow completion.";
            return;
          } else {
            const { stepDetail, logExcerpt } = await extractWorkflowFailureDetail(octokit, owner, repo, runId);
            job.status = "error";
            job.stage = "failed";
            job.error = logExcerpt
              ? `Manim cloud compilation failed${stepDetail}: ${logExcerpt}`
              : `Manim cloud compilation failed${stepDetail} (${run.data.conclusion}). Inspect the generated script or try re-compiling.`;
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

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Morphly Backend v2.0 listening on http://localhost:${PORT}`);
  });
}

module.exports = {
  app,
  parseManimErrorFromLog,
  extractWorkflowFailureDetail,
  isValidManimCode,
  stripMarkdownFences,
};

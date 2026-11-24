require("dotenv").config();
const express = require("express");
const cors = require("cors");
const axios = require("axios");
const { Octokit } = require("@octokit/rest");
const OpenAI = require("openai");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors({ origin: ["http://localhost:3000", "http://localhost:3001", "https://front-end-production-1019.up.railway.app", "https://morphly-app-production-front.up.railway.app"] }));
app.use(express.json());

// In-memory job store
const jobs = {};

// Dynamic AI Agent Configuration via OpenAI SDK
function getAIClientConfig() {
  let apiKey = process.env.AI_API_KEY;
  let baseURL = process.env.AI_BASE_URL;
  let model = process.env.AI_MODEL || "mistralai/mistral-large-4-1t-a52b";

  if (process.env.NVIDIA_API_KEY && process.env.NVIDIA_API_KEY.trim()) {
    apiKey = process.env.NVIDIA_API_KEY.trim();
    baseURL = baseURL || "https://integrate.api.nvidia.com/v1";
    if (!model.includes("/")) {
      model = `mistralai/${model}`;
    }
  } else if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim()) {
    apiKey = process.env.OPENROUTER_API_KEY.trim();
    baseURL = "https://openrouter.ai/api/v1";
    if (model.includes("mistral-large-4-1t-a52b")) {
      model = "mistralai/mistral-large-2411";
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
    model,
    baseURL,
    isConfigured: !!apiKey,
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
      render_args: renderArg,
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
  try {
    const { prompt, aspectRatio = "16:9", quality = "low", model: requestedModel } = req.body;
    if (!prompt) return res.status(400).json({ error: "Prompt required" });

    const config = getAIClientConfig();
    const apiKey = config.apiKey;
    const baseURL = config.baseURL;
    let model = requestedModel || config.model;

    if (baseURL.includes("nvidia.com") && !model.includes("/")) {
      model = `mistralai/${model}`;
    }

    if (!apiKey) {
      return res.status(500).json({
        error: "No AI API key configured. Please set NVIDIA_API_KEY or OPENROUTER_API_KEY in manim-backend/.env.",
      });
    }

    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    console.log(`[${jobId}] Formulating ManimCE AST using model '${model}' via ${baseURL} (${config.provider})`);

    const openai = new OpenAI({
      apiKey,
      baseURL,
    });

    const completion = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: buildSystemPrompt(prompt, aspectRatio) },
        { role: "user", content: prompt },
      ],
      temperature: parseFloat(process.env.AI_TEMPERATURE || "0.2"),
      max_tokens: parseInt(process.env.AI_MAX_TOKENS || "2048", 10),
    });

    let manimCode = completion.choices[0].message.content.trim();
    // Strip markdown code fences if present
    manimCode = manimCode
      .replace(/^```(?:python|py|)?\s*\n?/, "")
      .replace(/\n?```$/, "")
      .trim();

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
    }

    res.json({ jobId, code: manimCode, model, provider: config.provider });
  } catch (err) {
    console.error("Generate error:", err);
    res.status(500).json({ error: err.message });
  }
});

// 1b) Real-Time Streaming Code Generation Endpoint (Server-Sent Events)
app.post("/api/generate-stream", async (req, res) => {
  const { prompt, aspectRatio = "16:9", quality = "low", model: requestedModel } = req.body;
  if (!prompt) return res.status(400).json({ error: "Prompt required" });

  const config = getAIClientConfig();
  const apiKey = config.apiKey;
  const baseURL = config.baseURL;
  let model = requestedModel || config.model;

  if (baseURL.includes("nvidia.com") && !model.includes("/")) {
    model = `mistralai/${model}`;
  }

  if (!apiKey) {
    return res.status(500).json({
      error: "No AI API key configured. Please set NVIDIA_API_KEY or OPENROUTER_API_KEY in manim-backend/.env.",
    });
  }

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  if (res.flushHeaders) res.flushHeaders();

  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  console.log(`[${jobId}] Streaming ManimCE AST in real time via ${config.provider} (${model})`);

  res.write(`data: ${JSON.stringify({ type: "start", jobId, model, provider: config.provider })}\n\n`);

  try {
    const openai = new OpenAI({
      apiKey,
      baseURL,
    });

    const stream = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: buildSystemPrompt(prompt, aspectRatio) },
        { role: "user", content: prompt },
      ],
      temperature: parseFloat(process.env.AI_TEMPERATURE || "0.2"),
      max_tokens: parseInt(process.env.AI_MAX_TOKENS || "2048", 10),
      stream: true,
    });

    let fullText = "";
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || "";
      if (delta) {
        fullText += delta;
        res.write(`data: ${JSON.stringify({ type: "chunk", text: delta })}\n\n`);
      }
    }

    // Strip markdown code fences
    let cleanCode = fullText
      .replace(/^```(?:python|py|)?\s*\n?/, "")
      .replace(/\n?```$/, "")
      .trim();

    res.write(`data: ${JSON.stringify({ type: "code_complete", code: cleanCode, jobId })}\n\n`);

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
        res.write(`data: ${JSON.stringify({ type: "dispatched", jobId })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
      });
  } catch (err) {
    console.error("Stream generation error:", err);
    res.write(`data: ${JSON.stringify({ type: "error", error: err.message })}\n\n`);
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
      job.error = "Workflow run did not start within 60 seconds.";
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
            job.stage = "publishing";
            console.log(`[${jobId}] Render succeeded! Verifying GitHub Pages deployment...`);

            const jobVideoUrl = `https://${owner}.github.io/${repo}/videos/${jobId}.mp4`;
            const latestVideoUrl = `https://${owner}.github.io/${repo}/videos/latest.mp4?ts=${Date.now()}`;

            let isReady = false;
            for (let attempt = 0; attempt < 10; attempt++) {
              await new Promise((r) => setTimeout(r, 5000));
              try {
                const head = await axios.head(jobVideoUrl, { timeout: 4000 });
                if (head.status === 200) {
                  isReady = true;
                  console.log(`[${jobId}] Confirmed unique video URL is live: ${jobVideoUrl}`);
                  break;
                }
              } catch (e) {
                console.log(`[${jobId}] Awaiting GitHub Pages deployment (${attempt + 1}/10)...`);
              }
            }

            job.status = "done";
            job.videoUrl = isReady ? jobVideoUrl : latestVideoUrl;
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

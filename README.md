# MORPHLY // Mathematical Animation Atelier

> [!TIP]
> **Live Deployed App:** **[https://morphly-app-production-front.up.railway.app/](https://morphly-app-production-front.up.railway.app/)**
>
> **Backend API Gateway:** `https://morphly-app-production.up.railway.app/` · **Render Pipeline:** [`DivyeC/Morphly`](https://github.com/DivyeC/Morphly)

**Morphly** is an AI-powered mathematical animation studio that turns natural language prompts and formulas into **Manim Community Edition (ManimCE)** Python scripts, streams the generated code in real time, compiles 60fps H.264 MP4 animations on headless GitHub Actions runners, and streams the rendered videos directly back to the browser.

---

## Highlights

- **Real-Time SSE Code Streaming (`/api/generate-stream`):** Streams ManimCE Python code token-by-token into the console terminal as the LLM formulates the scene, with automatic fallback to `/api/generate`.
- **Multi-Provider AI with Automatic Failover:** Supports **NVIDIA NIM** (default: `nvidia/nemotron-3.5-lightning-30b-a3b`, plus Nemotron 3.5 Super 120B, Nemotron 3 Ultra 550B, Nemotron 3 Nano 30B, Mistral Large 4) and **OpenRouter** free-tier models, guarded by delimiter/AST validation (`isValidManimCode`) and cross-model failover.
- **In-Browser Code Studio (`/api/render-custom`):** Inspect, edit, copy, and re-compile generated `Main(Scene)` scripts directly without re-prompting.
- **Dual-Format Framing:** Supports **16:9** widescreen and **9:16** vertical (`1080×1920`) aspect ratios with dynamic camera/font framing rules.
- **Per-Job Cloud Rendering & Video Streaming:** Commits each job's script to [`DivyeC/Morphly`](https://github.com/DivyeC/Morphly), dispatches `.github/workflows/render-manim.yml`, rotates the latest 10 rendered MP4s on `gh-pages`, and serves exact per-job videos via `/api/video/:jobId` with HTTP `Range` support and an in-memory LRU cache.
- **Interactive 3D Atelier UI:** Built with React 19, React Router 7 (`/` landing page and `/console` workspace), Three.js / `@react-three/fiber`, and Framer Motion, including a local Specimen Rotation Vault (`localStorage`).

---

## Architecture

```mermaid
flowchart LR
    U["Browser (React 19 UI)"] -->|"POST /api/generate-stream"| B["Express API Gateway (manim-backend)"]
    B -->|"Stream & Failover"| AI["NVIDIA NIM / OpenRouter"]
    B -->|"Commit generated/job_*.py & Dispatch"| GH["GitHub Actions (DivyeC/Morphly)"]
    GH -->|"Render MP4 (ManimCE)"| GP["gh-pages (10-video rotation)"]
    B -->|"Fetch & Cache MP4"| GP
    U -->|"Poll /api/status/:jobId & Stream /api/video/:jobId"| B
```

---

## Repository Structure

```text
Morphly-app/
├── manim-frontend/               # React 19 + Three.js web studio
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── LandingPage.js    # WebGL 3D centerpiece, showcase, taxonomy index
│   │   │   └── ConsolePage.js    # Prompt studio, SSE terminal, model selector, player
│   │   └── components/           # ArchiveDrawer, MathCenterpiece3D, MorphlyErrorVideo, etc.
│   ├── package.json
│   └── railway.json
│
└── manim-backend/                # Express 5 REST & SSE API gateway
    ├── server.js                 # AI synthesis/failover, GitHub dispatch, MP4 range streaming
    ├── .env.example
    ├── package.json
    └── railway.json
```

> Companion render repository: **[`DivyeC/Morphly`](https://github.com/DivyeC/Morphly)** hosts `.github/workflows/render-manim.yml` and the `generated/` scripts + `gh-pages` video artifacts.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React `19.2`, React Router `7`, Three.js + `@react-three/fiber` + `@react-three/drei`, Framer Motion, `serve` |
| **Backend** | Node.js, Express `5`, `openai` SDK (NVIDIA NIM / OpenRouter compatible), `@octokit/rest`, `dotenv`, `cors` |
| **Cloud Renderer** | GitHub Actions (`pavelzw/manim_community_renderer`), GitHub Pages (`peaceiris/actions-gh-pages`) |
| **Hosting** | Railway (separate frontend and backend services) |

---

## Local Development

### 1. Backend (`manim-backend`)

```bash
cd manim-backend
cp .env.example .env
npm install
npm start
```

Configure `manim-backend/.env`:

```env
PORT=8000
GITHUB_TOKEN=your_github_personal_access_token
GITHUB_OWNER=DivyeC
GITHUB_REPO=Morphly
GITHUB_WORKFLOW=render-manim.yml

AI_BASE_URL=https://integrate.api.nvidia.com/v1
AI_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b
NVIDIA_API_KEY=your_nvidia_api_key
OPENROUTER_API_KEY=your_openrouter_api_key

# Set in production so /api/status returns your public backend URL
PUBLIC_BACKEND_URL=http://localhost:8000
```

### 2. Frontend (`manim-frontend`)

```bash
cd manim-frontend
cp .env.example .env
npm install
npm run dev
```

Configure `manim-frontend/.env`:

```env
REACT_APP_API_URL=http://localhost:8000
PORT=3000
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Health check and active AI provider/model metadata |
| `GET` | `/api/config` | Active configuration status and available free-tier models |
| `POST` | `/api/generate` | Generate ManimCE code and dispatch render job (JSON) |
| `POST` | `/api/generate-stream` | Stream generated ManimCE code via SSE and dispatch render job |
| `POST` | `/api/render-custom` | Dispatch a user-edited ManimCE Python script |
| `GET` | `/api/status/:jobId` | Poll job status (`running` / `done` / `error`), code, and `videoUrl` |
| `GET` | `/api/video/:jobId` | Stream rendered MP4 with HTTP `Range` support |

---

## Production Deployment (Railway)

- **Frontend:** [https://morphly-app-production-front.up.railway.app/](https://morphly-app-production-front.up.railway.app/) (`manim-frontend/` root directory, `REACT_APP_API_URL` pointing to the backend).
- **Backend:** `https://morphly-app-production.up.railway.app/` (`manim-backend/` root directory, with `GITHUB_TOKEN`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY`, and `PUBLIC_BACKEND_URL` configured).

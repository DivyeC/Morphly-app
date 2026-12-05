import React, { useCallback, useEffect, useRef, useState } from "react";

const VIDEO_DURATION_SEC = 6.0;

function drawRoundedRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapErrorLines(ctx, rawError, maxWidth, maxLines) {
  const cleanErr = String(rawError || "Unknown pipeline failure encountered.")
    .replace(/\s+/g, " ")
    .trim();

  const words = cleanErr.split(" ");
  const lines = [];
  let currentLine = "";

  const pushWordWithCharWrap = (word) => {
    for (const ch of word) {
      const candidate = currentLine + ch;
      if (ctx.measureText(candidate).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = ch;
      } else {
        currentLine = candidate;
      }
    }
  };

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
    } else if (ctx.measureText(word).width > maxWidth) {
      if (currentLine) {
        lines.push(currentLine);
        currentLine = "";
      }
      pushWordWithCharWrap(word);
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);

  if (lines.length <= maxLines) return lines;

  const clipped = lines.slice(0, maxLines);
  let last = clipped[maxLines - 1];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, -1);
  }
  clipped[maxLines - 1] = `${last}…`;
  return clipped;
}

function formatTimecode(sec) {
  const clamped = Math.max(0, Math.min(VIDEO_DURATION_SEC, sec));
  const whole = Math.floor(clamped);
  const mins = String(Math.floor(whole / 60)).padStart(2, "0");
  const secs = String(whole % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function easeOutCubic(x) {
  const clamped = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Animated 60fps Manim-styled failure video sequence rendered when synthesis,
 * dispatch, or compilation fails, embedding the relevant error diagnostic.
 */
export function MorphlyErrorVideo({
  error,
  aspectRatio,
  onRetry,
  onInspectCode,
  hasCode,
  retryLabel = "RE-TRY GENERATION",
}) {
  const canvasRef = useRef(null);
  const progressFillRef = useRef(null);
  const scrubberRef = useRef(null);
  const timecodeRef = useRef(null);
  const elapsedRef = useRef(0);
  const isPlayingRef = useRef(true);
  const animFrameRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);

  const renderFrameAt = useCallback(
    (t) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const isVertical = aspectRatio === "9:16";
      const W = isVertical ? 540 : 960;
      const H = isVertical ? 960 : 540;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }

      const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);

      // Deep Manim studio obsidian background with subtle crimson/amber vignette
      ctx.fillStyle = "#030305";
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(
        W / 2,
        H * (isVertical ? 0.34 : 0.36),
        10,
        W / 2,
        H * (isVertical ? 0.34 : 0.36),
        W * 0.55
      );
      glow.addColorStop(0, "rgba(255, 70, 70, 0.14)");
      glow.addColorStop(0.55, "rgba(255, 170, 0, 0.05)");
      glow.addColorStop(1, "rgba(3, 3, 5, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Minimal studio registration corner brackets (non-graph framing)
      const pad = isVertical ? 26 : 30;
      const tick = 18;
      ctx.strokeStyle = `rgba(255, 170, 0, ${0.3 * easeOutCubic(t / 0.5)})`;
      ctx.lineWidth = 1.5;
      const corners = [
        [pad, pad, 1, 1],
        [W - pad, pad, -1, 1],
        [pad, H - pad, 1, -1],
        [W - pad, H - pad, -1, -1],
      ];
      for (const [cx0, cy0, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx0, cy0 + dy * tick);
        ctx.lineTo(cx0, cy0);
        ctx.lineTo(cx0 + dx * tick, cy0);
        ctx.stroke();
      }

      // Top status stamp
      const stampAlpha = easeOutCubic((t - 0.1) / 0.5);
      ctx.save();
      ctx.globalAlpha = stampAlpha;
      ctx.fillStyle = "rgba(255, 120, 120, 0.85)";
      ctx.font = `700 ${isVertical ? 12 : 11}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.fillText("MORPHLY STUDIO // RENDER INTERRUPTED", W / 2, pad + 20);
      ctx.restore();

      // Fractured broken-ring warning emblem (Manim Create-style reveal)
      const cx = W / 2;
      const cy = H * (isVertical ? 0.27 : 0.26);
      const radius = isVertical ? 52 : 44;
      const ringProgress = easeOutCubic(t / 0.9);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.22);

      const segments = 6;
      for (let i = 0; i < segments; i++) {
        const segStart = (i * Math.PI * 2) / segments + 0.08;
        const segEnd = ((i + 1) * Math.PI * 2) / segments - 0.08;
        const drawnEnd = segStart + (segEnd - segStart) * ringProgress;
        const drift = i === 1 || i === 4 ? 5 + pulse * 4 : 0;
        const midAngle = (segStart + segEnd) / 2;
        const ox = Math.cos(midAngle) * drift;
        const oy = Math.sin(midAngle) * drift;

        ctx.strokeStyle =
          i % 2 === 0
            ? `rgba(255, 85, 85, ${0.45 + 0.5 * ringProgress})`
            : `rgba(255, 170, 0, ${0.4 + 0.45 * ringProgress})`;
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ox, oy, radius, segStart, drawnEnd);
        ctx.stroke();
      }

      // Alert glyph inside ring
      ctx.rotate(-t * 0.22);
      ctx.fillStyle = `rgba(255, 95, 95, ${easeOutCubic(t / 0.65) * (0.75 + 0.25 * pulse)})`;
      ctx.font = `700 ${isVertical ? 34 : 30}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", 0, 2);
      ctx.restore();

      // Primary title reveal: "Video Generation Failed"
      const titleReveal = easeOutCubic((t - 0.35) / 0.65);
      const titleY = H * (isVertical ? 0.43 : 0.46) + (1 - titleReveal) * 12;
      ctx.save();
      ctx.globalAlpha = titleReveal;
      ctx.fillStyle = "#f4f4f6";
      ctx.textAlign = "center";
      ctx.font = `600 ${isVertical ? 34 : 38}px Georgia, "Instrument Serif", serif`;
      ctx.fillText("Video Generation Failed", W / 2, titleY);

      // Sweeping crimson-amber divider underline
      const lineReveal = easeOutCubic((t - 0.6) / 0.6);
      const ruleW = (isVertical ? 260 : 320) * lineReveal;
      const ruleGrad = ctx.createLinearGradient(W / 2 - ruleW / 2, 0, W / 2 + ruleW / 2, 0);
      ruleGrad.addColorStop(0, "rgba(255, 85, 85, 0)");
      ruleGrad.addColorStop(0.5, "rgba(255, 170, 0, 0.85)");
      ruleGrad.addColorStop(1, "rgba(255, 85, 85, 0)");
      ctx.strokeStyle = ruleGrad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - ruleW / 2, titleY + 18);
      ctx.lineTo(W / 2 + ruleW / 2, titleY + 18);
      ctx.stroke();

      // Apology subtitle: "Morphly is sorry."
      const subReveal = easeOutCubic((t - 0.85) / 0.6);
      ctx.globalAlpha = subReveal;
      ctx.fillStyle = "#ffaa00";
      ctx.font = `600 ${isVertical ? 22 : 24}px "IBM Plex Mono", monospace`;
      ctx.fillText("Morphly is sorry.", W / 2, H * (isVertical ? 0.51 : 0.57));
      ctx.restore();

      // Embedded Error Diagnostic Box inside Canvas Video Frame
      const errReveal = easeOutCubic((t - 1.2) / 0.65);
      if (errReveal > 0) {
        ctx.save();
        ctx.globalAlpha = errReveal;
        const boxW = W * (isVertical ? 0.86 : 0.78);
        const boxX = (W - boxW) / 2;
        const boxY = H * (isVertical ? 0.59 : 0.66);
        const boxH = isVertical ? 178 : 124;

        ctx.fillStyle = "rgba(255, 70, 70, 0.09)";
        ctx.strokeStyle = "rgba(255, 85, 85, 0.4)";
        ctx.lineWidth = 1.25;
        drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ff7b7b";
        ctx.font = `700 ${isVertical ? 13 : 12}px "IBM Plex Mono", monospace`;
        ctx.textAlign = "left";
        ctx.fillText("RELEVANT ERROR MESSAGE:", boxX + 16, boxY + 24);

        ctx.fillStyle = "#d9dee8";
        ctx.font = `${isVertical ? 13 : 12}px "IBM Plex Mono", monospace`;
        const maxLines = isVertical ? 6 : 4;
        const lines = wrapErrorLines(ctx, error, boxW - 32, maxLines);
        lines.forEach((ln, idx) => {
          ctx.fillText(ln, boxX + 16, boxY + 48 + idx * 19);
        });
        ctx.restore();
      }

      // Sync progress bar & timecode DOM without forcing React re-renders
      if (progressFillRef.current) {
        const pct = Math.min(100, Math.max(0, (t / VIDEO_DURATION_SEC) * 100));
        progressFillRef.current.style.width = `${pct}%`;
      }
      if (scrubberRef.current) {
        scrubberRef.current.setAttribute("aria-valuenow", t.toFixed(1));
      }
      if (timecodeRef.current) {
        timecodeRef.current.textContent = `${formatTimecode(t)} / ${formatTimecode(VIDEO_DURATION_SEC)}`;
      }
    },
    [error, aspectRatio]
  );

  const stopLoop = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const startPlaybackLoop = useCallback(() => {
    stopLoop();
    if (elapsedRef.current >= VIDEO_DURATION_SEC) {
      elapsedRef.current = 0;
    }
    isPlayingRef.current = true;
    setIsPlaying(true);

    let lastTimestamp = null;
    const step = (now) => {
      if (!isPlayingRef.current) {
        animFrameRef.current = null;
        return;
      }
      if (lastTimestamp === null) lastTimestamp = now;
      const dt = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;

      elapsedRef.current = Math.min(VIDEO_DURATION_SEC, elapsedRef.current + dt);
      renderFrameAt(elapsedRef.current);

      if (elapsedRef.current >= VIDEO_DURATION_SEC) {
        isPlayingRef.current = false;
        setIsPlaying(false);
        animFrameRef.current = null;
        return;
      }
      animFrameRef.current = requestAnimationFrame(step);
    };
    renderFrameAt(elapsedRef.current);
    animFrameRef.current = requestAnimationFrame(step);
  }, [renderFrameAt, stopLoop]);

  // Reset & auto-play when error or aspectRatio changes
  useEffect(() => {
    elapsedRef.current = 0;
    startPlaybackLoop();
    return () => {
      isPlayingRef.current = false;
      stopLoop();
    };
  }, [startPlaybackLoop, stopLoop]);

  const handleTogglePlay = () => {
    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      stopLoop();
      renderFrameAt(elapsedRef.current);
    } else {
      startPlaybackLoop();
    }
  };

  const handleReplay = () => {
    elapsedRef.current = 0;
    startPlaybackLoop();
  };

  const handleScrub = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    elapsedRef.current = ratio * VIDEO_DURATION_SEC;
    renderFrameAt(elapsedRef.current);
  };

  const handleScrubKeyDown = (e) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      elapsedRef.current = Math.min(VIDEO_DURATION_SEC, elapsedRef.current + 0.5);
      renderFrameAt(elapsedRef.current);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      elapsedRef.current = Math.max(0, elapsedRef.current - 0.5);
      renderFrameAt(elapsedRef.current);
    }
  };

  return (
    <>
      <div className="neu-error-player-frame">
        <canvas
          ref={canvasRef}
          onClick={handleTogglePlay}
          className={`neu-video-screen ${aspectRatio === "9:16" ? "ratio-vertical" : "ratio-cinema"}`}
          aria-label="Video Generation Failed - Morphly is sorry"
          style={{ cursor: "pointer" }}
        />

        <div className="neu-error-player-bar">
          <button
            type="button"
            className="neu-error-play-btn"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? "Pause error video" : "Play error video"}
          >
            {isPlaying ? "❚❚" : "▶"}
          </button>

          <div
            ref={scrubberRef}
            className="neu-error-scrubber"
            onClick={handleScrub}
            onKeyDown={handleScrubKeyDown}
            role="slider"
            aria-label="Error video timeline"
            aria-valuemin={0}
            aria-valuemax={VIDEO_DURATION_SEC}
            aria-valuenow={0}
            tabIndex={0}
          >
            <div ref={progressFillRef} className="neu-error-scrubber-fill" />
          </div>

          <span ref={timecodeRef} className="neu-error-timecode">
            00:00 / 00:06
          </span>
        </div>
      </div>

      <div className="neu-video-action-row" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            fontFamily: "var(--font-mono)",
            fontSize: "0.72rem",
            color: "#ff6b6b",
          }}
        >
          <span className="error-ping" />
          <span>GENERATION FAILED // MORPHLY IS SORRY</span>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button type="button" className="neu-pill-btn" onClick={handleReplay}>
            ↻ REPLAY
          </button>
          {hasCode && (
            <button type="button" className="neu-pill-btn" onClick={onInspectCode}>
              INSPECT CODE →
            </button>
          )}
          <button type="button" className="neu-pill-btn active" onClick={onRetry}>
            {retryLabel}
          </button>
        </div>
      </div>

      {error && (
        <div className="neu-error-reason-banner">
          <strong>ERROR DETAILS:</strong> {error}
        </div>
      )}
    </>
  );
}

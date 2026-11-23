import React, { useEffect, useState, useRef } from "react";

export function CustomCursor() {
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100 });
  const [trailPos, setTrailPos] = useState({ x: -100, y: -100 });
  const [cursorText, setCursorText] = useState("");
  const [isHovered, setIsHovered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const trailRef = useRef({ x: -100, y: -100 });
  const targetRef = useRef({ x: -100, y: -100 });
  const animFrameRef = useRef(null);

  useEffect(() => {
    // Only enable custom cursor on non-touch devices
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const handleMouseMove = (e) => {
      targetRef.current = { x: e.clientX, y: e.clientY };
      setCursorPos({ x: e.clientX, y: e.clientY });
      if (!isVisible) setIsVisible(true);

      // Check for contextual cursor labels
      const target = e.target.closest("[data-cursor]");
      if (target) {
        setCursorText(target.getAttribute("data-cursor") || "");
        setIsHovered(true);
      } else {
        const isInteractive = e.target.closest("a, button, input, textarea, .dial-opt, .chip-btn");
        setIsHovered(!!isInteractive);
        setCursorText("");
      }
    };

    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseEnter = () => setIsVisible(true);

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("mouseenter", handleMouseEnter);

    // Smooth spring/lerp loop for trailing ring
    const loop = () => {
      const ease = 0.16;
      trailRef.current.x += (targetRef.current.x - trailRef.current.x) * ease;
      trailRef.current.y += (targetRef.current.y - trailRef.current.y) * ease;
      setTrailPos({ x: trailRef.current.x, y: trailRef.current.y });
      animFrameRef.current = requestAnimationFrame(loop);
    };
    animFrameRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("mouseenter", handleMouseEnter);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <>
      {/* Ambient Spotlight illuminating darkroom grid */}
      <div
        className="ambient-cursor-spotlight"
        style={{
          transform: `translate3d(${cursorPos.x - 225}px, ${cursorPos.y - 225}px, 0)`,
        }}
      />

      {/* Trailing Spring Ring with dynamic label */}
      <div
        className={`custom-cursor-follower ${isHovered ? "hovered" : ""} ${cursorText ? "with-text" : ""}`}
        style={{
          transform: `translate3d(${trailPos.x}px, ${trailPos.y}px, 0)`,
        }}
      >
        {cursorText && <span className="cursor-label-text">{cursorText}</span>}
      </div>

      {/* Direct Laser Center Dot */}
      <div
        className="custom-cursor-dot"
        style={{
          transform: `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`,
        }}
      />
    </>
  );
}

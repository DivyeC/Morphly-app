import React, { useRef, useState, useEffect } from "react";

const SCRAMBLE_CHARS = "01∿∆∇∑∫√λπΩΨ#*[]><+-=";

export function MagneticButton({
  children,
  className = "",
  onClick,
  type = "button",
  disabled = false,
  cursorLabel,
  pullStrength = 0.35,
}) {
  const btnRef = useRef(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [displayText, setDisplayText] = useState(typeof children === "string" ? children : "");
  const originalText = useRef(typeof children === "string" ? children : "");
  const scrambleInterval = useRef(null);

  useEffect(() => {
    if (typeof children === "string") {
      originalText.current = children;
      setDisplayText(children);
    }
  }, [children]);

  const handleMouseMove = (e) => {
    if (disabled || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = (e.clientX - centerX) * pullStrength;
    const dy = (e.clientY - centerY) * pullStrength;

    setPosition({ x: dx, y: dy });
  };

  const handleMouseEnter = () => {
    if (disabled || typeof children !== "string") return;

    let iteration = 0;
    clearInterval(scrambleInterval.current);

    scrambleInterval.current = setInterval(() => {
      setDisplayText(
        originalText.current
          .split("")
          .map((char, index) => {
            if (index < iteration) {
              return originalText.current[index];
            }
            if (char === " ") return " ";
            return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
          })
          .join("")
      );

      if (iteration >= originalText.current.length) {
        clearInterval(scrambleInterval.current);
      }
      iteration += 1 / 2;
    }, 30);
  };

  const handleMouseLeave = () => {
    setPosition({ x: 0, y: 0 });
    clearInterval(scrambleInterval.current);
    if (typeof children === "string") {
      setDisplayText(originalText.current);
    }
  };

  return (
    <button
      ref={btnRef}
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`magnetic-button ${className}`}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      data-cursor={cursorLabel}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        transition: position.x === 0 ? "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)" : "transform 0.1s ease-out",
      }}
    >
      <span className="btn-content-inner">
        {typeof children === "string" ? displayText : children}
      </span>
    </button>
  );
}

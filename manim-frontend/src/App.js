import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import { NoiseOverlay } from "./components/NoiseOverlay";
import { CustomCursor } from "./components/CustomCursor";
import { LandingPage } from "./pages/LandingPage";
import { ConsolePage } from "./pages/ConsolePage";

export default function App() {
  return (
    <BrowserRouter>
      <div className="atelier-root">
        {/* Static Non-Animated SVG Noise Texture */}
        <NoiseOverlay />

        {/* Global Spring-Physics Custom Cursor */}
        <CustomCursor />

        {/* Multi-Page Route Architecture */}
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/console" element={<ConsolePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

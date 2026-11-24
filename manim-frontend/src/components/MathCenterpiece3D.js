import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

// Iridescent Kinetic Manifold Sculpture - Balanced Midnight Obsidian Shading & Medium Scale
function IridescentSculpture() {
  const innerRibbonRef = useRef();
  const outerFlowRef = useRef();
  const particlesRef = useRef();
  const groupRef = useRef();

  // Create ambient point cloud of spectral coordinate vertices
  const { particleCoords, particleColors } = useMemo(() => {
    const coords = [];
    const colors = [];
    const spectralPal = [
      new THREE.Color("#ff007f"), // Magenta
      new THREE.Color("#00f0ff"), // Cyan
      new THREE.Color("#8a2be2"), // Violet
      new THREE.Color("#ffaa00"), // Warm Amber
      new THREE.Color("#00ff88"), // Emerald
    ];

    for (let i = 0; i < 55; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = Math.cbrt(Math.random()) * 1.8 + 0.85;
      const sinPhi = Math.sin(phi);

      coords.push(r * sinPhi * Math.cos(theta), r * sinPhi * Math.sin(theta), r * Math.cos(phi));

      const col = spectralPal[Math.floor(Math.random() * spectralPal.length)];
      colors.push(col.r, col.g, col.b);
    }

    return {
      particleCoords: new Float32Array(coords),
      particleColors: new Float32Array(colors),
    };
  }, []);

  useFrame((state, delta) => {
    // Smooth idle multi-axis rotation
    if (innerRibbonRef.current) {
      innerRibbonRef.current.rotation.y += delta * 0.3;
      innerRibbonRef.current.rotation.x += delta * 0.15;
    }
    if (outerFlowRef.current) {
      outerFlowRef.current.rotation.y -= delta * 0.18;
      outerFlowRef.current.rotation.z += delta * 0.09;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.06;
    }

    // Pointer-following tilt physics
    if (groupRef.current) {
      const targetX = (state.pointer.y * Math.PI) / 8;
      const targetY = (state.pointer.x * Math.PI) / 6;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.05);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 0.05);
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.5} rotationIntensity={0.25} floatIntensity={0.4}>
        {/* Core Midnight-Obsidian Iridescent Manifold Ribbon: Balanced Medium Scale & Tone */}
        <mesh ref={innerRibbonRef} scale={0.88}>
          <torusKnotGeometry args={[1.05, 0.35, 256, 48, 2, 3]} />
          <meshPhysicalMaterial
            color="#121520"
            emissive="#060810"
            emissiveIntensity={0.16}
            roughness={0.28}
            metalness={0.65}
            clearcoat={0.9}
            clearcoatRoughness={0.16}
            iridescence={0.88}
            iridescenceIOR={1.5}
            iridescenceThicknessRange={[150, 480]}
            reflectivity={0.9}
          />
        </mesh>

        {/* Concentric Geometric Mathematical Coordinate Cage */}
        <mesh ref={outerFlowRef} scale={1.25}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#00f0ff"
            wireframe={true}
            transparent={true}
            opacity={0.08}
          />
        </mesh>

        {/* Orbiting Multi-Spectral Coordinate Particles */}
        <points ref={particlesRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={particleCoords.length / 3}
              array={particleCoords}
              itemSize={3}
            />
            <bufferAttribute
              attach="attributes-color"
              count={particleColors.length / 3}
              array={particleColors}
              itemSize={3}
            />
          </bufferGeometry>
          <pointsMaterial
            size={0.035}
            vertexColors={true}
            transparent={true}
            opacity={0.6}
            sizeAttenuation={true}
          />
        </points>
      </Float>
    </group>
  );
}

export function MathCenterpiece3D() {
  return (
    <div className="math-3d-container" data-cursor="DRAG">
      <Canvas
        camera={{ position: [0, 0, 5.0], fov: 42 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        {/* Balanced Ambient & Spectral Gradient Fill */}
        <hemisphereLight skyColor="#00f0ff" groundColor="#ffaa00" intensity={0.9} />
        <ambientLight intensity={0.45} color="#101420" />

        {/* Dynamic Studio Gradient Lights */}
        <directionalLight position={[6, 10, 8]} intensity={1.8} color="#ffffff" />
        <directionalLight position={[-8, 4, 6]} intensity={1.5} color="#00f0ff" />
        <directionalLight position={[7, -6, -5]} intensity={1.3} color="#ff007f" />
        <directionalLight position={[-6, -7, 5]} intensity={1.1} color="#ffaa00" />
        <directionalLight position={[0, 8, -6]} intensity={1.0} color="#8a2be2" />

        <IridescentSculpture />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          dampingFactor={0.06}
          rotateSpeed={0.8}
        />
      </Canvas>
    </div>
  );
}

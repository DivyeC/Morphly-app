import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

// Iridescent Obsidian Kinetic Manifold Sculpture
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

    for (let i = 0; i < 65; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = Math.cbrt(Math.random()) * 2.0 + 0.9;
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
      innerRibbonRef.current.rotation.y += delta * 0.32;
      innerRibbonRef.current.rotation.x += delta * 0.16;
    }
    if (outerFlowRef.current) {
      outerFlowRef.current.rotation.y -= delta * 0.18;
      outerFlowRef.current.rotation.z += delta * 0.1;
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
      <Float speed={1.6} rotationIntensity={0.25} floatIntensity={0.4}>
        {/* Core Obsidian Chrome Iridescent Manifold Ribbon: Dark, Compact & Voluptuous */}
        <mesh ref={innerRibbonRef} scale={0.8}>
          <torusKnotGeometry args={[1.05, 0.35, 256, 48, 2, 3]} />
          <meshPhysicalMaterial
            color="#080a10"
            emissive="#000000"
            roughness={0.26}
            metalness={0.72}
            clearcoat={1.0}
            clearcoatRoughness={0.12}
            iridescence={0.85}
            iridescenceIOR={1.5}
            iridescenceThicknessRange={[160, 480]}
            reflectivity={0.9}
          />
        </mesh>

        {/* Concentric Geometric Mathematical Coordinate Cage */}
        <mesh ref={outerFlowRef} scale={1.2}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#00f0ff"
            wireframe={true}
            transparent={true}
            opacity={0.07}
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
            size={0.038}
            vertexColors={true}
            transparent={true}
            opacity={0.65}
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
        camera={{ position: [0, 0, 5.2], fov: 40 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        {/* Subtle Ambient & Gradient Fill */}
        <hemisphereLight skyColor="#00f0ff" groundColor="#ffaa00" intensity={0.5} />
        <ambientLight intensity={0.28} color="#0c1018" />

        {/* Soft Voluptuous Directional Rim Lights */}
        <directionalLight position={[6, 9, 8]} intensity={1.5} color="#ffffff" />
        <directionalLight position={[-8, 5, 6]} intensity={1.2} color="#00f0ff" />
        <directionalLight position={[7, -6, -5]} intensity={1.1} color="#ff007f" />
        <directionalLight position={[-6, -8, 5]} intensity={0.9} color="#ffaa00" />
        <directionalLight position={[0, 8, -6]} intensity={0.8} color="#8a2be2" />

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

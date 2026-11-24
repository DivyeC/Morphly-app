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

    for (let i = 0; i < 40; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = Math.cbrt(Math.random()) * 1.3 + 0.65;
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
      innerRibbonRef.current.rotation.y += delta * 0.28;
      innerRibbonRef.current.rotation.x += delta * 0.14;
    }
    if (outerFlowRef.current) {
      outerFlowRef.current.rotation.y -= delta * 0.15;
      outerFlowRef.current.rotation.z += delta * 0.08;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.05;
    }

    // Pointer-following tilt physics
    if (groupRef.current) {
      const targetX = (state.pointer.y * Math.PI) / 9;
      const targetY = (state.pointer.x * Math.PI) / 7;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.05);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 0.05);
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.35}>
        {/* Core Liquid Obsidian Iridescent Manifold Ribbon: Compact, Deep Dark & Glossy */}
        <mesh ref={innerRibbonRef} scale={0.58}>
          <torusKnotGeometry args={[1.05, 0.35, 256, 48, 2, 3]} />
          <meshPhysicalMaterial
            color="#020204"
            emissive="#000000"
            roughness={0.2}
            metalness={0.82}
            clearcoat={1.0}
            clearcoatRoughness={0.1}
            iridescence={0.92}
            iridescenceIOR={1.6}
            iridescenceThicknessRange={[140, 440]}
            reflectivity={0.95}
          />
        </mesh>

        {/* Concentric Geometric Mathematical Coordinate Cage */}
        <mesh ref={outerFlowRef} scale={0.88}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#00f0ff"
            wireframe={true}
            transparent={true}
            opacity={0.045}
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
            size={0.028}
            vertexColors={true}
            transparent={true}
            opacity={0.45}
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
        camera={{ position: [0, 0, 5.5], fov: 38 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        {/* Deep Dark Ambient & Subdued Hemispheric Fill */}
        <hemisphereLight skyColor="#00f0ff" groundColor="#000000" intensity={0.15} />
        <ambientLight intensity={0.06} color="#050508" />

        {/* Dramatic Grazing Rim Lights for Obsidian Curvature & Iridescent Edge Specular */}
        <directionalLight position={[5, 8, 4]} intensity={1.1} color="#ffffff" />
        <directionalLight position={[-7, 3, -3]} intensity={0.85} color="#00f0ff" />
        <directionalLight position={[3, -6, -4]} intensity={0.75} color="#ff3388" />
        <directionalLight position={[-4, -5, 3]} intensity={0.55} color="#ffaa00" />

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

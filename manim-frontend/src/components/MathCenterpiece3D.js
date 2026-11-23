import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

// Iridescent Kinetic Manifold Sculpture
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
      new THREE.Color("#ffea00"), // Yellow
      new THREE.Color("#00ff88"), // Emerald
    ];

    for (let i = 0; i < 90; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = Math.cbrt(Math.random()) * 2.6 + 1.1;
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
      innerRibbonRef.current.rotation.y += delta * 0.35;
      innerRibbonRef.current.rotation.x += delta * 0.18;
    }
    if (outerFlowRef.current) {
      outerFlowRef.current.rotation.y -= delta * 0.22;
      outerFlowRef.current.rotation.z += delta * 0.12;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.08;
    }

    // Pointer-following tilt physics
    if (groupRef.current) {
      const targetX = (state.pointer.y * Math.PI) / 7;
      const targetY = (state.pointer.x * Math.PI) / 5;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.05);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 0.05);
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.8} rotationIntensity={0.35} floatIntensity={0.5}>
        {/* Core Liquid Chrome Iridescent Manifold Ribbon with Smooth Gradient Reflections */}
        <mesh ref={innerRibbonRef} scale={1.2}>
          <torusKnotGeometry args={[1.05, 0.35, 256, 48, 2, 3]} />
          <meshPhysicalMaterial
            color="#2d3244"
            emissive="#121626"
            emissiveIntensity={0.25}
            roughness={0.36}
            metalness={0.48}
            clearcoat={0.65}
            clearcoatRoughness={0.28}
            iridescence={0.8}
            iridescenceIOR={1.45}
            iridescenceThicknessRange={[140, 480]}
            reflectivity={0.85}
          />
        </mesh>

        {/* Concentric Geometric Mathematical Coordinate Cage */}
        <mesh ref={outerFlowRef} scale={1.6}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#00f0ff"
            wireframe={true}
            transparent={true}
            opacity={0.14}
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
            size={0.045}
            vertexColors={true}
            transparent={true}
            opacity={0.75}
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
        camera={{ position: [0, 0, 4.8], fov: 46 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        {/* Smooth Gradient Sky & Ground Fill */}
        <hemisphereLight skyColor="#00f0ff" groundColor="#ffaa00" intensity={2.0} />
        <ambientLight intensity={1.2} color="#181c2c" />

        {/* Broad Soft Directional Studio Lights for Voluptuous Gradients */}
        <directionalLight position={[8, 12, 10]} intensity={2.8} color="#ffffff" />
        <directionalLight position={[-10, 6, 8]} intensity={2.4} color="#00f0ff" />
        <directionalLight position={[10, -8, -6]} intensity={2.2} color="#ff007f" />
        <directionalLight position={[-8, -10, 6]} intensity={2.0} color="#ffaa00" />
        <directionalLight position={[0, 10, -8]} intensity={1.8} color="#8a2be2" />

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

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
      <Float speed={2.0} rotationIntensity={0.4} floatIntensity={0.6}>
        {/* Core Liquid Chrome Iridescent Manifold Ribbon */}
        <mesh ref={innerRibbonRef} scale={1.2}>
          <torusKnotGeometry args={[1.05, 0.35, 256, 48, 2, 3]} />
          <meshPhysicalMaterial
            color="#2a2e3d"
            emissive="#0d101c"
            emissiveIntensity={0.25}
            roughness={0.16}
            metalness={0.75}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
            iridescence={1.0}
            iridescenceIOR={1.6}
            iridescenceThicknessRange={[140, 520]}
            reflectivity={0.92}
          />
        </mesh>

        {/* Concentric Geometric Mathematical Coordinate Cage */}
        <mesh ref={outerFlowRef} scale={1.6}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#00f0ff"
            emissive="#00f0ff"
            emissiveIntensity={0.35}
            wireframe={true}
            transparent={true}
            opacity={0.3}
          />
        </mesh>

        {/* Pulsing Luminous Mathematical Core Singularity */}
        <pointLight color="#00f0ff" intensity={5.0} distance={7} position={[0, 0, 0]} />

        {/* Multiple High-Intensity Spectral Rim Lights for Prismatic Reflections */}
        <pointLight color="#00f0ff" intensity={6.0} distance={12} position={[3.5, 3.5, 3.5]} decay={2} />
        <pointLight color="#ff007f" intensity={6.0} distance={12} position={[-3.5, -3.0, 3.0]} decay={2} />
        <pointLight color="#ffea00" intensity={4.5} distance={11} position={[2.5, -3.5, -3.0]} decay={2} />
        <pointLight color="#8a2be2" intensity={5.0} distance={11} position={[-3.0, 3.5, -3.0]} decay={2} />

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
            size={0.048}
            vertexColors={true}
            transparent={true}
            opacity={0.85}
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
        <ambientLight intensity={1.4} color="#1b1f2e" />
        <directionalLight position={[6, 9, 8]} intensity={3.5} color="#ffffff" />
        <directionalLight position={[-8, -5, 6]} intensity={2.8} color="#00f0ff" />
        <directionalLight position={[6, -8, -4]} intensity={2.8} color="#ff007f" />
        <directionalLight position={[0, 10, -6]} intensity={2.2} color="#ffea00" />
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

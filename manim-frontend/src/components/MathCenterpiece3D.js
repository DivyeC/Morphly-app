import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

// Dynamic Mathematical Core Mesh
function KineticSculpture() {
  const outerCageRef = useRef();
  const innerKnotRef = useRef();
  const particlesRef = useRef();
  const groupRef = useRef();

  // Create ambient point cloud of coordinate vertices
  const particleCoords = useMemo(() => {
    const coords = [];
    for (let i = 0; i < 70; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = Math.cbrt(Math.random()) * 2.8 + 1.2;
      const sinPhi = Math.sin(phi);
      coords.push(r * sinPhi * Math.cos(theta), r * sinPhi * Math.sin(theta), r * Math.cos(phi));
    }
    return new Float32Array(coords);
  }, []);

  useFrame((state, delta) => {
    // Smooth idle rotations
    if (outerCageRef.current) {
      outerCageRef.current.rotation.y += delta * 0.25;
      outerCageRef.current.rotation.x += delta * 0.12;
    }
    if (innerKnotRef.current) {
      innerKnotRef.current.rotation.y -= delta * 0.45;
      innerKnotRef.current.rotation.z += delta * 0.2;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.08;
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
      <Float speed={2} rotationIntensity={0.4} floatIntensity={0.6}>
        {/* Outer Crystalline Icosahedron Cage */}
        <mesh ref={outerCageRef} scale={1.8}>
          <icosahedronGeometry args={[1, 1]} />
          <meshPhysicalMaterial
            roughness={0.15}
            transmission={0.85}
            thickness={1.2}
            ior={1.6}
            color="#eae6df"
            wireframe={true}
            emissive="#1a2e00"
            emissiveIntensity={0.2}
            transparent
            opacity={0.65}
          />
        </mesh>

        {/* Inner Kinetic Torus Knot (Mathematical Manifold) */}
        <mesh ref={innerKnotRef} scale={0.95}>
          <torusKnotGeometry args={[1, 0.28, 128, 32, 2, 3]} />
          <meshStandardMaterial
            color="#ccff00"
            roughness={0.2}
            metalness={0.85}
            emissive="#77aa00"
            emissiveIntensity={0.4}
            wireframe={false}
          />
        </mesh>

        {/* Core Pulsing Point Light */}
        <pointLight color="#ccff00" intensity={3.5} distance={8} decay={2} />

        {/* Orbiting Coordinate Particles */}
        <points ref={particlesRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={particleCoords.length / 3}
              array={particleCoords}
              itemSize={3}
            />
          </bufferGeometry>
          <pointsMaterial
            size={0.045}
            color="#ccff00"
            transparent
            opacity={0.8}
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
        camera={{ position: [0, 0, 5.2], fov: 45 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["transparent"]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[10, 10, 5]} intensity={1.8} color="#ffffff" />
        <directionalLight position={[-10, -10, -5]} intensity={1.0} color="#ccff00" />
        <KineticSculpture />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          dampingFactor={0.06}
          rotateSpeed={0.8}
        />
      </Canvas>

      <div className="math-3d-badge">
        <span className="badge-dot" />
        <span>INTERACTIVE MANIFOLD // ROTATE VIA POINTER</span>
      </div>
    </div>
  );
}

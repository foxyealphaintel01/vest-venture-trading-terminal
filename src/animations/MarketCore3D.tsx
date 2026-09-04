import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';

function MarketCoreMesh({ reduceMotion }: { reduceMotion: boolean | null }) {
  const groupRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const linesRef = useRef<THREE.LineSegments>(null);

  const nodeCount = 12;
  const nodes = useMemo(() => {
    const positions: THREE.Vector3[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const phi = Math.acos(-1 + (2 * i) / nodeCount);
      const theta = Math.sqrt(nodeCount * Math.PI) * phi;
      const radius = 1.5;
      positions.push(
        new THREE.Vector3(
          radius * Math.cos(theta) * Math.sin(phi),
          radius * Math.sin(theta) * Math.sin(phi),
          radius * Math.cos(phi)
        )
      );
    }
    return positions;
  }, []);

  const lineGeometry = useMemo(() => {
    const points: number[] = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dist = nodes[i].distanceTo(nodes[j]);
        if (dist < 2.2) {
          points.push(...nodes[i].toArray(), ...nodes[j].toArray());
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geo;
  }, [nodes]);

  const nodeGeometry = useMemo(() => new THREE.SphereGeometry(0.05, 8, 8), []);

  useFrame((_, delta) => {
    if (groupRef.current) {
      const speed = reduceMotion ? 0.05 : 0.15;
      groupRef.current.rotation.y += delta * speed;
      groupRef.current.rotation.x += delta * speed * 0.3;
    }
    if (innerRef.current) {
      const speed = reduceMotion ? 0.1 : 0.3;
      innerRef.current.rotation.y -= delta * speed;
      innerRef.current.rotation.z += delta * speed * 0.5;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Outer wireframe icosahedron */}
      <mesh ref={innerRef}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#3b82f6" wireframe transparent opacity={0.15} />
      </mesh>

      {/* Connecting lines */}
      <lineSegments ref={linesRef} geometry={lineGeometry}>
        <lineBasicMaterial color="#60a5fa" transparent opacity={0.25} />
      </lineSegments>

      {/* Glowing nodes */}
      {nodes.map((pos, i) => (
        <mesh key={i} position={pos} geometry={nodeGeometry}>
          <meshBasicMaterial color="#93c5fd" />
        </mesh>
      ))}

      {/* Inner core */}
      <mesh>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshBasicMaterial color="#1e3a5f" transparent opacity={0.4} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshBasicMaterial color="#60a5fa" transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

interface MarketCore3DProps {
  className?: string;
}

export function MarketCore3D({ className = '' }: MarketCore3DProps) {
  const reduceMotion = useReducedMotion();

  return (
    <div className={className}>
      <Canvas
        camera={{ position: [0, 0, 4], fov: 50 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.5} />
        <MarketCoreMesh reduceMotion={reduceMotion} />
      </Canvas>
    </div>
  );
}

"use client";

import { useRef, useState, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { 
  OrbitControls, 
  Sphere, 
  Text, 
  Environment,
  MeshTransmissionMaterial,
  Float,
  Sparkles
} from '@react-three/drei';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';

// 공 색상 (번호대별)
function getBallColor(num: number): string {
  if (num <= 10) return '#fbbf24'; // yellow
  if (num <= 20) return '#3b82f6'; // blue
  if (num <= 30) return '#ef4444'; // red
  return '#22c55e'; // green
}

// 3D 공 컴포넌트
function Ball3D({ 
  position, 
  number, 
  isDrawn = false,
  velocity = [0, 0, 0],
  onUpdate
}: { 
  position: [number, number, number];
  number: number;
  isDrawn?: boolean;
  velocity?: [number, number, number];
  onUpdate?: (pos: [number, number, number], vel: [number, number, number]) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [pos, setPos] = useState(position);
  const [vel, setVel] = useState(velocity);
  const color = getBallColor(number);
  
  // 물리 시뮬레이션
  useFrame((state, delta) => {
    if (!meshRef.current || isDrawn) return;
    
    let [x, y, z] = pos;
    let [vx, vy, vz] = vel;
    
    // 중력
    vy -= 9.8 * delta;
    
    // 위치 업데이트
    x += vx * delta;
    y += vy * delta;
    z += vz * delta;
    
    // 돔 경계 충돌 (반지름 1.8)
    const radius = 0.15;
    const domeRadius = 1.8;
    const dist = Math.sqrt(x * x + y * y + z * z);
    
    if (dist + radius > domeRadius) {
      // 반사
      const nx = x / dist;
      const ny = y / dist;
      const nz = z / dist;
      const dot = vx * nx + vy * ny + vz * nz;
      vx = (vx - 2 * dot * nx) * 0.8;
      vy = (vy - 2 * dot * ny) * 0.8;
      vz = (vz - 2 * dot * nz) * 0.8;
      
      // 위치 보정
      const scale = (domeRadius - radius) / dist;
      x *= scale;
      y *= scale;
      z *= scale;
    }
    
    // 바닥 충돌
    if (y - radius < -1.5) {
      y = -1.5 + radius;
      vy = Math.abs(vy) * 0.7;
    }
    
    // 랜덤 힘 (공기 흐름 시뮬레이션)
    if (Math.random() < 0.02) {
      vx += (Math.random() - 0.5) * 2;
      vz += (Math.random() - 0.5) * 2;
    }
    
    setPos([x, y, z]);
    setVel([vx, vy, vz]);
    
    meshRef.current.position.set(x, y, z);
    meshRef.current.rotation.x += vx * delta * 2;
    meshRef.current.rotation.z += vz * delta * 2;
  });

  return (
    <group>
      <mesh ref={meshRef} position={pos} castShadow>
        <sphereGeometry args={[0.15, 32, 32]} />
        <meshStandardMaterial 
          color={color}
          metalness={0.3}
          roughness={0.2}
          emissive={color}
          emissiveIntensity={0.1}
        />
      </mesh>
      {/* 번호 텍스트 - 여러 방향에서 보이도록 */}
      <Text
        position={[pos[0], pos[1], pos[2] + 0.16]}
        fontSize={0.1}
        color="white"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.01}
        outlineColor="black"
      >
        {number}
      </Text>
    </group>
  );
}

// 유리 돔
function GlassDome() {
  return (
    <mesh position={[0, 0, 0]}>
      <sphereGeometry args={[2, 64, 64, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
      <MeshTransmissionMaterial
        backside
        samples={16}
        thickness={0.2}
        chromaticAberration={0.02}
        anisotropy={0.1}
        distortion={0.1}
        distortionScale={0.2}
        temporalDistortion={0.1}
        iridescence={1}
        iridescenceIOR={1}
        iridescenceThicknessRange={[0, 1400]}
        transmission={0.95}
        roughness={0.05}
        color="#88ccff"
      />
    </mesh>
  );
}

// 받침대
function Base() {
  return (
    <group position={[0, -2, 0]}>
      {/* 메인 받침대 */}
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.2, 2.5, 0.6, 64]} />
        <meshStandardMaterial color="#1a1a2e" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* 장식 링 */}
      <mesh position={[0, 0.65, 0]}>
        <torusGeometry args={[2.1, 0.05, 16, 64]} />
        <meshStandardMaterial color="#ffd700" metalness={1} roughness={0.1} />
      </mesh>
      {/* 바닥 */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <cylinderGeometry args={[2.5, 2.8, 0.1, 64]} />
        <meshStandardMaterial color="#0f0f1a" metalness={0.9} roughness={0.1} />
      </mesh>
    </group>
  );
}

// 추출 튜브
function ExtractionTube({ drawnBall }: { drawnBall: number | null }) {
  const tubeRef = useRef<THREE.Group>(null);
  
  return (
    <group ref={tubeRef} position={[0, -1.5, 2]}>
      {/* 튜브 */}
      <mesh rotation={[Math.PI * 0.3, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.3, 1.5, 32, 1, true]} />
        <meshStandardMaterial 
          color="#333355"
          metalness={0.8}
          roughness={0.2}
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 추출된 공 */}
      {drawnBall && (
        <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
          <mesh position={[0, 1.2, 0.5]}>
            <sphereGeometry args={[0.2, 32, 32]} />
            <meshStandardMaterial 
              color={getBallColor(drawnBall)}
              metalness={0.3}
              roughness={0.2}
              emissive={getBallColor(drawnBall)}
              emissiveIntensity={0.5}
            />
          </mesh>
          <Text
            position={[0, 1.2, 0.72]}
            fontSize={0.12}
            color="white"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.01}
            outlineColor="black"
          >
            {drawnBall}
          </Text>
        </Float>
      )}
    </group>
  );
}

// 바람 효과 (공을 섞는 장치)
function AirBlower({ isActive }: { isActive: boolean }) {
  const blowerRef = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (blowerRef.current && isActive) {
      blowerRef.current.rotation.y += 0.1;
    }
  });
  
  return (
    <group position={[0, -1.7, 0]}>
      <mesh ref={blowerRef}>
        <coneGeometry args={[0.8, 0.3, 6]} />
        <meshStandardMaterial color="#444466" metalness={0.7} roughness={0.3} />
      </mesh>
      {isActive && (
        <Sparkles
          count={50}
          scale={3}
          size={2}
          speed={3}
          color="#ffffff"
        />
      )}
    </group>
  );
}

// 메인 씬
function LotteryScene({ 
  drawnNumbers, 
  currentNumber, 
  isDrawing,
  totalNumbers = 40 
}: {
  drawnNumbers: number[];
  currentNumber: number | null;
  isDrawing: boolean;
  totalNumbers?: number;
}) {
  // 아직 추첨되지 않은 공들
  const remainingBalls = useMemo(() => {
    return Array.from({ length: totalNumbers }, (_, i) => i + 1)
      .filter(n => !drawnNumbers.includes(n));
  }, [drawnNumbers, totalNumbers]);

  // 초기 공 위치 (랜덤)
  const initialPositions = useMemo(() => {
    return remainingBalls.map(() => [
      (Math.random() - 0.5) * 2,
      Math.random() * 1.5 - 0.5,
      (Math.random() - 0.5) * 2,
    ] as [number, number, number]);
  }, [remainingBalls.length]);

  // 초기 속도 (랜덤)
  const initialVelocities = useMemo(() => {
    return remainingBalls.map(() => [
      (Math.random() - 0.5) * 3,
      Math.random() * 2,
      (Math.random() - 0.5) * 3,
    ] as [number, number, number]);
  }, [remainingBalls.length]);

  return (
    <>
      {/* 환경광 */}
      <ambientLight intensity={0.5} />
      <pointLight position={[5, 5, 5]} intensity={1} castShadow />
      <pointLight position={[-5, 5, -5]} intensity={0.5} />
      <spotLight 
        position={[0, 8, 0]} 
        angle={0.3} 
        penumbra={0.5} 
        intensity={2}
        castShadow
      />
      
      {/* 유리 돔 */}
      <GlassDome />
      
      {/* 받침대 */}
      <Base />
      
      {/* 바람 효과 */}
      <AirBlower isActive={isDrawing} />
      
      {/* 추출 튜브 */}
      <ExtractionTube drawnBall={currentNumber} />
      
      {/* 남은 공들 */}
      {remainingBalls.map((num, idx) => (
        <Ball3D
          key={num}
          number={num}
          position={initialPositions[idx] || [0, 0, 0]}
          velocity={isDrawing ? initialVelocities[idx] : [0, 0, 0]}
          isDrawn={false}
        />
      ))}
      
      {/* 카메라 컨트롤 */}
      <OrbitControls 
        enablePan={false}
        minDistance={4}
        maxDistance={10}
        minPolarAngle={Math.PI * 0.2}
        maxPolarAngle={Math.PI * 0.6}
        autoRotate={!isDrawing}
        autoRotateSpeed={0.5}
      />
      
      {/* 환경맵 */}
      <Environment preset="city" />
    </>
  );
}

// 추첨된 번호 표시 UI
function DrawnNumbersDisplay({ numbers, currentNumber }: { numbers: number[]; currentNumber: number | null }) {
  return (
    <div className="absolute bottom-4 left-4 right-4">
      <div className="bg-black/60 backdrop-blur-md rounded-2xl p-4 border border-white/10">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
          <span className="text-white/80 text-sm">추첨된 번호 ({numbers.length}/40)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <AnimatePresence mode="popLayout">
            {numbers.map((num, idx) => {
              const isNew = num === currentNumber;
              return (
                <motion.div
                  key={num}
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  exit={{ scale: 0 }}
                  transition={{ type: "spring", stiffness: 200, damping: 15 }}
                  className={`
                    w-10 h-10 rounded-full flex items-center justify-center
                    text-white font-bold text-sm shadow-lg
                    ${isNew ? 'ring-2 ring-white ring-offset-2 ring-offset-black/50' : ''}
                  `}
                  style={{ 
                    background: `linear-gradient(135deg, ${getBallColor(num)}, ${getBallColor(num)}dd)`,
                    boxShadow: isNew ? `0 0 20px ${getBallColor(num)}` : `0 4px 8px rgba(0,0,0,0.3)`,
                  }}
                >
                  {num}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// 현재 번호 큰 표시
function CurrentNumberDisplay({ number }: { number: number | null }) {
  if (!number) return null;
  
  return (
    <motion.div
      initial={{ scale: 0, y: -50 }}
      animate={{ scale: 1, y: 0 }}
      className="absolute top-4 left-1/2 -translate-x-1/2"
    >
      <div 
        className="w-24 h-24 rounded-full flex items-center justify-center text-white font-bold text-4xl shadow-2xl"
        style={{ 
          background: `radial-gradient(circle at 30% 30%, ${getBallColor(number)}, ${getBallColor(number)}aa)`,
          boxShadow: `0 0 40px ${getBallColor(number)}, 0 0 80px ${getBallColor(number)}55`,
        }}
      >
        {number}
      </div>
    </motion.div>
  );
}

// 메인 컴포넌트
export default function LottoMachine3DReal({
  drawnNumbers = [],
  currentNumber = null,
  isDrawing = false,
  totalNumbers = 40,
}: {
  drawnNumbers?: number[];
  currentNumber?: number | null;
  isDrawing?: boolean;
  totalNumbers?: number;
}) {
  return (
    <div className="relative w-full h-[500px] rounded-2xl overflow-hidden bg-gradient-to-b from-slate-900 via-purple-900/50 to-slate-900">
      <Canvas
        shadows
        camera={{ position: [0, 2, 6], fov: 50 }}
        gl={{ antialias: true, alpha: true }}
      >
        <LotteryScene
          drawnNumbers={drawnNumbers}
          currentNumber={currentNumber}
          isDrawing={isDrawing}
          totalNumbers={totalNumbers}
        />
      </Canvas>
      
      {/* 현재 번호 */}
      <CurrentNumberDisplay number={currentNumber} />
      
      {/* 추첨된 번호들 */}
      <DrawnNumbersDisplay numbers={drawnNumbers} currentNumber={currentNumber} />
      
      {/* 진행 바 */}
      <div className="absolute top-4 left-4 right-4">
        <div className="bg-black/40 backdrop-blur-sm rounded-full h-2 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500"
            initial={{ width: 0 }}
            animate={{ width: `${(drawnNumbers.length / totalNumbers) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>
    </div>
  );
}

// 빙고판용 미니 3D 볼
export function MiniBall3DReal({ 
  number, 
  isMarked = false, 
  isNew = false,
  size = 'md'
}: { 
  number: number;
  isMarked?: boolean;
  isNew?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const color = getBallColor(number);
  const sizeMap = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-base',
  };
  
  return (
    <motion.div
      initial={isNew ? { scale: 0, rotateY: 180 } : false}
      animate={{ scale: 1, rotateY: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 15 }}
      className={`
        ${sizeMap[size]} rounded-full flex items-center justify-center font-bold
        transition-all duration-300 relative
        ${isMarked ? 'text-white shadow-lg' : 'text-white/60 bg-white/10'}
      `}
      style={isMarked ? {
        background: `radial-gradient(circle at 30% 30%, ${color}ff, ${color}aa)`,
        boxShadow: isNew 
          ? `0 0 20px ${color}, 0 0 40px ${color}55, inset 0 -5px 10px rgba(0,0,0,0.3)` 
          : `0 4px 12px rgba(0,0,0,0.4), inset 0 -5px 10px rgba(0,0,0,0.3)`,
      } : undefined}
    >
      {/* 하이라이트 */}
      {isMarked && (
        <div 
          className="absolute top-1 left-1 w-2 h-2 rounded-full bg-white/60"
          style={{ filter: 'blur(1px)' }}
        />
      )}
      {number}
    </motion.div>
  );
}

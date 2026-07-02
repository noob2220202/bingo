"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

// 숫자 범위별 색상
const getBallColors = (num: number) => {
  if (num <= 10) return { bg: 'from-yellow-400 to-yellow-600', glow: 'shadow-yellow-500/50', text: 'text-yellow-900' };
  if (num <= 20) return { bg: 'from-blue-400 to-blue-600', glow: 'shadow-blue-500/50', text: 'text-white' };
  if (num <= 30) return { bg: 'from-red-400 to-red-600', glow: 'shadow-red-500/50', text: 'text-white' };
  return { bg: 'from-green-400 to-green-600', glow: 'shadow-green-500/50', text: 'text-white' };
};

// 3D 공 컴포넌트
const Ball3D = ({ 
  number, 
  size = 'md',
  isNew = false,
  className = ''
}: { 
  number: number; 
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isNew?: boolean;
  className?: string;
}) => {
  const colors = getBallColors(number);
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-xl',
    xl: 'w-24 h-24 text-3xl',
  };

  return (
    <motion.div
      className={`relative ${sizeClasses[size]} ${className}`}
      initial={isNew ? { scale: 0, rotateY: 180 } : {}}
      animate={{ scale: 1, rotateY: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 15 }}
    >
      {/* 공 본체 */}
      <div 
        className={`
          w-full h-full rounded-full 
          bg-gradient-to-br ${colors.bg}
          shadow-lg ${colors.glow}
          flex items-center justify-center
          font-bold ${colors.text}
          relative overflow-hidden
        `}
        style={{
          boxShadow: `
            inset -4px -4px 8px rgba(0,0,0,0.3),
            inset 4px 4px 8px rgba(255,255,255,0.3),
            0 4px 15px rgba(0,0,0,0.3)
          `,
        }}
      >
        {/* 하이라이트 */}
        <div 
          className="absolute top-1 left-1 w-1/3 h-1/3 rounded-full bg-white/40 blur-[2px]"
        />
        {/* 숫자 */}
        <span 
          className="relative z-10 font-black"
          style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.3)' }}
        >
          {number}
        </span>
      </div>
    </motion.div>
  );
};

// 튜브 안의 떨어지는 공
const FallingBall = ({ 
  number, 
  onComplete 
}: { 
  number: number; 
  onComplete: () => void;
}) => {
  const colors = getBallColors(number);

  return (
    <motion.div
      className="absolute left-1/2 -translate-x-1/2 w-16 h-16"
      initial={{ y: -100, opacity: 0 }}
      animate={{ 
        y: [null, 20, 60, 80],
        opacity: 1,
      }}
      transition={{ 
        duration: 1.5,
        times: [0, 0.3, 0.7, 1],
        ease: [0.33, 1, 0.68, 1]
      }}
      onAnimationComplete={onComplete}
    >
      <div 
        className={`
          w-full h-full rounded-full 
          bg-gradient-to-br ${colors.bg}
          shadow-2xl
          flex items-center justify-center
          font-bold text-2xl ${colors.text}
        `}
        style={{
          boxShadow: `
            inset -4px -4px 8px rgba(0,0,0,0.3),
            inset 4px 4px 8px rgba(255,255,255,0.3),
            0 8px 30px rgba(0,0,0,0.4)
          `,
        }}
      >
        <div className="absolute top-2 left-2 w-4 h-4 rounded-full bg-white/50 blur-[1px]" />
        <span style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.4)' }}>{number}</span>
      </div>
    </motion.div>
  );
};

// 돔 안의 회전하는 공들
const SpinningBalls = ({ 
  remainingNumbers,
  isSpinning 
}: { 
  remainingNumbers: number[];
  isSpinning: boolean;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full"
      style={{ perspective: '800px' }}
    >
      <motion.div
        className="absolute inset-0"
        animate={isSpinning ? { 
          rotateY: [0, 360],
          rotateX: [0, 15, 0, -15, 0],
        } : {}}
        transition={{
          rotateY: { duration: 3, repeat: Infinity, ease: 'linear' },
          rotateX: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
        }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {remainingNumbers.slice(0, 20).map((num, i) => {
          const angle = (i / 20) * Math.PI * 2;
          const radius = 60;
          const x = Math.cos(angle) * radius;
          const z = Math.sin(angle) * radius;
          const y = (Math.random() - 0.5) * 40;
          
          return (
            <motion.div
              key={num}
              className="absolute left-1/2 top-1/2"
              style={{
                transform: `translate(-50%, -50%) translate3d(${x}px, ${y}px, ${z}px)`,
              }}
              animate={isSpinning ? {
                y: [y, y + 10, y - 10, y],
              } : {}}
              transition={{
                duration: 0.5 + Math.random() * 0.5,
                repeat: Infinity,
                delay: Math.random() * 0.5,
              }}
            >
              <Ball3D number={num} size="sm" />
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
};

// 메인 로또 머신 컴포넌트
export function LottoMachine3D({
  drawnNumbers,
  currentNumber,
  isDrawing,
  totalNumbers = 40,
}: {
  drawnNumbers: number[];
  currentNumber: number | null;
  isDrawing: boolean;
  totalNumbers?: number;
}) {
  const [showFalling, setShowFalling] = useState(false);
  const [fallingNumber, setFallingNumber] = useState<number | null>(null);
  const [displayedNumbers, setDisplayedNumbers] = useState<number[]>([]);
  const prevCurrentNumber = useRef<number | null>(null);

  // 남은 숫자들
  const remainingNumbers = Array.from({ length: totalNumbers }, (_, i) => i + 1)
    .filter(n => !drawnNumbers.includes(n));

  // 새 숫자 추첨 시 애니메이션
  useEffect(() => {
    if (currentNumber && currentNumber !== prevCurrentNumber.current) {
      setFallingNumber(currentNumber);
      setShowFalling(true);
      prevCurrentNumber.current = currentNumber;
    }
  }, [currentNumber]);

  const handleFallComplete = () => {
    setShowFalling(false);
    if (fallingNumber && !displayedNumbers.includes(fallingNumber)) {
      setDisplayedNumbers(prev => [...prev, fallingNumber]);
    }
  };

  // drawnNumbers와 동기화
  useEffect(() => {
    setDisplayedNumbers(drawnNumbers);
  }, [drawnNumbers]);

  return (
    <div className="flex flex-col items-center gap-6">
      {/* 추첨 머신 */}
      <div className="relative">
        {/* 머신 프레임 */}
        <div className="relative w-72 h-80">
          {/* 상단 지지대 */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-4 h-8 bg-gradient-to-b from-gray-400 to-gray-600 rounded-t-lg" />
          
          {/* 투명 돔 */}
          <div 
            className="absolute top-8 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full"
            style={{
              background: 'radial-gradient(ellipse at 30% 30%, rgba(255,255,255,0.4) 0%, rgba(200,220,255,0.1) 50%, rgba(100,150,200,0.2) 100%)',
              boxShadow: `
                inset 0 0 60px rgba(255,255,255,0.2),
                inset 0 0 20px rgba(100,150,200,0.3),
                0 10px 40px rgba(0,0,0,0.3)
              `,
              border: '3px solid rgba(255,255,255,0.3)',
            }}
          >
            {/* 돔 반사광 */}
            <div 
              className="absolute top-4 left-4 w-20 h-12 rounded-full bg-white/30 blur-md"
              style={{ transform: 'rotate(-30deg)' }}
            />
            
            {/* 회전하는 공들 */}
            <div className="absolute inset-8">
              <SpinningBalls 
                remainingNumbers={remainingNumbers} 
                isSpinning={isDrawing}
              />
            </div>
          </div>

          {/* 추출 튜브 */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
            {/* 튜브 배경 */}
            <div 
              className="relative w-20 h-28 rounded-b-2xl overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, rgba(200,220,255,0.2) 0%, rgba(150,180,220,0.3) 100%)',
                boxShadow: 'inset 0 0 20px rgba(0,0,0,0.2)',
                border: '2px solid rgba(255,255,255,0.3)',
                borderTop: 'none',
              }}
            >
              {/* 튜브 내부 반사 */}
              <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-transparent to-white/5" />
              
              {/* 떨어지는 공 */}
              <AnimatePresence>
                {showFalling && fallingNumber && (
                  <FallingBall 
                    number={fallingNumber} 
                    onComplete={handleFallComplete}
                  />
                )}
              </AnimatePresence>
            </div>

            {/* 받침대 */}
            <div 
              className="w-24 h-6 -mt-1 mx-auto rounded-b-lg"
              style={{
                background: 'linear-gradient(180deg, #4a5568 0%, #2d3748 100%)',
                boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
              }}
            />
          </div>

          {/* 머신 베이스 */}
          <div 
            className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-64 h-8 rounded-lg"
            style={{
              background: 'linear-gradient(180deg, #1a202c 0%, #0d1117 100%)',
              boxShadow: '0 6px 20px rgba(0,0,0,0.5)',
            }}
          />
        </div>

        {/* 현재 추첨 번호 표시 */}
        {currentNumber && !showFalling && (
          <motion.div
            className="absolute -bottom-2 left-1/2 -translate-x-1/2"
            initial={{ scale: 0, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <Ball3D number={currentNumber} size="xl" isNew />
          </motion.div>
        )}
      </div>

      {/* 추첨 진행률 */}
      <div className="w-full max-w-md">
        <div className="flex justify-between text-sm text-white/60 mb-2">
          <span>추첨 진행</span>
          <span>{displayedNumbers.length} / {totalNumbers}</span>
        </div>
        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500"
            initial={{ width: 0 }}
            animate={{ width: `${(displayedNumbers.length / totalNumbers) * 100}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      {/* 추첨된 번호들 */}
      <div className="w-full max-w-lg">
        <div className="text-sm text-white/60 mb-3">추첨된 번호</div>
        <div className="flex flex-wrap gap-2 justify-center min-h-[60px] p-4 bg-black/30 rounded-xl border border-white/10">
          <AnimatePresence>
            {displayedNumbers.length === 0 ? (
              <motion.div 
                className="text-white/30 text-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                추첨 대기 중...
              </motion.div>
            ) : (
              displayedNumbers.map((num, i) => (
                <motion.div
                  key={num}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ delay: i * 0.05, type: 'spring' }}
                >
                  <Ball3D number={num} size="sm" />
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// 빙고판용 미니 볼
export function MiniBall3D({
  number,
  isMarked,
  isNew,
  onClick,
}: {
  number: number;
  isMarked: boolean;
  isNew?: boolean;
  onClick?: () => void;
}) {
  const colors = getBallColors(number);

  return (
    <motion.button
      onClick={onClick}
      className={`
        relative w-12 h-12 rounded-full
        flex items-center justify-center
        font-bold text-sm
        transition-all duration-300
        ${isMarked 
          ? `bg-gradient-to-br ${colors.bg} ${colors.text} shadow-lg ${colors.glow}` 
          : 'bg-white/10 text-white/60 hover:bg-white/20'
        }
      `}
      style={isMarked ? {
        boxShadow: `
          inset -2px -2px 4px rgba(0,0,0,0.3),
          inset 2px 2px 4px rgba(255,255,255,0.3),
          0 2px 10px rgba(0,0,0,0.3)
        `,
      } : {}}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      animate={isNew ? { scale: [1, 1.3, 1] } : {}}
      transition={{ duration: 0.3 }}
    >
      {isMarked && (
        <div className="absolute top-1 left-1 w-2 h-2 rounded-full bg-white/40 blur-[1px]" />
      )}
      <span style={isMarked ? { textShadow: '1px 1px 2px rgba(0,0,0,0.3)' } : {}}>
        {number}
      </span>
    </motion.button>
  );
}

export default LottoMachine3D;

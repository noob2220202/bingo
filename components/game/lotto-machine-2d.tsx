"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

// 숫자 범위별 색상
const getBallColor = (num: number) => {
  if (num <= 10) return { bg: '#FFD700', text: '#1a1a1a', glow: '#FFD700' };
  if (num <= 20) return { bg: '#1E90FF', text: '#FFFFFF', glow: '#1E90FF' };
  if (num <= 30) return { bg: '#FF4444', text: '#FFFFFF', glow: '#FF4444' };
  return { bg: '#32CD32', text: '#FFFFFF', glow: '#32CD32' };
};

// 물리 시뮬레이션 공
interface PhysicsBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  number: number;
}

// 돔 안에서 튕기는 공들
const BouncingBalls = ({ 
  remainingNumbers,
  domSize = 200,
}: { 
  remainingNumbers: number[];
  domSize?: number;
}) => {
  const [balls, setBalls] = useState<PhysicsBall[]>([]);
  const animationRef = useRef<number>();
  const ballRadius = 14;
  const centerX = domSize / 2;
  const centerY = domSize / 2;
  const boundaryRadius = domSize / 2 - ballRadius - 8;

  const displayNumbers = useMemo(() => {
    const yellows = remainingNumbers.filter(n => n <= 10);
    const blues = remainingNumbers.filter(n => n > 10 && n <= 20);
    const reds = remainingNumbers.filter(n => n > 20 && n <= 30);
    const greens = remainingNumbers.filter(n => n > 30);
    
    const selected: number[] = [];
    const maxPerColor = 6; // 색상당 더 많은 공
    
    [yellows, blues, reds, greens].forEach(colorGroup => {
      const shuffled = [...colorGroup].sort(() => Math.random() - 0.5);
      selected.push(...shuffled.slice(0, maxPerColor));
    });
    
    return selected.slice(0, 24); // 더 많은 공 표시
  }, [remainingNumbers]);

  useEffect(() => {
    const initialBalls: PhysicsBall[] = displayNumbers.map((num, i) => {
      const angle = (i / displayNumbers.length) * Math.PI * 2 + Math.random() * 0.5;
      const r = boundaryRadius * (0.2 + Math.random() * 0.6); // 더 넓은 범위에 분포
      return {
        id: num,
        x: centerX + Math.cos(angle) * r,
        y: centerY + Math.sin(angle) * r - 20, // 초기 위치를 위쪽으로
        vx: (Math.random() - 0.5) * 8, // 더 빠른 초기 속도
        vy: (Math.random() - 0.5) * 8 - 3, // 위쪽으로 튀는 초기 속도
        number: num,
      };
    });
    setBalls(initialBalls);
  }, [displayNumbers, centerX, centerY, boundaryRadius]);

  useEffect(() => {
    const gravity = 0.12; // 중력 대폭 감소 (기존 0.25)
    const friction = 0.995; // 마찰 감소 (더 오래 움직임)
    const bounceFactor = 0.95; // 반발력 증가 (기존 0.92)
    const minSpeed = 2.5; // 최소 속도 증가 (기존 1.5)
    const maxSpeed = 12; // 최대 속도 증가 (기존 8)
    const turbulence = 0.8; // 난류 효과 증가

    const animate = () => {
      setBalls(prevBalls => {
        return prevBalls.map(ball => {
          let { x, y, vx, vy } = ball;
          
          // 중력 적용 (약하게)
          vy += gravity;
          
          // 랜덤 난류 (더 활발하게)
          vx += (Math.random() - 0.5) * turbulence;
          vy += (Math.random() - 0.5) * turbulence;
          
          // 간헐적 위로 튀는 힘 (생동감 추가)
          if (Math.random() < 0.02) {
            vy -= 4 + Math.random() * 4;
            vx += (Math.random() - 0.5) * 6;
          }
          
          vx *= friction;
          vy *= friction;

          const speed = Math.sqrt(vx * vx + vy * vy);
          if (speed < minSpeed) {
            const angle = Math.random() * Math.PI * 2;
            vx += Math.cos(angle) * 3;
            vy += Math.sin(angle) * 3 - 2; // 위쪽으로 튀는 경향
          }
          if (speed > maxSpeed) {
            const scale = maxSpeed / speed;
            vx *= scale;
            vy *= scale;
          }

          x += vx;
          y += vy;

          const dx = x - centerX;
          const dy = y - centerY;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist > boundaryRadius) {
            const nx = dx / dist;
            const ny = dy / dist;
            x = centerX + nx * boundaryRadius * 0.97;
            y = centerY + ny * boundaryRadius * 0.97;
            const dot = vx * nx + vy * ny;
            vx = (vx - 2 * dot * nx) * bounceFactor;
            vy = (vy - 2 * dot * ny) * bounceFactor;
            // 튕길 때 추가 난류
            vx += (Math.random() - 0.5) * 4;
            vy += (Math.random() - 0.5) * 4 - 2;
          }

          return { ...ball, x, y, vx, vy };
        });
      });
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [centerX, centerY, boundaryRadius]);

  return (
    <div className="absolute inset-0">
      {balls.map(ball => {
        const color = getBallColor(ball.number);
        return (
          <div
            key={ball.id}
            className="absolute rounded-full flex items-center justify-center font-bold"
            style={{
              width: ballRadius * 2,
              height: ballRadius * 2,
              background: `radial-gradient(circle at 35% 35%, ${color.bg}, ${color.bg}dd, ${color.bg}99)`,
              color: color.text,
              fontSize: 11,
              fontWeight: 700,
              boxShadow: `inset 0 -3px 6px rgba(0,0,0,0.3), inset 0 3px 6px rgba(255,255,255,0.4), 0 2px 4px rgba(0,0,0,0.3)`,
              left: ball.x - ballRadius,
              top: ball.y - ballRadius,
            }}
          >
            {ball.number}
          </div>
        );
      })}
    </div>
  );
};

// 튜브를 통해 굴러나오는 공
const RollingBall = ({ 
  number, 
  onComplete,
}: { 
  number: number; 
  onComplete: (num: number) => void;  // 숫자를 인자로 전달
}) => {
  const color = getBallColor(number);
  
  return (
    <motion.div
      className="absolute rounded-full"
      style={{
        width: 40,
        height: 40,
        background: `radial-gradient(circle at 35% 35%, ${color.bg}, ${color.bg}dd)`,
        boxShadow: `inset 0 -3px 6px rgba(0,0,0,0.3), inset 0 3px 6px rgba(255,255,255,0.4), 0 4px 8px rgba(0,0,0,0.4)`,
        left: '50%',
        marginLeft: -20,
      }}
      initial={{ top: -45, rotate: 0, opacity: 0 }}
      animate={{ 
        top: [null, 20, 55, 85, 110],
        rotate: [0, 200, 400, 600, 800],
        opacity: 1,
        x: [0, -6, 6, -4, 2, 0],
      }}
      transition={{ 
        duration: 1.5,
        times: [0, 0.25, 0.5, 0.75, 1],
        ease: "easeOut",
      }}
      onAnimationComplete={() => onComplete(number)}  // 자신의 숫자를 전달
    />
  );
};

// 최종 뽑힌 공
const FinalBall = ({ 
  number,
  onDisplayComplete,
}: { 
  number: number;
  onDisplayComplete: (num: number) => void;  // 숫자를 인자로 전달
}) => {
  const color = getBallColor(number);
  const [showNumber, setShowNumber] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowNumber(true);
      setTimeout(() => onDisplayComplete(number), 300);  // 자신의 숫자를 전달
    }, 600);
    return () => clearTimeout(timer);
  }, [number, onDisplayComplete]);

  return (
    <motion.div
      className="rounded-full flex items-center justify-center font-bold overflow-hidden"
      style={{
        width: 70,
        height: 70,
        background: `radial-gradient(circle at 30% 30%, white 0%, ${color.bg} 30%, ${color.bg}cc 100%)`,
        color: color.text,
        fontSize: 30,
        fontWeight: 800,
        boxShadow: `inset 0 -4px 10px rgba(0,0,0,0.3), inset 0 4px 10px rgba(255,255,255,0.5), 0 6px 20px rgba(0,0,0,0.4), 0 0 30px ${color.glow}66`,
      }}
      initial={{ x: -100, rotate: -600, scale: 0.6 }}
      animate={{ x: 0, rotate: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 60, damping: 12 }}
    >
      <motion.span
        initial={{ opacity: 0, scale: 0.3 }}
        animate={{ opacity: showNumber ? 1 : 0, scale: showNumber ? 1 : 0.3 }}
        transition={{ duration: 0.3 }}
        style={{ textShadow: '0 2px 4px rgba(0,0,0,0.3)' }}
      >
        {number}
      </motion.span>
    </motion.div>
  );
};

// 뽑힌 공 리스트
const DrawnBallsList = ({ 
  numbers,
  maxDisplay = 10,
}: { 
  numbers: number[];
  maxDisplay?: number;
}) => {
  const displayNumbers = numbers.slice(-maxDisplay);
  
  return (
    <div className="flex gap-2 flex-wrap justify-center">
      <AnimatePresence mode="popLayout">
        {displayNumbers.map((num, index) => {
          const color = getBallColor(num);
          const isRecent = index === displayNumbers.length - 1;
          
          return (
            <motion.div
              key={`drawn-${num}-${numbers.indexOf(num)}`}
              className="rounded-full flex items-center justify-center font-bold"
              style={{
                width: 38,
                height: 38,
                background: `radial-gradient(circle at 35% 35%, ${color.bg}, ${color.bg}dd)`,
                color: color.text,
                fontSize: 15,
                fontWeight: 700,
                boxShadow: isRecent 
                  ? `0 0 20px ${color.glow}, 0 3px 6px rgba(0,0,0,0.3)` 
                  : `0 2px 4px rgba(0,0,0,0.3)`,
              }}
              initial={{ scale: 0, x: 50, opacity: 0 }}
              animate={{ scale: isRecent ? 1.1 : 1, x: 0, opacity: 1 }}
              exit={{ scale: 0, x: -50, opacity: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
            >
              {num}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

// 메인 로또 머신 컴포넌트
export function LottoMachine2D({
  drawnNumbers,
  currentNumber,
  isDrawing,
  totalNumbers = 40,
  displayedNumbers,
  onNumberDisplayed,
}: {
  drawnNumbers: number[];
  currentNumber: number | null;
  isDrawing: boolean;
  totalNumbers?: number;
  displayedNumbers: number[];
  onNumberDisplayed: (num: number) => void;
}) {
  const [showRolling, setShowRolling] = useState(false);
  const [rollingNumber, setRollingNumber] = useState<number | null>(null);
  const [showFinal, setShowFinal] = useState(false);
  const [finalNumber, setFinalNumber] = useState<number | null>(null);
  const prevNumberRef = useRef<number | null>(null);

  // 남은 숫자들
  const remainingNumbers = useMemo(() => {
    return Array.from({ length: totalNumbers }, (_, i) => i + 1)
      .filter(n => !drawnNumbers.includes(n));
  }, [drawnNumbers, totalNumbers]);

  // 새 숫자 추첨 시 애니메이션 시작
  useEffect(() => {
    if (currentNumber && currentNumber !== prevNumberRef.current) {
      prevNumberRef.current = currentNumber;
      setRollingNumber(currentNumber);
      setShowRolling(true);
      setShowFinal(false);
    }
  }, [currentNumber]);

  // 라운드 리셋
  useEffect(() => {
    if (drawnNumbers.length === 0) {
      setShowRolling(false);
      setShowFinal(false);
      setFinalNumber(null);
      prevNumberRef.current = null;
    }
  }, [drawnNumbers]);

  // 튜브 애니메이션 완료 - 숫자를 인자로 받음
  const handleRollingComplete = useCallback((num: number) => {
    setShowRolling(false);
    setFinalNumber(num);
    setShowFinal(true);
  }, []);

  // 최종 공 표시 완료 - 숫자를 인자로 받음
  const handleDisplayComplete = useCallback((num: number) => {
    onNumberDisplayed(num);
  }, [onNumberDisplayed]);

  return (
    <div className="flex flex-col items-center gap-5">
      {/* 로또 추첨기 */}
      <div className="relative">
        <div className="relative w-80 h-[340px]">
          
          {/* 상단 장식 */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-12 z-10"
            style={{
              background: 'linear-gradient(180deg, #888 0%, #555 100%)',
              borderRadius: '4px 4px 0 0',
              boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
            }}
          />
          
          {/* 투명 돔 */}
          <div 
            className="absolute top-10 left-1/2 -translate-x-1/2 w-[200px] h-[200px] rounded-full overflow-hidden"
            style={{
              background: `
                radial-gradient(ellipse at 25% 25%, rgba(255,255,255,0.5) 0%, transparent 50%),
                radial-gradient(ellipse at 50% 50%, rgba(200,220,255,0.2) 0%, rgba(150,180,220,0.15) 100%)
              `,
              boxShadow: `inset 0 0 60px rgba(255,255,255,0.15), inset 0 0 100px rgba(100,150,200,0.1), 0 10px 40px rgba(0,0,0,0.3)`,
              border: '4px solid rgba(255,255,255,0.2)',
            }}
          >
            <div className="absolute top-4 left-4 w-20 h-12 rounded-full bg-white/30 blur-lg" style={{ transform: 'rotate(-25deg)' }} />
            <BouncingBalls remainingNumbers={remainingNumbers} domSize={200} />
          </div>

          {/* 추출 튜브 */}
          <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-10">
            <div 
              className="relative w-12 h-[120px] rounded-b-xl overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, rgba(200,220,255,0.2) 0%, rgba(180,200,230,0.3) 100%)',
                boxShadow: 'inset 0 0 20px rgba(0,0,0,0.15), 0 4px 12px rgba(0,0,0,0.2)',
                border: '2px solid rgba(255,255,255,0.15)',
                borderTop: 'none',
              }}
            >
              <div className="absolute left-1 top-0 bottom-0 w-2 bg-gradient-to-r from-white/15 to-transparent" />
              <AnimatePresence>
                {showRolling && rollingNumber && (
                  <RollingBall number={rollingNumber} onComplete={handleRollingComplete} />
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* 베이스 */}
          <div 
            className="absolute bottom-0 left-1/2 -translate-x-1/2 w-72 h-16 rounded-xl"
            style={{
              background: 'linear-gradient(180deg, #4a4a4a 0%, #2a2a2a 50%, #1a1a1a 100%)',
              boxShadow: '0 8px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
            }}
          >
            <div className="absolute top-3 left-6 right-6 h-0.5 bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent rounded" />
          </div>
          
          {/* 최종 공 */}
          <div className="absolute bottom-3 left-[calc(50%+55px)] h-[70px] flex items-center">
            <AnimatePresence mode="wait">
              {showFinal && finalNumber && (
                <FinalBall key={finalNumber} number={finalNumber} onDisplayComplete={handleDisplayComplete} />
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* 진행률 */}
      <div className="w-full max-w-md">
        <div className="flex justify-between text-sm text-white/60 mb-2">
          <span>추첨 진행</span>
          <span>{displayedNumbers.length} / {totalNumbers}</span>
        </div>
        <div className="h-3 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: 'linear-gradient(90deg, #06B6D4, #8B5CF6, #EC4899)' }}
            initial={{ width: 0 }}
            animate={{ width: `${(displayedNumbers.length / totalNumbers) * 100}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      {/* 뽑힌 번호 */}
      <div className="w-full max-w-lg">
        <div className="text-sm text-white/60 mb-3 text-center">뽑힌 번호</div>
        <div className="min-h-[52px] p-4 bg-black/30 rounded-xl border border-white/10">
          {displayedNumbers.length === 0 ? (
            <div className="text-center text-white/30 text-sm">추첨 대기 중...</div>
          ) : (
            <DrawnBallsList numbers={displayedNumbers} maxDisplay={10} />
          )}
        </div>
      </div>
    </div>
  );
}

// 빙고판용 미니 공
export function MiniBall2D({
  number,
  isMarked,
  isNew,
  onClick,
  isInCompletedLine,
}: {
  number: number;
  isMarked: boolean;
  isNew?: boolean;
  onClick?: () => void;
  isInCompletedLine?: boolean;
}) {
  const color = getBallColor(number);

  return (
    <motion.button
      onClick={onClick}
      disabled={!onClick}
      className="relative w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-200"
      style={{
        background: isMarked 
          ? `radial-gradient(circle at 35% 35%, ${color.bg}, ${color.bg}dd)` 
          : 'rgba(255,255,255,0.1)',
        color: isMarked ? color.text : 'rgba(255,255,255,0.6)',
        boxShadow: isMarked 
          ? `inset 0 -2px 4px rgba(0,0,0,0.2), inset 0 2px 4px rgba(255,255,255,0.3), 0 0 ${isInCompletedLine ? '15px' : '0px'} ${color.glow}`
          : '0 1px 3px rgba(0,0,0,0.2)',
        border: isInCompletedLine ? `2px solid ${color.glow}` : 'none',
      }}
      animate={isNew ? { scale: [1, 1.3, 1] } : {}}
      transition={{ duration: 0.3 }}
    >
      {number}
    </motion.button>
  );
}

export default LottoMachine2D;

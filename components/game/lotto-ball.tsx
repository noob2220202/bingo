"use client";

import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface LottoBallProps {
  number: number | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isDrawing?: boolean;
  isNew?: boolean;
  showShadow?: boolean;
}

// 숫자 범위에 따른 색상
function getBallColor(num: number): {
  bg: string;
  gradient: string;
  shadow: string;
  text: string;
} {
  if (num >= 1 && num <= 10) {
    return {
      bg: 'bg-yellow-500',
      gradient: 'from-yellow-300 via-yellow-500 to-yellow-700',
      shadow: 'shadow-yellow-500/50',
      text: 'text-yellow-900',
    };
  } else if (num >= 11 && num <= 20) {
    return {
      bg: 'bg-blue-500',
      gradient: 'from-blue-300 via-blue-500 to-blue-700',
      shadow: 'shadow-blue-500/50',
      text: 'text-white',
    };
  } else if (num >= 21 && num <= 30) {
    return {
      bg: 'bg-red-500',
      gradient: 'from-red-300 via-red-500 to-red-700',
      shadow: 'shadow-red-500/50',
      text: 'text-white',
    };
  } else {
    return {
      bg: 'bg-green-500',
      gradient: 'from-green-300 via-green-500 to-green-700',
      shadow: 'shadow-green-500/50',
      text: 'text-white',
    };
  }
}

const sizeClasses = {
  sm: 'w-8 h-8 text-sm',
  md: 'w-12 h-12 text-lg',
  lg: 'w-16 h-16 text-2xl',
  xl: 'w-24 h-24 text-4xl',
};

export function LottoBall({ 
  number, 
  size = 'md', 
  isDrawing = false,
  isNew = false,
  showShadow = true,
}: LottoBallProps) {
  if (number === null) {
    return (
      <div className={cn(
        "rounded-full bg-gray-700/50 flex items-center justify-center",
        sizeClasses[size],
        "border-2 border-gray-600"
      )}>
        <span className="text-gray-500">?</span>
      </div>
    );
  }

  const colors = getBallColor(number);

  return (
    <motion.div
      initial={isNew ? { scale: 0, rotate: -180, y: -100 } : { scale: 1 }}
      animate={{ 
        scale: 1, 
        rotate: 0, 
        y: 0,
      }}
      transition={{ 
        type: "spring", 
        stiffness: 200, 
        damping: 15,
        duration: 0.6,
      }}
      className={cn(
        "relative rounded-full flex items-center justify-center font-bold",
        sizeClasses[size],
        showShadow && `shadow-lg ${colors.shadow}`,
        isDrawing && "animate-bounce"
      )}
      style={{
        background: `radial-gradient(circle at 30% 30%, 
          rgba(255,255,255,0.8) 0%, 
          rgba(255,255,255,0.2) 20%, 
          transparent 50%),
          linear-gradient(135deg, 
            var(--ball-light) 0%, 
            var(--ball-main) 50%, 
            var(--ball-dark) 100%)`,
        ['--ball-light' as any]: `var(--tw-gradient-from)`,
        ['--ball-main' as any]: `var(--tw-gradient-via)`,
        ['--ball-dark' as any]: `var(--tw-gradient-to)`,
      }}
    >
      {/* 3D 효과를 위한 그라데이션 오버레이 */}
      <div 
        className={cn(
          "absolute inset-0 rounded-full bg-gradient-to-br",
          colors.gradient
        )}
        style={{
          background: `
            radial-gradient(circle at 30% 30%, rgba(255,255,255,0.6) 0%, transparent 40%),
            radial-gradient(circle at 70% 70%, rgba(0,0,0,0.3) 0%, transparent 40%),
            linear-gradient(135deg, 
              ${number <= 10 ? '#fde047' : number <= 20 ? '#3b82f6' : number <= 30 ? '#ef4444' : '#22c55e'} 0%,
              ${number <= 10 ? '#eab308' : number <= 20 ? '#1d4ed8' : number <= 30 ? '#dc2626' : '#16a34a'} 50%,
              ${number <= 10 ? '#a16207' : number <= 20 ? '#1e3a8a' : number <= 30 ? '#991b1b' : '#15803d'} 100%
            )
          `,
        }}
      />
      
      {/* 하이라이트 (반사광) */}
      <div 
        className="absolute rounded-full opacity-80"
        style={{
          width: '40%',
          height: '25%',
          top: '15%',
          left: '20%',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.1) 100%)',
          borderRadius: '50%',
          transform: 'rotate(-20deg)',
        }}
      />
      
      {/* 숫자 */}
      <span className={cn(
        "relative z-10 font-black drop-shadow-lg",
        colors.text,
        size === 'xl' && "text-stroke"
      )}
      style={{
        textShadow: '1px 1px 2px rgba(0,0,0,0.3), -1px -1px 1px rgba(255,255,255,0.2)',
      }}
      >
        {number}
      </span>
    </motion.div>
  );
}

// 추첨 머신 컴포넌트
interface LottoMachineProps {
  currentNumber: number | null;
  drawnNumbers: number[];
  isDrawing: boolean;
}

export function LottoMachine({ currentNumber, drawnNumbers, isDrawing }: LottoMachineProps) {
  return (
    <div className="relative">
      {/* 추첨 머신 배경 */}
      <div className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-3xl p-8 border-4 border-gray-700 shadow-2xl">
        {/* 유리 돔 효과 */}
        <div className="absolute inset-4 rounded-2xl bg-gradient-to-br from-white/10 to-transparent pointer-events-none" />
        
        {/* 현재 추첨 공 */}
        <div className="flex flex-col items-center">
          <div className="text-sm text-white/60 mb-2 font-medium">현재 추첨 번호</div>
          
          {/* 공이 나오는 튜브 */}
          <div className="relative">
            <div className="absolute -top-8 left-1/2 -translate-x-1/2 w-20 h-12 bg-gradient-to-b from-gray-600 to-gray-800 rounded-t-full border-x-4 border-t-4 border-gray-500" />
            
            <AnimatePresence mode="wait">
              <motion.div
                key={currentNumber || 'empty'}
                initial={{ y: -50, opacity: 0, scale: 0.5 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 50, opacity: 0, scale: 0.5 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="relative z-10"
              >
                <LottoBall 
                  number={currentNumber} 
                  size="xl" 
                  isNew={true}
                  isDrawing={isDrawing}
                />
              </motion.div>
            </AnimatePresence>
          </div>
          
          {/* 추첨된 번호 개수 */}
          <div className="mt-4 text-lg font-bold text-neon-cyan">
            {drawnNumbers.length} / 40
          </div>
        </div>
      </div>
      
      {/* 진행 바 */}
      <div className="mt-4">
        <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
          <motion.div 
            className="h-full bg-gradient-to-r from-neon-cyan via-neon-magenta to-neon-gold"
            initial={{ width: 0 }}
            animate={{ width: `${(drawnNumbers.length / 40) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>
    </div>
  );
}

// 추첨된 공 목록 컴포넌트
interface DrawnBallsProps {
  numbers: number[];
  maxDisplay?: number;
}

export function DrawnBalls({ numbers, maxDisplay = 10 }: DrawnBallsProps) {
  const displayNumbers = numbers.slice(-maxDisplay);
  
  return (
    <div className="flex flex-wrap gap-2 justify-center">
      <AnimatePresence>
        {displayNumbers.map((num, index) => (
          <motion.div
            key={`${num}-${index}`}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <LottoBall number={num} size="sm" isNew={index === displayNumbers.length - 1} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// 미니 볼 (빙고판용)
interface MiniBallProps {
  number: number;
  isMarked?: boolean;
  size?: 'xs' | 'sm' | 'md';
}

export function MiniBall({ number, isMarked = false, size = 'sm' }: MiniBallProps) {
  const colors = getBallColor(number);
  const sizeClasses = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-10 h-10 text-sm',
    md: 'w-12 h-12 text-base',
  };
  
  return (
    <motion.div
      animate={isMarked ? { scale: [1, 1.15, 1] } : {}}
      transition={{ duration: 0.3 }}
      className={cn(
        "rounded-full flex items-center justify-center font-bold transition-all relative",
        sizeClasses[size],
        isMarked 
          ? `shadow-lg ${colors.shadow}`
          : "bg-gray-700/80 text-gray-300 border border-gray-600"
      )}
      style={isMarked ? {
        background: `
          radial-gradient(circle at 30% 30%, rgba(255,255,255,0.5) 0%, transparent 40%),
          radial-gradient(circle at 70% 70%, rgba(0,0,0,0.2) 0%, transparent 40%),
          linear-gradient(135deg, 
            ${number <= 10 ? '#fde047' : number <= 20 ? '#3b82f6' : number <= 30 ? '#ef4444' : '#22c55e'} 0%,
            ${number <= 10 ? '#ca8a04' : number <= 20 ? '#1d4ed8' : number <= 30 ? '#dc2626' : '#16a34a'} 100%
          )
        `,
      } : undefined}
    >
      <span className={cn(
        "relative z-10 font-bold",
        isMarked ? colors.text : "text-gray-300",
        isMarked && "drop-shadow-md"
      )}
      style={isMarked ? {
        textShadow: '1px 1px 1px rgba(0,0,0,0.3)',
      } : undefined}
      >
        {number}
      </span>
    </motion.div>
  );
}

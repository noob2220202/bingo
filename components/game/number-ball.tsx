"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface NumberBallProps {
  number: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'default' | 'cyan' | 'magenta' | 'gold' | 'green';
  animate?: boolean;
  isNew?: boolean;
  className?: string;
}

export function NumberBall({
  number,
  size = 'md',
  variant = 'default',
  animate = false,
  isNew = false,
  className,
}: NumberBallProps) {
  const sizeClasses = {
    sm: 'w-8 h-8 text-sm',
    md: 'w-12 h-12 text-lg',
    lg: 'w-16 h-16 text-2xl',
    xl: 'w-24 h-24 text-4xl',
  };

  const variantClasses = {
    default: 'from-red-500 via-red-400 to-red-600',
    cyan: 'from-neon-cyan via-cyan-400 to-cyan-600',
    magenta: 'from-neon-magenta via-pink-400 to-pink-600',
    gold: 'from-neon-gold via-yellow-400 to-amber-600',
    green: 'from-neon-green via-emerald-400 to-emerald-600',
  };

  const glowClasses = {
    default: 'shadow-[0_0_20px_rgba(239,68,68,0.5)]',
    cyan: 'shadow-[0_0_20px_rgba(0,245,255,0.5)]',
    magenta: 'shadow-[0_0_20px_rgba(255,0,170,0.5)]',
    gold: 'shadow-[0_0_20px_rgba(255,215,0,0.5)]',
    green: 'shadow-[0_0_20px_rgba(0,255,136,0.5)]',
  };

  const ball = (
    <div
      className={cn(
        sizeClasses[size],
        "rounded-full flex items-center justify-center font-display font-bold",
        "bg-gradient-to-br",
        variantClasses[variant],
        glowClasses[variant],
        "relative overflow-hidden",
        className
      )}
      style={{
        boxShadow: `
          inset 0 -4px 8px rgba(0,0,0,0.3),
          inset 0 4px 8px rgba(255,255,255,0.3),
          0 4px 15px rgba(0,0,0,0.3)
        `,
      }}
    >
      {/* 하이라이트 */}
      <div 
        className="absolute top-1 left-1/4 w-1/3 h-1/4 bg-white/40 rounded-full blur-sm"
        style={{ transform: 'rotate(-30deg)' }}
      />
      
      {/* 숫자 */}
      <span className={cn(
        "relative z-10",
        variant === 'default' || variant === 'magenta' ? 'text-white' : 'text-game-dark'
      )}>
        {number}
      </span>
    </div>
  );

  if (animate || isNew) {
    return (
      <motion.div
        initial={{ scale: 0, rotate: -180, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{
          type: "spring",
          stiffness: 260,
          damping: 20,
          duration: 0.6
        }}
      >
        {ball}
      </motion.div>
    );
  }

  return ball;
}

// 숫자 히스토리 표시 컴포넌트
export function NumberHistory({
  numbers,
  maxDisplay = 10,
}: {
  numbers: number[];
  maxDisplay?: number;
}) {
  const displayNumbers = numbers.slice(-maxDisplay);
  const hasMore = numbers.length > maxDisplay;

  return (
    <div className="flex flex-wrap gap-2 items-center">
      {hasMore && (
        <span className="text-white/40 text-sm">...</span>
      )}
      {displayNumbers.map((num, index) => (
        <motion.div
          key={`${num}-${index}`}
          initial={index === displayNumbers.length - 1 ? { scale: 0 } : false}
          animate={{ scale: 1 }}
          className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-sm",
            "bg-gradient-to-br from-white/20 to-white/10",
            "border border-white/20",
            index === displayNumbers.length - 1 && "ring-2 ring-neon-cyan"
          )}
        >
          {num}
        </motion.div>
      ))}
    </div>
  );
}

// 현재 추첨 숫자 표시 (큰 버전)
export function CurrentNumber({
  number,
  isDrawing,
}: {
  number: number | null;
  isDrawing: boolean;
}) {
  return (
    <div className="relative">
      {/* 배경 글로우 */}
      <div className="absolute inset-0 bg-neon-cyan/20 rounded-full blur-3xl scale-150" />
      
      {/* 펄스 링 */}
      {isDrawing && (
        <>
          <div className="absolute inset-0 rounded-full border-2 border-neon-cyan animate-ping opacity-30" />
          <div className="absolute inset-0 rounded-full border-2 border-neon-cyan animate-pulse opacity-50" />
        </>
      )}

      {/* 숫자 볼 */}
      <div className="relative">
        {number !== null ? (
          <NumberBall number={number} size="xl" variant="cyan" animate />
        ) : (
          <div className="w-24 h-24 rounded-full bg-white/10 border-2 border-dashed border-white/30 flex items-center justify-center">
            <span className="text-white/40 text-2xl">?</span>
          </div>
        )}
      </div>
    </div>
  );
}

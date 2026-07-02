"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Clock, Zap, Timer, Play, Award, RefreshCw } from "lucide-react";
import { cn, formatTime, getPhaseName } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { GamePhase } from "@/types/types";

interface GameTimerProps {
  phase: GamePhase;
  phaseEndTime: number;
  bonusTime?: number;
  round?: number;
  size?: 'sm' | 'md' | 'lg';
}

// 페이즈별 설정
const PHASE_CONFIG = {
  SHUFFLE: {
    color: 'from-green-500 to-emerald-500',
    bgColor: 'bg-green-500/20',
    textColor: 'text-green-400',
    borderColor: 'border-green-500/50',
    icon: '🎰',
    message: '배팅 시간 - 카드를 확정하세요!',
    urgentMessage: '곧 시작! 서두르세요!',
  },
  DRAW: {
    color: 'from-blue-500 to-cyan-500',
    bgColor: 'bg-blue-500/20',
    textColor: 'text-blue-400',
    borderColor: 'border-blue-500/50',
    icon: '🎱',
    message: '추첨 중...',
    urgentMessage: '추첨 중...',
  },
  AD: {
    color: 'from-purple-500 to-pink-500',
    bgColor: 'bg-purple-500/20',
    textColor: 'text-purple-400',
    borderColor: 'border-purple-500/50',
    icon: '🏆',
    message: '결과 발표',
    urgentMessage: '결과 발표',
  },
  COUNTDOWN: {
    color: 'from-orange-500 to-amber-500',
    bgColor: 'bg-orange-500/20',
    textColor: 'text-orange-400',
    borderColor: 'border-orange-500/50',
    icon: '⏰',
    message: '다음 라운드 준비',
    urgentMessage: '곧 시작!',
  },
};

export function GameTimer({
  phase,
  phaseEndTime,
  bonusTime = 0,
  round = 0,
  size = 'md',
}: GameTimerProps) {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    const updateTimer = () => {
      const now = Date.now();
      const diff = Math.max(0, phaseEndTime - now);
      setRemaining(diff);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 100);
    return () => clearInterval(interval);
  }, [phaseEndTime]);

  const remainingSeconds = Math.floor(remaining / 1000);
  const isUrgent = remainingSeconds <= 10 && phase === 'SHUFFLE';
  const isCritical = remainingSeconds <= 5 && phase === 'SHUFFLE';

  const config = PHASE_CONFIG[phase];
  const displayMessage = isUrgent ? config.urgentMessage : config.message;

  const sizeClasses = {
    sm: {
      container: 'p-3',
      time: 'text-2xl',
      label: 'text-xs',
      message: 'text-xs',
    },
    md: {
      container: 'p-4',
      time: 'text-4xl',
      label: 'text-sm',
      message: 'text-sm',
    },
    lg: {
      container: 'p-6',
      time: 'text-6xl',
      label: 'text-base',
      message: 'text-base',
    },
  };

  return (
    <div className={cn(
      "relative rounded-2xl overflow-hidden border-2 transition-all duration-300",
      sizeClasses[size].container,
      config.borderColor,
      isCritical && "animate-pulse border-red-500/80"
    )}>
      {/* 배경 그라데이션 */}
      <div className={cn(
        "absolute inset-0 bg-gradient-to-br opacity-30 transition-opacity duration-300",
        config.color,
        isCritical && "opacity-50"
      )} />

      {/* 글래스 효과 */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xl rounded-2xl" />

      {/* 콘텐츠 */}
      <div className="relative z-10">
        {/* 상단: 라운드 + 페이즈 */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{config.icon}</span>
            <div>
              <p className={cn(
                "font-medium text-white/60",
                sizeClasses[size].label
              )}>
                {round > 0 && `라운드 #${round}`}
              </p>
              <p className={cn("font-display font-bold", config.textColor)}>
                {getPhaseName(phase)}
              </p>
            </div>
          </div>

          {bonusTime > 0 && phase === 'SHUFFLE' && (
            <Badge variant="gold" className="animate-pulse">
              <Zap className="w-3 h-3 mr-1" />
              +{Math.floor(bonusTime / 1000)}초
            </Badge>
          )}
        </div>

        {/* 상태 메시지 */}
        <div className={cn(
          "text-center py-2 px-3 rounded-lg mb-3 transition-all duration-300",
          config.bgColor,
          isCritical && "bg-red-500/30"
        )}>
          <p className={cn(
            "font-medium",
            sizeClasses[size].message,
            isCritical ? "text-red-400 animate-pulse" : isUrgent ? "text-yellow-400" : config.textColor
          )}>
            {isCritical ? "⚠️ 시간이 거의 없습니다!" : displayMessage}
          </p>
        </div>

        {/* 타이머 */}
        <div className="text-center">
          <motion.div
            className={cn(
              "font-display font-black tabular-nums",
              sizeClasses[size].time,
              isCritical 
                ? "text-red-400" 
                : isUrgent 
                ? "text-yellow-400" 
                : "text-white"
            )}
            animate={isCritical ? { scale: [1, 1.08, 1] } : {}}
            transition={{ duration: 0.5, repeat: isCritical ? Infinity : 0 }}
            style={{
              textShadow: isCritical 
                ? '0 0 30px rgba(255, 51, 85, 0.9)' 
                : isUrgent 
                ? '0 0 25px rgba(255, 215, 0, 0.7)'
                : '0 0 15px rgba(255, 255, 255, 0.3)',
            }}
          >
            {formatTime(remaining)}
          </motion.div>
        </div>

        {/* 프로그레스 바 */}
        <div className="mt-4 h-2 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className={cn(
              "h-full bg-gradient-to-r rounded-full",
              isCritical ? "from-red-500 to-red-600" : config.color
            )}
            initial={{ width: '100%' }}
            animate={{ 
              width: `${Math.max(0, (remaining / getPhaseTotal(phase, bonusTime)) * 100)}%` 
            }}
            transition={{ duration: 0.1 }}
          />
        </div>
      </div>
    </div>
  );
}

// 페이즈별 총 시간
function getPhaseTotal(phase: GamePhase, bonusTime: number): number {
  const durations = {
    SHUFFLE: 60000 + bonusTime,
    DRAW: 100000,
    AD: 15000,
    COUNTDOWN: 5000,
  };
  return durations[phase];
}

// 심플 타이머 (작은 버전)
export function SimpleTimer({
  remaining,
  label,
  urgent = false,
}: {
  remaining: number;
  label?: string;
  urgent?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Clock className={cn(
        "w-4 h-4",
        urgent ? "text-red-400 animate-pulse" : "text-white/60"
      )} />
      <span className={cn(
        "font-display font-bold tabular-nums",
        urgent ? "text-red-400" : "text-white"
      )}>
        {formatTime(remaining)}
      </span>
      {label && (
        <span className="text-white/40 text-sm">{label}</span>
      )}
    </div>
  );
}

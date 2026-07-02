"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RefreshCw, Check, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { checkBingoLines } from "@/lib/utils";

interface BingoCardProps {
  numbers: number[][];
  markedNumbers: number[];
  lines: number;
  isConfirmed: boolean;
  canRefresh: boolean;
  onRefresh?: () => void;
  onConfirm?: () => void;
  onZoom?: () => void;
  size?: 'sm' | 'md' | 'lg';
}

export function BingoCard({
  numbers,
  markedNumbers,
  lines,
  isConfirmed,
  canRefresh,
  onRefresh,
  onConfirm,
  onZoom,
  size = 'md'
}: BingoCardProps) {
  const [lastMarked, setLastMarked] = useState<number | null>(null);
  const markedSet = new Set(markedNumbers);
  
  // 완성된 라인 체크
  const { completedLines } = checkBingoLines(numbers, markedNumbers);
  
  // 라인에 포함된 셀 인덱스 계산
  const lineCells = new Set<string>();
  completedLines.forEach(line => {
    if (line.type === 'row') {
      for (let col = 0; col < 5; col++) {
        lineCells.add(`${line.index}-${col}`);
      }
    } else if (line.type === 'col') {
      for (let row = 0; row < 5; row++) {
        lineCells.add(`${row}-${line.index}`);
      }
    } else if (line.type === 'diag') {
      if (line.index === 0) {
        for (let i = 0; i < 5; i++) {
          lineCells.add(`${i}-${i}`);
        }
      } else {
        for (let i = 0; i < 5; i++) {
          lineCells.add(`${i}-${4 - i}`);
        }
      }
    }
  });

  // 새로 마킹된 숫자 애니메이션
  useEffect(() => {
    if (markedNumbers.length > 0) {
      setLastMarked(markedNumbers[markedNumbers.length - 1]);
      const timer = setTimeout(() => setLastMarked(null), 500);
      return () => clearTimeout(timer);
    }
  }, [markedNumbers]);

  const cellSizes = {
    sm: 'w-10 h-10 text-sm',
    md: 'w-14 h-14 text-lg',
    lg: 'w-16 h-16 text-xl',
  };

  return (
    <div className="relative">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-display font-bold text-white">내 빙고판</h3>
          <Badge variant={lines >= 3 ? 'gold' : lines > 0 ? 'cyan' : 'secondary'}>
            {lines}줄
          </Badge>
        </div>
        
        <div className="flex items-center gap-2">
          {onZoom && (
            <Button variant="ghost" size="icon" onClick={onZoom}>
              <ZoomIn className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* 빙고판 */}
      <div className="relative p-4 rounded-2xl bg-gradient-to-br from-white/10 to-white/5 border border-white/10">
        {/* 그리드 */}
        <div className="grid grid-cols-5 gap-2">
          {numbers.map((row, rowIndex) =>
            row.map((num, colIndex) => {
              const isMarked = markedSet.has(num);
              const isInLine = lineCells.has(`${rowIndex}-${colIndex}`);
              const isLastMarked = num === lastMarked;

              return (
                <motion.div
                  key={`${rowIndex}-${colIndex}`}
                  initial={false}
                  animate={{
                    scale: isLastMarked ? [1, 1.2, 1] : 1,
                  }}
                  className={cn(
                    cellSizes[size],
                    "flex items-center justify-center rounded-lg font-display font-bold transition-all duration-300",
                    isInLine
                      ? "bg-neon-gold text-game-dark shadow-neon-gold"
                      : isMarked
                      ? "bg-neon-cyan text-game-dark shadow-neon-cyan"
                      : "bg-white/10 text-white/80 border border-white/10"
                  )}
                >
                  {num}
                </motion.div>
              );
            })
          )}
        </div>

        {/* 3줄 빙고 달성 시 오버레이 */}
        <AnimatePresence>
          {lines >= 3 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-2xl backdrop-blur-sm"
            >
              <div className="text-center">
                <motion.div
                  initial={{ y: 20 }}
                  animate={{ y: 0 }}
                  className="text-4xl font-display font-bold text-neon-gold animate-pulse"
                  style={{
                    textShadow: '0 0 20px rgba(255, 215, 0, 0.8)',
                  }}
                >
                  BINGO!
                </motion.div>
                <p className="text-white/80 mt-2">3줄 완성!</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 버튼 영역 */}
      {(canRefresh || !isConfirmed) && (
        <div className="flex gap-2 mt-4">
          {canRefresh && !isConfirmed && onRefresh && (
            <Button
              variant="outline"
              className="flex-1"
              onClick={onRefresh}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              새로고침
            </Button>
          )}
          {!isConfirmed && onConfirm && (
            <Button
              variant="neonCyan"
              className="flex-1"
              onClick={onConfirm}
            >
              <Check className="w-4 h-4 mr-2" />
              확정하기
            </Button>
          )}
        </div>
      )}

      {/* 확정 상태 표시 */}
      {isConfirmed && (
        <div className="mt-3 text-center">
          <Badge variant="success">
            <Check className="w-3 h-3 mr-1" />
            확정됨
          </Badge>
        </div>
      )}
    </div>
  );
}

// 빙고판 확대 모달용 컴포넌트
export function BingoCardLarge({
  numbers,
  markedNumbers,
  lines,
}: {
  numbers: number[][];
  markedNumbers: number[];
  lines: number;
}) {
  const markedSet = new Set(markedNumbers);
  const { completedLines } = checkBingoLines(numbers, markedNumbers);
  
  const lineCells = new Set<string>();
  completedLines.forEach(line => {
    if (line.type === 'row') {
      for (let col = 0; col < 5; col++) {
        lineCells.add(`${line.index}-${col}`);
      }
    } else if (line.type === 'col') {
      for (let row = 0; row < 5; row++) {
        lineCells.add(`${row}-${line.index}`);
      }
    } else if (line.type === 'diag') {
      if (line.index === 0) {
        for (let i = 0; i < 5; i++) {
          lineCells.add(`${i}-${i}`);
        }
      } else {
        for (let i = 0; i < 5; i++) {
          lineCells.add(`${i}-${4 - i}`);
        }
      }
    }
  });

  return (
    <div className="p-6 rounded-2xl bg-gradient-to-br from-white/10 to-white/5 border border-white/10">
      <div className="grid grid-cols-5 gap-3">
        {numbers.map((row, rowIndex) =>
          row.map((num, colIndex) => {
            const isMarked = markedSet.has(num);
            const isInLine = lineCells.has(`${rowIndex}-${colIndex}`);

            return (
              <div
                key={`${rowIndex}-${colIndex}`}
                className={cn(
                  "w-16 h-16 flex items-center justify-center rounded-xl font-display font-bold text-2xl transition-all duration-300",
                  isInLine
                    ? "bg-neon-gold text-game-dark shadow-neon-gold"
                    : isMarked
                    ? "bg-neon-cyan text-game-dark shadow-neon-cyan"
                    : "bg-white/10 text-white/80 border border-white/10"
                )}
              >
                {num}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

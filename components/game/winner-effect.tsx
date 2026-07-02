"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, Sparkles, PartyPopper } from "lucide-react";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface WinnerEffectProps {
  isVisible: boolean;
  prize: number;
  winnerCount: number;
  isJackpot?: boolean;
  onClose?: () => void;
}

export function WinnerEffect({
  isVisible,
  prize,
  winnerCount,
  isJackpot = false,
  onClose,
}: WinnerEffectProps) {
  const [confetti, setConfetti] = useState<Array<{
    id: number;
    x: number;
    color: string;
    delay: number;
    rotation: number;
  }>>([]);

  useEffect(() => {
    if (isVisible) {
      // 컨페티 생성
      const pieces = Array.from({ length: 50 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        color: ['#00f5ff', '#ff00aa', '#ffd700', '#00ff88', '#ff3355'][Math.floor(Math.random() * 5)],
        delay: Math.random() * 0.5,
        rotation: Math.random() * 360,
      }));
      setConfetti(pieces);
    } else {
      setConfetti([]);
    }
  }, [isVisible]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        >
          {/* 컨페티 */}
          {confetti.map((piece) => (
            <motion.div
              key={piece.id}
              initial={{ 
                y: -20, 
                x: `${piece.x}vw`, 
                rotate: piece.rotation,
                opacity: 1 
              }}
              animate={{ 
                y: '100vh', 
                rotate: piece.rotation + 720,
                opacity: 0 
              }}
              transition={{ 
                duration: 3, 
                delay: piece.delay,
                ease: 'easeOut'
              }}
              className="fixed top-0 w-3 h-3 rounded-sm"
              style={{ 
                backgroundColor: piece.color,
                boxShadow: `0 0 10px ${piece.color}`,
              }}
            />
          ))}

          {/* 메인 컨텐츠 */}
          <motion.div
            initial={{ scale: 0.5, y: 50 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.5, y: 50 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
            className="relative text-center p-8 rounded-3xl bg-gradient-to-br from-game-card to-game-dark border border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 글로우 효과 */}
            <div className="absolute inset-0 bg-gradient-to-br from-neon-gold/20 to-neon-cyan/20 rounded-3xl blur-xl" />

            <div className="relative z-10">
              {/* 아이콘 */}
              <motion.div
                animate={{ 
                  rotate: [0, -10, 10, -10, 10, 0],
                  scale: [1, 1.1, 1]
                }}
                transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 1 }}
                className="mb-6"
              >
                {isJackpot ? (
                  <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-neon-gold to-amber-600 flex items-center justify-center shadow-neon-gold">
                    <Trophy className="w-12 h-12 text-game-dark" />
                  </div>
                ) : (
                  <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-neon-cyan to-blue-600 flex items-center justify-center shadow-neon-cyan">
                    <PartyPopper className="w-10 h-10 text-game-dark" />
                  </div>
                )}
              </motion.div>

              {/* 타이틀 */}
              <motion.h2
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="text-4xl font-display font-black mb-2"
                style={{
                  background: isJackpot 
                    ? 'linear-gradient(to right, #ffd700, #ff8c00, #ffd700)'
                    : 'linear-gradient(to right, #00f5ff, #00ff88, #00f5ff)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  textShadow: isJackpot 
                    ? '0 0 30px rgba(255, 215, 0, 0.5)'
                    : '0 0 30px rgba(0, 245, 255, 0.5)',
                }}
              >
                {isJackpot ? '🎉 JACKPOT! 🎉' : '🎊 BINGO! 🎊'}
              </motion.h2>

              {/* 부제 */}
              <motion.p
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="text-white/60 mb-6"
              >
                {winnerCount === 1 
                  ? '독식 우승을 축하합니다!' 
                  : `${winnerCount}명 공동 우승!`}
              </motion.p>

              {/* 상금 */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.4, type: 'spring', stiffness: 200 }}
                className="mb-6"
              >
                <p className="text-sm text-white/40 mb-1">획득 상금</p>
                <p 
                  className="text-5xl font-display font-black text-neon-gold"
                  style={{ textShadow: '0 0 30px rgba(255, 215, 0, 0.5)' }}
                >
                  {formatMoney(prize)}
                </p>
              </motion.div>

              {/* 버튼 */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                <Button
                  variant="neonGold"
                  size="lg"
                  onClick={onClose}
                  className="min-w-[200px]"
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  확인
                </Button>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// 다른 방 우승 알림 (토스트 형태)
export function JackpotNotification({
  isVisible,
  roomName,
  winnerName,
  prize,
  onClose,
}: {
  isVisible: boolean;
  roomName: string;
  winnerName: string;
  prize: number;
  onClose?: () => void;
}) {
  useEffect(() => {
    if (isVisible && onClose) {
      const timer = setTimeout(onClose, 5000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ x: '100%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0 }}
          className="fixed top-20 right-4 z-40 p-4 rounded-xl bg-gradient-to-r from-neon-gold/20 to-amber-600/20 border border-neon-gold/50 backdrop-blur-xl max-w-sm"
          onClick={onClose}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-neon-gold/20 flex items-center justify-center flex-shrink-0">
              <Trophy className="w-5 h-5 text-neon-gold" />
            </div>
            <div>
              <p className="font-display font-bold text-neon-gold">🎉 독식 우승!</p>
              <p className="text-sm text-white/80">
                <span className="font-bold">{roomName}</span>에서{' '}
                <span className="font-bold text-neon-gold">{winnerName}</span>님이{' '}
                <span className="font-bold text-neon-gold">{formatMoney(prize)}</span> 획득!
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

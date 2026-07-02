"use client";

import { useEffect, useState, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { 
  Gamepad2, 
  Users, 
  Trophy, 
  TrendingUp,
  Sparkles,
  ArrowRight,
  Globe,
  MessageCircle,
  Send,
  Wallet,
  Shield,
  Zap,
  Star,
  Clock,
  Gift
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserStore } from "@/store/userStore";
import { formatMoney, formatNumber, formatTime, cn } from "@/lib/utils";
import { LottoBall } from "@/components/game/lotto-ball";
import type { GamePhase, ChatMessage } from "@/types/types";

interface Stats {
  totalGames: number;
  totalPrize: number;
  onlineUsers: number;
  jackpots: number;
}

interface Winner {
  nickname: string;
  prize: number;
  room: string;
  isJackpot: boolean;
}

interface Banner {
  id: number;
  position: string;
  imageUrl: string;
  linkUrl: string;
}

export default function HomePage() {
  const { user, isLoggedIn } = useUserStore();
  const socketRef = useRef<Socket | null>(null);
  
  const [isConnected, setIsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<'ko' | 'en' | 'zh' | 'km'>('ko');
  const [chatInput, setChatInput] = useState('');
  const [banners, setBanners] = useState<Banner[]>([]);

  // 서버에서 받는 데이터
  const [gameState, setGameState] = useState({
    round: 1,
    phase: 'SHUFFLE' as GamePhase,
    phaseEndTime: Date.now() + 60000,
    drawnNumbers: [] as number[],
    currentNumber: null as number | null,
  });
  const [timeLeft, setTimeLeft] = useState(60);
  const [stats, setStats] = useState<Stats>({ totalGames: 0, totalPrize: 0, onlineUsers: 0, jackpots: 0 });
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [recentWinners, setRecentWinners] = useState<Winner[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // 배너 로드
  useEffect(() => {
    const loadBanners = async () => {
      try {
        const response = await fetch('/api/banners');
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            setBanners(data.banners);
          }
        }
      } catch (error) {
        console.error('Failed to load banners:', error);
      }
    };
    loadBanners();
  }, []);

  // 소켓 연결
  useEffect(() => {
    const socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[Main] Socket connected');
      setIsConnected(true);
      socket.emit('join:main');
      if (user) {
        socket.emit('auth', { oduserId: user.id, nickname: user.nickname });
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('game:state', (data) => {
      setGameState(prev => ({ ...prev, ...data }));
    });

    socket.on('game:phase', (data) => {
      setGameState(prev => ({ ...prev, phase: data.phase, phaseEndTime: data.endTime, round: data.round }));
    });

    socket.on('stats:update', (data: Stats) => {
      setStats(data);
      setStatsLoaded(true);
    });

    socket.on('winners:update', (data: Winner[]) => {
      setRecentWinners(data);
    });

    socket.on('chat:history', (messages: ChatMessage[]) => {
      setChatMessages(messages);
    });

    socket.on('chat:global', (message: ChatMessage) => {
      setChatMessages(prev => [...prev.slice(-49), message]);
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  // 타이머
  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, gameState.phaseEndTime - Date.now());
      setTimeLeft(Math.floor(remaining / 1000));
    }, 100);
    return () => clearInterval(timer);
  }, [gameState.phaseEndTime]);

  // 채팅 전송
  const sendChat = () => {
    if (!chatInput.trim() || !socketRef.current || !user) return;
    socketRef.current.emit('chat:global', { message: chatInput.trim(), language: activeTab });
    setChatInput('');
  };

  const getPhaseName = (phase: GamePhase) => {
    const names = { SHUFFLE: '배팅 시간', DRAW: '추첨 중', AD: '결과 발표', COUNTDOWN: '대기' };
    return names[phase];
  };

  const leftBanners = banners.filter(b => b.position === 'left');
  const bottomBanners = banners.filter(b => b.position === 'bottom');

  // ========================================
  // 로그인 전 화면
  // ========================================
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen cyber-grid-bg">
        {/* 히어로 섹션 */}
        <section className="relative py-24 overflow-hidden">
          <div className="container mx-auto px-4 relative z-10">
            <div className="text-center max-w-4xl mx-auto">
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
              >
                <span className="chip chip-cyan mb-8 text-sm px-5 py-2">
                  <Sparkles className="w-4 h-4" />
                  실시간 멀티플레이어 빙고 게임
                  <span className="live-dot ml-1" />
                </span>

                <h1 className="text-6xl lg:text-8xl font-display font-black mb-6 tracking-tight heading-glow">
                  <span className="text-white">BINGO</span>
                  <span className="text-gradient-animated"> BLITZ</span>
                </h1>

                <p className="text-2xl text-white/75 mb-4">
                  3줄 빙고를 먼저 완성하고 <span className="text-neon-gold font-bold drop-shadow-[0_0_12px_rgba(255,215,0,0.5)]">상금</span>을 획득하세요!
                </p>
                <p className="text-lg text-white/50 mb-10">
                  전 세계 플레이어들과 실시간으로 경쟁하는 새로운 빙고 경험
                </p>

                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link href="/register">
                    <Button variant="neonCyan" size="xl" className="text-xl px-10">
                      <Zap className="w-6 h-6 mr-2" />
                      무료로 시작하기
                      <ArrowRight className="w-6 h-6 ml-2" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button variant="outline" size="xl" className="text-xl px-10 border-white/30 text-white hover:bg-white/10">
                      로그인
                    </Button>
                  </Link>
                </div>
              </motion.div>

              {/* 데모 볼 애니메이션 */}
              <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.8 }}
                className="mt-16 flex justify-center gap-4"
              >
                {[7, 15, 23, 35, 12].map((num, i) => (
                  <motion.div
                    key={num}
                    animate={{ y: [0, -15, 0] }}
                    transition={{ duration: 2, repeat: Infinity, delay: i * 0.2 }}
                  >
                    <LottoBall number={num} size="lg" />
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </div>
        </section>

        {/* 실시간 통계 */}
        <section className="py-14">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-5xl mx-auto">
              {[
                { label: '진행된 게임', value: formatNumber(stats.totalGames), icon: Gamepad2, color: 'cyan' },
                { label: '누적 상금', value: formatMoney(stats.totalPrize), icon: Trophy, color: 'gold' },
                { label: '현재 접속자', value: formatNumber(stats.onlineUsers), icon: Users, color: 'green' },
                { label: '잭팟 횟수', value: formatNumber(stats.jackpots), icon: Star, color: 'magenta' },
              ].map((stat, i) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="glass-card card-lift rounded-2xl p-6 text-center"
                >
                  <stat.icon className={cn("w-8 h-8 mx-auto mb-3", `text-neon-${stat.color}`)} />
                  {statsLoaded ? (
                    <p className={cn("text-3xl font-display font-black", `text-neon-${stat.color}`)}>{stat.value}</p>
                  ) : (
                    <Skeleton className="h-9 w-24 mx-auto my-0.5" />
                  )}
                  <p className="text-white/60 text-sm mt-1.5">{stat.label}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 게임 방식 소개 */}
        <section className="py-20">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl font-display font-bold text-white mb-4">게임 방식</h2>
              <p className="text-white/60 text-lg">간단하지만 스릴 넘치는 빙고 게임!</p>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  step: '01',
                  title: '방 선택 & 배팅',
                  description: '2만원, 5만원, 10만원 방 중 선택하고 배팅하세요.',
                  icon: Wallet,
                  color: 'cyan',
                },
                {
                  step: '02',
                  title: '실시간 추첨',
                  description: '1~40 숫자가 하나씩 추첨됩니다. 내 빙고판과 대조하세요!',
                  icon: Clock,
                  color: 'magenta',
                },
                {
                  step: '03',
                  title: '3줄 빙고!',
                  description: '가장 먼저 3줄을 완성하면 상금 풀을 나눠 가집니다!',
                  icon: Trophy,
                  color: 'gold',
                },
              ].map((item, i) => (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.2 }}
                >
                  <Card className="card-lift shine h-full group">
                    <CardContent className="p-8 text-center">
                      <div className={cn(
                        "w-20 h-20 rounded-2xl mx-auto mb-6 flex items-center justify-center transition-all group-hover:scale-110 duration-300",
                        `bg-neon-${item.color}/15 group-hover:bg-neon-${item.color}/25`,
                        item.color === 'cyan' && 'shadow-[0_0_30px_-8px_rgba(0,245,255,0.4)]',
                        item.color === 'magenta' && 'shadow-[0_0_30px_-8px_rgba(255,0,170,0.4)]',
                        item.color === 'gold' && 'shadow-[0_0_30px_-8px_rgba(255,215,0,0.4)]'
                      )}>
                        <item.icon className={cn("w-10 h-10", `text-neon-${item.color}`)} />
                      </div>
                      <Badge className="mb-4" variant="secondary">{item.step}</Badge>
                      <h3 className="text-xl font-bold text-white mb-3">{item.title}</h3>
                      <p className="text-white/60">{item.description}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 방 종류 */}
        <section className="py-20 bg-gradient-to-b from-transparent via-black/50 to-transparent">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl font-display font-bold text-white mb-4">게임 방</h2>
              <p className="text-white/60 text-lg">원하는 금액대를 선택하세요</p>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
              {[
                { name: '2만원 방', bet: 20000, maxPlayers: 25, color: 'cyan', prize: '최대 ₩400,000' },
                { name: '5만원 방', bet: 50000, maxPlayers: 50, color: 'magenta', prize: '최대 ₩2,000,000', popular: true },
                { name: '10만원 방', bet: 100000, maxPlayers: 100, color: 'gold', prize: '최대 ₩8,000,000' },
              ].map((room, i) => (
                <motion.div
                  key={room.name}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.15 }}
                  className={cn("relative", room.popular && "md:-mt-4 md:mb-4")}
                >
                  {room.popular && (
                    <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 bg-neon-magenta shadow-[0_0_20px_-4px_rgba(255,0,170,0.8)]">
                      ⭐ 인기
                    </Badge>
                  )}
                  <Card className={cn(
                    "card-lift shine relative overflow-hidden h-full",
                    room.color === 'cyan' && 'border-neon-cyan/30 hover:border-neon-cyan/70',
                    room.color === 'magenta' && 'border-neon-magenta/30 hover:border-neon-magenta/70',
                    room.color === 'gold' && 'border-neon-gold/30 hover:border-neon-gold/70'
                  )}>
                    {/* 상단 액센트 바 */}
                    <div className={cn(
                      "absolute top-0 left-0 right-0 h-1",
                      room.color === 'cyan' && 'bg-gradient-to-r from-transparent via-neon-cyan to-transparent',
                      room.color === 'magenta' && 'bg-gradient-to-r from-transparent via-neon-magenta to-transparent',
                      room.color === 'gold' && 'bg-gradient-to-r from-transparent via-neon-gold to-transparent'
                    )} />
                    <CardContent className="p-8 text-center">
                      <h3 className={cn("text-2xl font-display font-bold mb-2", `text-neon-${room.color}`)}>
                        {room.name}
                      </h3>
                      <p className="text-4xl font-black text-white mb-4">{formatMoney(room.bet)}</p>
                      <div className="space-y-2 text-white/60 mb-6">
                        <p>최대 {room.maxPlayers}명</p>
                        <p className={cn("font-bold", `text-neon-${room.color}`)}>{room.prize}</p>
                      </div>
                      <Link href="/register">
                        <Button variant={room.color === 'cyan' ? 'neonCyan' : room.color === 'magenta' ? 'neonMagenta' : 'neonGold'} className="w-full">
                          참가하기
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 최근 우승자 */}
        {recentWinners.length > 0 && (
          <section className="py-20">
            <div className="container mx-auto px-4">
              <motion.div
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                className="text-center mb-12"
              >
                <h2 className="text-4xl font-display font-bold text-white mb-4">최근 우승자</h2>
              </motion.div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 max-w-5xl mx-auto">
                {recentWinners.slice(0, 5).map((winner, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                  >
                    <Card className={cn(
                      "card-lift",
                      winner.isJackpot && "border-neon-gold animate-pulse"
                    )}>
                      <CardContent className="p-4 text-center">
                        {winner.isJackpot && <Badge className="mb-2 bg-neon-gold text-black">🎉 JACKPOT</Badge>}
                        <p className="font-bold text-white truncate">{winner.nickname}</p>
                        <p className="text-neon-gold font-display font-bold">{formatMoney(winner.prize)}</p>
                        <p className="text-xs text-white/40">{winner.room}</p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* CTA */}
        <section className="py-20">
          <div className="container mx-auto px-4">
            <Card className="shine relative overflow-hidden border-white/15">
              <div className="absolute inset-0 bg-gradient-to-r from-neon-cyan/15 via-neon-magenta/15 to-neon-gold/15" aria-hidden="true" />
              <CardContent className="relative p-12 text-center">
                <Gift className="w-16 h-16 mx-auto text-neon-gold mb-6 drop-shadow-[0_0_20px_rgba(255,215,0,0.5)]" />
                <h2 className="text-4xl font-display font-bold mb-4">
                  <span className="text-white">지금 가입하고 </span>
                  <span className="text-gradient-animated">시작하세요!</span>
                </h2>
                <p className="text-white/60 text-lg mb-8">
                  간단한 회원가입 후 바로 게임에 참여할 수 있습니다
                </p>
                <Link href="/register">
                  <Button variant="neonGold" size="xl" className="text-xl px-12">
                    <Sparkles className="w-6 h-6 mr-2" />
                    무료 회원가입
                    <ArrowRight className="w-6 h-6 ml-2" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 하단 배너 */}
        {bottomBanners.length > 0 && (
          <section className="py-8 border-t border-white/10">
            <div className="container mx-auto px-4">
              <div className="flex flex-wrap justify-center gap-4">
                {bottomBanners.slice(0, 4).map((banner) => (
                  <a
                    key={banner.id}
                    href={banner.linkUrl || '#'}
                    target={banner.linkUrl ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    className="w-48 md:w-64 rounded-lg overflow-hidden border border-white/10 hover:border-neon-cyan/50 transition-all"
                  >
                    <img src={banner.imageUrl} alt="Ad" className="w-full h-auto" />
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    );
  }

  // ========================================
  // 로그인 후 화면
  // ========================================
  return (
    <div className="min-h-screen cyber-grid-bg">
      {/* 좌측 배너 - 데스크탑에서만 표시 */}
      {leftBanners.length > 0 && (
        <div className="hidden xl:block fixed left-4 top-1/2 -translate-y-1/2 z-40 space-y-4">
          {leftBanners.slice(0, 4).map((banner) => (
            <a
              key={banner.id}
              href={banner.linkUrl || '#'}
              target={banner.linkUrl ? '_blank' : undefined}
              rel="noopener noreferrer"
              className="block w-32 rounded-lg overflow-hidden border border-white/10 hover:border-neon-cyan/50 transition-all"
            >
              <img src={banner.imageUrl} alt="Ad" className="w-full h-auto" />
            </a>
          ))}
        </div>
      )}

      {/* 히어로 섹션 */}
      <section className="relative py-16 overflow-hidden">
        <div className="container mx-auto px-4 relative z-10">
          {/* 환영 메시지 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-8"
          >
            <span className="chip chip-cyan mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              라운드 #{gameState.round} 진행 중
              {isConnected && <span className="live-dot ml-1" />}
            </span>

            <h1 className="text-4xl lg:text-5xl font-display font-black mb-2 heading-glow">
              <span className="text-white">안녕하세요, </span>
              <span className="text-gradient-animated">{user?.nickname}</span>
              <span className="text-white">님!</span>
            </h1>
            <p className="text-white/60 text-lg">오늘의 행운을 잡아보세요</p>
          </motion.div>

          {/* 내 정보 카드 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="max-w-md mx-auto mb-8"
          >
            <Card className="border-neon-gold/40 shadow-[0_0_40px_-12px_rgba(255,215,0,0.35)]">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">내 잔액</p>
                    <p className="text-3xl font-display font-black text-neon-gold">
                      {formatMoney(user?.balance || 0)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link href="/charge-history">
                      <Button variant="neonGold" size="sm">
                        <Wallet className="w-4 h-4 mr-1" />
                        충전
                      </Button>
                    </Link>
                    <Link href="/lobby">
                      <Button variant="neonCyan" size="sm">
                        <Gamepad2 className="w-4 h-4 mr-1" />
                        게임 시작
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* 현재 게임 상태 */}
          <div className="grid lg:grid-cols-2 gap-8 mb-8">
            {/* 게임 타이머 */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Clock className="w-5 h-5 text-neon-cyan" />
                    현재 게임 상태
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <Badge className={cn(
                      "mb-4 text-lg px-4 py-1",
                      gameState.phase === 'SHUFFLE' && "bg-blue-500",
                      gameState.phase === 'DRAW' && "bg-red-500 animate-pulse",
                      gameState.phase === 'AD' && "bg-green-500",
                      gameState.phase === 'COUNTDOWN' && "bg-yellow-500"
                    )}>
                      {getPhaseName(gameState.phase)}
                    </Badge>
                    
                    <div className="text-6xl font-display font-black text-white mb-4">
                      {formatTime(timeLeft * 1000)}
                    </div>
                    
                    <Link href="/lobby">
                      <Button variant="neonCyan" size="lg" className="w-full">
                        <Gamepad2 className="w-5 h-5 mr-2" />
                        게임방 입장하기
                        <ArrowRight className="w-5 h-5 ml-2" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* 실시간 통계 */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <TrendingUp className="w-5 h-5 text-neon-magenta" />
                    실시간 통계
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: '진행된 게임', value: formatNumber(stats.totalGames), icon: Gamepad2, color: 'cyan' },
                      { label: '누적 상금', value: formatMoney(stats.totalPrize), icon: Trophy, color: 'gold' },
                      { label: '현재 접속자', value: formatNumber(stats.onlineUsers), icon: Users, color: 'green' },
                      { label: '잭팟 횟수', value: formatNumber(stats.jackpots), icon: Star, color: 'magenta' },
                    ].map((stat) => (
                      <div key={stat.label} className="bg-white/5 rounded-lg p-3">
                        <stat.icon className={cn("w-5 h-5 mb-1", `text-neon-${stat.color}`)} />
                        <p className={cn("text-lg font-display font-bold", `text-neon-${stat.color}`)}>
                          {stat.value}
                        </p>
                        <p className="text-xs text-white/40">{stat.label}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          {/* 빠른 입장 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="mb-8"
          >
            <h2 className="text-xl font-bold text-white mb-4 text-center">빠른 입장</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto">
              {[
                { name: '1만원 방', bet: 10000, color: 'green', id: 'room_10000_1' },
                { name: '2만원 방', bet: 20000, color: 'cyan', id: 'room_20000_1' },
                { name: '5만원 방', bet: 50000, color: 'magenta', id: 'room_50000_1' },
                { name: '10만원 방', bet: 100000, color: 'gold', id: 'room_100000_1' },
              ].map((room) => (
                <Link key={room.id} href={`/room/${room.id}`}>
                  <Card className={cn(
                    "card-lift shine cursor-pointer",
                    room.color === 'green' && 'hover:border-neon-green/50',
                    room.color === 'cyan' && 'hover:border-neon-cyan/50',
                    room.color === 'magenta' && 'hover:border-neon-magenta/50',
                    room.color === 'gold' && 'hover:border-neon-gold/50'
                  )}>
                    <CardContent className="p-4 text-center">
                      <p className={cn("font-bold", `text-neon-${room.color}`)}>{room.name}</p>
                      <p className="text-2xl font-display font-black text-white">{formatMoney(room.bet)}</p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </motion.div>

          {/* 최근 우승자 & 채팅 */}
          <div className="grid lg:grid-cols-2 gap-8">
            {/* 최근 우승자 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Trophy className="w-5 h-5 text-neon-gold" />
                    최근 우승자
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {recentWinners.length === 0 ? (
                      <p className="text-center text-white/40 py-4">아직 우승자가 없습니다</p>
                    ) : (
                      recentWinners.slice(0, 5).map((winner, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.05 }}
                          className={cn(
                            "flex items-center justify-between p-2 rounded-lg bg-white/5",
                            winner.isJackpot && "bg-neon-gold/10 border border-neon-gold/30"
                          )}
                        >
                          <div className="flex items-center gap-2">
                            {winner.isJackpot && <Star className="w-4 h-4 text-neon-gold" />}
                            <span className="text-white font-medium">{winner.nickname}</span>
                            <Badge variant="secondary" className="text-xs">{winner.room}</Badge>
                          </div>
                          <span className="text-neon-gold font-display font-bold">{formatMoney(winner.prize)}</span>
                        </motion.div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* 전역 채팅 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
            >
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-white">
                      <Globe className="w-5 h-5" />
                      전역 채팅
                    </CardTitle>
                    <div className="flex gap-1">
                      {[
                        { key: 'ko', label: '🇰🇷' },
                        { key: 'en', label: '🇺🇸' },
                        { key: 'zh', label: '🇨🇳' },
                        { key: 'km', label: '🇰🇭' },
                      ].map((lang) => (
                        <Button
                          key={lang.key}
                          variant={activeTab === lang.key ? 'neonCyan' : 'ghost'}
                          size="sm"
                          className="w-8 h-8 p-0"
                          onClick={() => setActiveTab(lang.key as any)}
                        >
                          {lang.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="h-32 overflow-y-auto mb-3 space-y-1 custom-scrollbar">
                    {chatMessages
                      .filter(m => m.language === activeTab)
                      .slice(-20)
                      .map((msg) => (
                        <div key={msg.id} className="text-sm">
                          <span className="text-neon-cyan font-medium">{msg.nickname}: </span>
                          <span className="text-white/70">{msg.message}</span>
                        </div>
                      ))}
                    {chatMessages.length === 0 && (
                      <p className="text-center text-white/40 py-4">채팅을 시작해보세요</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="메시지 입력..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && sendChat()}
                      className="flex-1"
                    />
                    <Button onClick={sendChat} variant="neonCyan" size="icon">
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 하단 배너 */}
      {bottomBanners.length > 0 && (
        <section className="py-8 border-t border-white/10">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap justify-center gap-4">
              {bottomBanners.slice(0, 4).map((banner) => (
                <a
                  key={banner.id}
                  href={banner.linkUrl || '#'}
                  target={banner.linkUrl ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  className="w-48 md:w-64 rounded-lg overflow-hidden border border-white/10 hover:border-neon-cyan/50 transition-all"
                >
                  <img src={banner.imageUrl} alt="Ad" className="w-full h-auto" />
                </a>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

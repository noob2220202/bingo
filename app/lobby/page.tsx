"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { io, Socket } from "socket.io-client";
import { motion } from "framer-motion";
import { Users, DollarSign, Trophy, Lock, Unlock, RefreshCw, Wallet, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useUserStore } from "@/store/userStore";
import { formatMoney, formatTime, cn } from "@/lib/utils";
import type { GamePhase } from "@/types/types";

// 방 정의 (고정) - 한화
const ROOM_DEFINITIONS = [
  // 1만원 방 10개
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `room_10000_${i + 1}`,
    type: 'ROOM_10000' as const,
    name: `1만원 방 #${i + 1}`,
    betAmount: 10000,
    maxPlayers: 50,
    status: 'OPEN' as const,
  })),
  // 2만원 방 5개
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `room_20000_${i + 1}`,
    type: 'ROOM_20000' as const,
    name: `2만원 방 #${i + 1}`,
    betAmount: 20000,
    maxPlayers: 50,
    status: 'OPEN' as const,
  })),
  // 5만원 방 5개
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `room_50000_${i + 1}`,
    type: 'ROOM_50000' as const,
    name: `5만원 방 #${i + 1}`,
    betAmount: 50000,
    maxPlayers: 50,
    status: 'OPEN' as const,
  })),
  // 10만원 방 1개
  {
    id: 'room_100000_1',
    type: 'ROOM_100000' as const,
    name: '10만원 방 #1',
    betAmount: 100000,
    maxPlayers: 50,
    status: 'OPEN' as const,
  },
];

export default function LobbyPage() {
  const router = useRouter();
  const { user, isLoggedIn, fetchUser } = useUserStore();
  const socketRef = useRef<Socket | null>(null);

  const [isConnected, setIsConnected] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<typeof ROOM_DEFINITIONS[0] | null>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [filter, setFilter] = useState<'all' | 'ROOM_10000' | 'ROOM_20000' | 'ROOM_50000' | 'ROOM_100000'>('all');

  // 서버에서 받는 데이터
  const [roomCounts, setRoomCounts] = useState<Record<string, number>>({});
  const [roomBettingCounts, setRoomBettingCounts] = useState<Record<string, { bettingCount: number; totalPlayers: number }>>({});
  const [roomStatuses, setRoomStatuses] = useState<Record<string, string>>({});
  const [gameState, setGameState] = useState({
    phase: 'SHUFFLE' as GamePhase,
    phaseEndTime: Date.now() + 60000,
    round: 1,
  });
  const [timeLeft, setTimeLeft] = useState(60);

  // 방 상태 로드
  const loadRoomStatuses = useCallback(async () => {
    try {
      const response = await fetch('/api/game/rooms');
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.rooms) {
          const statuses: Record<string, string> = {};
          data.rooms.forEach((r: any) => {
            statuses[r.id] = r.status;
          });
          setRoomStatuses(statuses);
        }
      }
    } catch (error) {
      console.error('Failed to load room statuses:', error);
    }
  }, []);

  // 로그인 체크
  useEffect(() => {
    const checkLogin = async () => {
      await fetchUser();
    };
    checkLogin();
    loadRoomStatuses();
  }, [fetchUser, loadRoomStatuses]);

  // 로그인 안되면 리다이렉트
  useEffect(() => {
    if (!isLoggedIn && !user) {
      // 잠시 대기 후 체크 (fetchUser 완료 대기)
      const timer = setTimeout(() => {
        if (!isLoggedIn) {
          router.push('/login');
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isLoggedIn, user, router]);

  // 소켓 연결
  useEffect(() => {
    const socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[Lobby] Socket connected');
      setIsConnected(true);
      if (user) {
        socket.emit('auth', { oduserId: user.id, nickname: user.nickname });
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    // 게임 상태
    socket.on('game:state', (state) => {
      setGameState({
        phase: state.phase,
        phaseEndTime: state.phaseEndTime,
        round: state.round,
      });
    });

    socket.on('game:phase', (data) => {
      setGameState(prev => ({
        ...prev,
        phase: data.phase,
        phaseEndTime: data.endTime,
        round: data.round || prev.round,
      }));
    });

    // 방별 플레이어 수
    socket.on('rooms:counts', (counts: Record<string, number>) => {
      console.log('[Lobby] Room counts:', counts);
      setRoomCounts(counts);
    });

    // 방별 베팅자 수 (실시간 당첨금 계산용)
    socket.on('rooms:bettingCounts', (counts: Record<string, { bettingCount: number; totalPlayers: number }>) => {
      console.log('[Lobby] Room betting counts:', counts);
      setRoomBettingCounts(counts);
    });

    // 방 상태 (잠금 여부)
    socket.on('rooms:statuses', (statuses: Record<string, string>) => {
      console.log('[Lobby] Room statuses:', statuses);
      setRoomStatuses(statuses);
    });

    // 관리자 방 잠금/해제 실시간 반영
    socket.on('room:statusChanged', (data: { roomId: string; status: string }) => {
      console.log('[Lobby] Room status changed:', data);
      setRoomStatuses(prev => ({
        ...prev,
        [data.roomId]: data.status,
      }));
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  // 타이머
  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((gameState.phaseEndTime - Date.now()) / 1000));
      setTimeLeft(remaining);
    }, 100);
    return () => clearInterval(interval);
  }, [gameState.phaseEndTime]);

  // 방 입장
  const handleJoinRoom = useCallback((room: typeof ROOM_DEFINITIONS[0]) => {
    console.log('[Lobby] Join room clicked:', room.id, 'User:', user);
    
    if (!user) {
      console.log('[Lobby] No user, redirecting to login');
      router.push('/login');
      return;
    }

    // 잠금 체크
    if (roomStatuses[room.id] === 'LOCKED') {
      alert('현재 이 방은 입장이 제한되어 있습니다.');
      return;
    }

    const currentPlayers = roomCounts[room.id] || 0;

    // 만석 체크
    if (currentPlayers >= room.maxPlayers) {
      alert('방이 가득 찼습니다.');
      return;
    }

    // 잔액 체크
    const userBalance = user.balance ?? 0;
    if (userBalance < room.betAmount) {
      console.log('[Lobby] Insufficient balance:', userBalance, '<', room.betAmount);
      setSelectedRoom(room);
      setShowDialog(true);
      return;
    }

    // 입장
    console.log('[Lobby] Navigating to room:', room.id);
    router.push(`/room/${room.id}`);
  }, [user, roomCounts, roomStatuses, router]);

  // 필터된 방 목록
  const filteredRooms = ROOM_DEFINITIONS.filter(room => 
    filter === 'all' || room.type === filter
  );

  // 방 색상
  const getRoomColor = (type: string) => {
    switch (type) {
      case 'ROOM_10000': return 'green';
      case 'ROOM_20000': return 'cyan';
      case 'ROOM_50000': return 'magenta';
      case 'ROOM_100000': return 'gold';
      default: return 'gray';
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen cyber-grid-bg flex items-center justify-center">
        <div className="text-white text-xl">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen cyber-grid-bg py-8">
      <div className="container mx-auto px-4">
        {/* 헤더 */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">게임 로비</h1>
            <p className="text-white/60">방을 선택하고 빙고 게임에 참여하세요</p>
          </div>

          <div className="flex items-center gap-4">
            {/* 게임 상태 */}
            <Card className="bg-black/40 border-white/10">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="text-center">
                  <p className="text-xs text-white/40">라운드 #{gameState.round}</p>
                  <p className="text-sm font-medium text-neon-cyan">
                    {gameState.phase === 'SHUFFLE' ? '배팅 시간' : 
                     gameState.phase === 'DRAW' ? '추첨 중' : 
                     gameState.phase === 'AD' ? '결과' : '대기'}
                  </p>
                  <p className="text-2xl font-mono font-bold text-white">{formatTime(timeLeft * 1000)}</p>
                  <div className="w-24 h-1 bg-white/10 rounded-full mt-1">
                    <div 
                      className="h-full bg-neon-cyan rounded-full transition-all" 
                      style={{ width: `${(timeLeft / 60) * 100}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 잔액 */}
            <Card className="bg-black/40 border-white/10">
              <CardContent className="p-4 flex items-center gap-2">
                <Wallet className="w-5 h-5 text-neon-gold" />
                <span className="text-xl font-bold text-white">{formatMoney(user.balance || 0)}</span>
                <Button size="sm" variant="ghost" className="text-neon-cyan" onClick={() => router.push('/charge')}>
                  <Plus className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* 필터 */}
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <div className="flex gap-2">
            {[
              { key: 'all', label: '전체' },
              { key: 'ROOM_10000', label: '1만원' },
              { key: 'ROOM_20000', label: '2만원' },
              { key: 'ROOM_50000', label: '5만원' },
              { key: 'ROOM_100000', label: '10만원' },
            ].map(({ key, label }) => (
              <Button
                key={key}
                variant={filter === key ? 'neonCyan' : 'outline'}
                size="sm"
                onClick={() => setFilter(key as any)}
                className={filter !== key ? 'border-white/20 text-white hover:bg-white/10' : ''}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="flex-1" />
          <Badge className={isConnected ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}>
            {isConnected ? '서버 연결됨' : '연결 중...'}
          </Badge>
        </div>

        {/* 방 목록 */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredRooms.map((room, i) => {
            const currentPlayers = roomCounts[room.id] || 0;
            const bettingInfo = roomBettingCounts[room.id];
            const bettingCount = bettingInfo?.bettingCount || 0;
            const isFull = currentPlayers >= room.maxPlayers;
            const isLocked = roomStatuses[room.id] === 'LOCKED';
            const color = getRoomColor(room.type);
            // 당첨금 = 베팅자 수 × 방금액 × 0.8 (실시간)
            const prizePool = Math.floor(bettingCount * room.betAmount * 0.8);

            return (
              <motion.div
                key={room.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
              >
                <Card 
                  className={cn(
                    "relative overflow-hidden cursor-pointer transition-all hover:scale-[1.02] bg-black/40",
                    color === 'green' && 'border-green-500/30 hover:border-green-500/60',
                    color === 'cyan' && 'border-cyan-500/30 hover:border-cyan-500/60',
                    color === 'magenta' && 'border-pink-500/30 hover:border-pink-500/60',
                    color === 'gold' && 'border-yellow-500/30 hover:border-yellow-500/60',
                    (isFull || isLocked) && 'opacity-60'
                  )}
                  onClick={() => {
                    if (isLocked) {
                      alert('잠긴 방입니다.');
                      return;
                    }
                    handleJoinRoom(room);
                  }}
                >
                  {/* 잠금 오버레이 */}
                  {isLocked && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10">
                      <div className="text-center">
                        <Lock className="w-8 h-8 text-red-400 mx-auto mb-2" />
                        <span className="text-red-400 font-bold">입장 불가</span>
                      </div>
                    </div>
                  )}

                  <CardContent className="p-4">
                    {/* 상단 */}
                    <div className="flex items-start justify-between mb-4">
                      <h3 className={cn(
                        "text-xl font-bold",
                        color === 'green' && 'text-green-400',
                        color === 'cyan' && 'text-cyan-400',
                        color === 'magenta' && 'text-pink-400',
                        color === 'gold' && 'text-yellow-400'
                      )}>
                        {room.name}
                      </h3>
                      <Badge className={cn(
                        "text-xs",
                        isLocked ? 'bg-red-500/20 text-red-400' :
                        isFull ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'
                      )}>
                        {isLocked ? '잠금' : isFull ? '만석' : '입장가능'}
                      </Badge>
                    </div>

                    {/* 정보 */}
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between text-white/60">
                        <span className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4" />배팅금
                        </span>
                        <span className="text-white font-medium">{formatMoney(room.betAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-white/60">
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4" />참가자
                        </span>
                        <span className="text-white font-medium">{currentPlayers}/{room.maxPlayers}</span>
                      </div>
                      {/* 참가자 바 */}
                      <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full transition-all",
                            color === 'green' && 'bg-green-500',
                            color === 'cyan' && 'bg-cyan-500',
                            color === 'magenta' && 'bg-pink-500',
                            color === 'gold' && 'bg-yellow-500'
                          )}
                          style={{ width: `${(currentPlayers / room.maxPlayers) * 100}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-white/60 pt-2">
                        <span className="flex items-center gap-1">
                          <Trophy className="w-4 h-4" />예상 상금
                        </span>
                        <span className={cn(
                          "font-bold",
                          color === 'green' && 'text-green-400',
                          color === 'cyan' && 'text-cyan-400',
                          color === 'magenta' && 'text-pink-400',
                          color === 'gold' && 'text-yellow-400'
                        )}>
                          {formatMoney(prizePool)}
                        </span>
                      </div>
                      
                      {/* 입장 버튼 */}
                      <Button
                        className={cn(
                          "w-full mt-4",
                          color === 'green' && 'bg-green-600 hover:bg-green-700',
                          color === 'cyan' && 'bg-cyan-600 hover:bg-cyan-700',
                          color === 'magenta' && 'bg-pink-600 hover:bg-pink-700',
                          color === 'gold' && 'bg-yellow-600 hover:bg-yellow-700',
                          (isFull || isLocked) && 'opacity-50 cursor-not-allowed'
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isLocked) {
                            alert('잠긴 방입니다.');
                            return;
                          }
                          handleJoinRoom(room);
                        }}
                        disabled={isLocked}
                      >
                        {isLocked ? '입장 불가' : isFull ? '만석' : '입장하기'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* 잔액 부족 다이얼로그 */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-gray-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>잔액 부족</DialogTitle>
            <DialogDescription className="text-white/60">
              {selectedRoom && (
                <>
                  이 방에 입장하려면 {formatMoney(selectedRoom.betAmount)}가 필요합니다.<br />
                  현재 잔액: {formatMoney(user?.balance || 0)}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" className="flex-1 border-white/20" onClick={() => setShowDialog(false)}>
              취소
            </Button>
            <Button className="flex-1 bg-neon-cyan hover:bg-neon-cyan/80" onClick={() => { setShowDialog(false); router.push('/charge'); }}>
              충전하기
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

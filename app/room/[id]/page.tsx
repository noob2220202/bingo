"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { io, Socket } from "socket.io-client";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Users, Trophy, MessageCircle, Send, Volume2, VolumeX, RefreshCw, Check, Music } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useUserStore } from "@/store/userStore";
import { toast } from "@/store/toastStore";
import { formatMoney, generateBingoCard, checkBingoLines, cn, formatTime } from "@/lib/utils";
import dynamic from 'next/dynamic';
import type { GamePhase, ChatMessage, RoomPlayer, BingoCard, Winner } from "@/types/types";

// 2D 컴포넌트 동적 로딩 (SSR 비활성화)
const LottoMachine2D = dynamic(
  () => import('@/components/game/lotto-machine-2d').then(mod => mod.default),
  { ssr: false, loading: () => <div className="skeleton w-full h-[400px] rounded-2xl flex items-center justify-center text-white/40">로딩 중...</div> }
);

const MiniBall2D = dynamic(
  () => import('@/components/game/lotto-machine-2d').then(mod => mod.MiniBall2D),
  { ssr: false }
);

export default function GameRoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params.id as string;
  const { user, isLoggedIn, fetchUser } = useUserStore();
  const [authChecked, setAuthChecked] = useState(false);

  // 소켓 ref
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const bgmRef = useRef<HTMLAudioElement | null>(null);

  // 연결 상태
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isBgmPlaying, setIsBgmPlaying] = useState(false);
  const [bgmVolume, setBgmVolume] = useState(50);

  // 게임 상태 (서버에서 받음)
  const [gameState, setGameState] = useState({
    round: 1,
    phase: 'SHUFFLE' as GamePhase,
    phaseEndTime: Date.now() + 60000,
    drawnNumbers: [] as number[],
  });

  // 타이머
  const [timeLeft, setTimeLeft] = useState(60);

  // 플레이어 (서버에서 받음)
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [bettingCount, setBettingCount] = useState(0);

  // 내 빙고 카드
  const [myCard, setMyCard] = useState<number[][]>(() => generateBingoCard());
  const [isCardConfirmed, setIsCardConfirmed] = useState(false);
  const [markedNumbers, setMarkedNumbers] = useState<number[]>([]);
  const [displayedNumbers, setDisplayedNumbers] = useState<number[]>([]);
  const [myLines, setMyLines] = useState(0);
  const [completedLines, setCompletedLines] = useState<{type: string; index: number}[]>([]);
  const [myBalance, setMyBalance] = useState(0);

  // 채팅 (서버에서 받음)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');

  // UI 상태
  const [isMuted, setIsMuted] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [showWinnerEffect, setShowWinnerEffect] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [winners, setWinners] = useState<Winner[]>([]);

  // 방 정보
  const roomInfo = {
    name: roomId.includes('100000') ? '10만원 방' : 
          roomId.includes('50000') ? '5만원 방' : 
          roomId.includes('20000') ? '2만원 방' : '1만원 방',
    betAmount: roomId.includes('100000') ? 100000 : 
               roomId.includes('50000') ? 50000 : 
               roomId.includes('20000') ? 20000 : 10000,
    type: roomId.includes('100000') ? 'ROOM_100000' : 
          roomId.includes('50000') ? 'ROOM_50000' : 
          roomId.includes('20000') ? 'ROOM_20000' : 'ROOM_10000',
  };
  const prizePool = Math.floor(bettingCount * roomInfo.betAmount * 0.8);
  const color = roomInfo.type === 'ROOM_10000' ? 'green' :
                roomInfo.type === 'ROOM_20000' ? 'cyan' : 
                roomInfo.type === 'ROOM_50000' ? 'magenta' : 'gold';

  // 로그인 체크: 서버 인증 확인이 끝난 뒤에만 리다이렉트 (새로고침 시 오탐 방지)
  useEffect(() => {
    fetchUser().finally(() => setAuthChecked(true));
  }, [fetchUser]);

  useEffect(() => {
    if (authChecked && !isLoggedIn) {
      router.push('/login');
    }
  }, [authChecked, isLoggedIn, router]);

  // 소켓 연결
  useEffect(() => {
    if (!user) return;

    const socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      timeout: 10000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[Socket] Connected:', socket.id);
      setIsConnected(true);
      setConnectionError(null);

      // 인증 및 방 입장
      socket.emit('auth', { oduserId: user.id, nickname: user.nickname });
      socket.emit('room:join', { roomId, oduserId: user.id, nickname: user.nickname });
    });

    socket.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error);
      setConnectionError('서버 연결 실패. 새로고침 해주세요.');
      setIsConnected(false);
    });

    socket.on('disconnect', () => {
      console.log('[Socket] Disconnected');
      setIsConnected(false);
    });

    // 게임 상태 수신
    socket.on('game:state', (state) => {
      console.log('[Socket] Game state:', state);
      const drawnNums = state.drawnNumbers || [];
      setGameState({
        round: state.round,
        phase: state.phase,
        phaseEndTime: state.phaseEndTime,
        drawnNumbers: drawnNums,
      });
      // 중간 입장 시 displayedNumbers도 동기화
      if (drawnNums.length > 0) {
        setDisplayedNumbers(drawnNums);
      }
    });

    // 페이즈 변경
    socket.on('game:phase', (data) => {
      console.log('[Socket] Phase change:', data);
      setGameState(prev => ({
        ...prev,
        phase: data.phase,
        phaseEndTime: data.endTime,
        round: data.round || prev.round,
      }));

      // SHUFFLE 시작하면 카드 리셋
      if (data.phase === 'SHUFFLE') {
        setMyCard(generateBingoCard());
        setIsCardConfirmed(false);
        setMarkedNumbers([]);
        setDisplayedNumbers([]);
        setMyLines(0);
        setCompletedLines([]);
        setWinners([]);
        setShowWinnerEffect(false);
        // drawnNumbers도 초기화
        setGameState(prev => ({
          ...prev,
          drawnNumbers: [],
        }));
      }
    });

    // 숫자 추첨
    socket.on('game:number', (data: { number: number; drawnNumbers: number[]; index: number }) => {
      console.log('[Socket] Number drawn:', data);
      const num = typeof data === 'number' ? data : data.number;
      
      // 서버에서 전체 drawnNumbers를 보내주면 그걸로 설정
      if (data.drawnNumbers && Array.isArray(data.drawnNumbers)) {
        setGameState(prev => ({
          ...prev,
          drawnNumbers: data.drawnNumbers,
        }));
        // 백그라운드에서 돌아왔을 때를 위해 displayedNumbers도 동기화
        setDisplayedNumbers(data.drawnNumbers);
      } else {
        setGameState(prev => ({
          ...prev,
          drawnNumbers: [...prev.drawnNumbers, num],
        }));
        // displayedNumbers에도 추가
        setDisplayedNumbers(prev => prev.includes(num) ? prev : [...prev, num]);
      }
    });

    // 방 입장 결과
    socket.on('room:joined', (data) => {
      console.log('[Socket] Room joined:', data);
      // 에러가 있을 때만 실패 처리
      if (data.error) {
        toast.error(data.error);
        router.push('/lobby');
        return;
      }
      // 중간 입장 시 상태 동기화
      if (data.drawnNumbers && data.drawnNumbers.length > 0) {
        setDisplayedNumbers(data.drawnNumbers);
        setGameState(prev => ({
          ...prev,
          drawnNumbers: data.drawnNumbers,
          phase: data.gameState?.phase || prev.phase,
          phaseEndTime: data.gameState?.phaseEndTime || prev.phaseEndTime,
          round: data.gameState?.round || prev.round,
        }));
      }
      // 게임 상태 동기화
      if (data.gameState) {
        setGameState(prev => ({
          ...prev,
          phase: data.gameState.phase || prev.phase,
          phaseEndTime: data.gameState.phaseEndTime || prev.phaseEndTime,
          round: data.gameState.round || prev.round,
        }));
      }
      // 플레이어 정보 복구
      if (data.player) {
        if (data.player.bingoCard?.numbers) {
          setMyCard(data.player.bingoCard.numbers);
        }
        if (data.player.bingoCard?.isConfirmed || data.player.hasBet) {
          setIsCardConfirmed(true);
        }
        if (data.player.lines !== undefined) {
          setMyLines(data.player.lines);
        }
        if (data.player.completedLines) {
          setCompletedLines(data.player.completedLines);
        }
        // 마킹 복구
        if (data.player.bingoCard?.numbers && data.drawnNumbers && data.drawnNumbers.length > 0) {
          const flat = data.player.bingoCard.numbers.flat();
          const marked = data.drawnNumbers.filter((n: number) => flat.includes(n));
          setMarkedNumbers(marked);
        }
      }
      if (data.balance !== undefined) {
        setMyBalance(data.balance);
      }
    });

    // 재입장 이벤트
    socket.on('room:rejoin', (data) => {
      console.log('[Socket] Room rejoin:', data);
      addSystemMessage('🔄 게임에 다시 연결되었습니다.');
      
      // 게임 상태 복구
      if (data.drawnNumbers && data.drawnNumbers.length > 0) {
        setDisplayedNumbers(data.drawnNumbers);
        setGameState(prev => ({
          ...prev,
          drawnNumbers: data.drawnNumbers,
          phase: data.gameState?.phase || prev.phase,
          phaseEndTime: data.gameState?.phaseEndTime || prev.phaseEndTime,
          round: data.gameState?.round || prev.round,
        }));
      }
      
      // 플레이어 상태 복구
      if (data.player) {
        if (data.player.bingoCard?.numbers) {
          setMyCard(data.player.bingoCard.numbers);
        }
        if (data.player.bingoCard?.isConfirmed || data.player.hasBet) {
          setIsCardConfirmed(true);
        }
        if (data.player.lines !== undefined) {
          setMyLines(data.player.lines);
        }
        if (data.player.completedLines) {
          setCompletedLines(data.player.completedLines);
        }
        
        // 마킹 복구
        if (data.player.bingoCard?.numbers && data.drawnNumbers) {
          const flat = data.player.bingoCard.numbers.flat();
          const marked = data.drawnNumbers.filter((n: number) => flat.includes(n));
          setMarkedNumbers(marked);
        }
      }
      
      // 잔액 복구
      if (data.balance !== undefined) {
        setMyBalance(data.balance);
      }
    });

    // 추방 이벤트
    socket.on('room:kicked', (data) => {
      console.log('[Socket] Kicked from room:', data);
      toast.warning(data.message || '관리자에 의해 추방되었습니다.');
      router.push('/lobby');
    });

    // 방 정보
    socket.on('room:info', (data) => {
      console.log('[Socket] Room info:', data);
      setPlayers(data.players || []);
    });

    // 베팅자 수 업데이트
    socket.on('room:bettingCount', (data) => {
      console.log('[Socket] Betting count:', data);
      setBettingCount(data.bettingCount || 0);
    });

    // 플레이어 입장
    socket.on('room:playerJoined', (player: RoomPlayer) => {
      console.log('[Socket] Player joined:', player);
      setPlayers(prev => {
        if (prev.find(p => p.oduserId === player.oduserId)) return prev;
        return [...prev, player];
      });
      // 시스템 메시지
      addSystemMessage(`${player.nickname}님이 입장했습니다.`);
    });

    // 플레이어 퇴장
    socket.on('room:playerLeft', (data) => {
      console.log('[Socket] Player left:', data);
      setPlayers(prev => prev.filter(p => p.oduserId !== data.oduserId));
      addSystemMessage(`${data.nickname}님이 퇴장했습니다.`);
    });

    // 플레이어 준비
    socket.on('room:playerReady', (data) => {
      console.log('[Socket] Player ready:', data);
      setPlayers(prev => prev.map(p => 
        p.oduserId === data.oduserId ? { ...p, isReady: true } : p
      ));
    });

    // 카드 갱신 결과
    socket.on('card:refreshed', (card: BingoCard) => {
      console.log('[Socket] Card refreshed:', card);
      if (card.numbers) {
        setMyCard(card.numbers);
      }
    });

    // 카드 확정 결과 (배팅 포함)
    socket.on('card:confirmed', (data: any) => {
      console.log('[Socket] Card confirmed:', data);
      setIsCardConfirmed(true);
      if (data.newBalance !== undefined) {
        setMyBalance(data.newBalance);
      }
      if (data.betAmount) {
        addSystemMessage(`₩${data.betAmount.toLocaleString()} 배팅 완료!`);
      }
    });

    // 배팅 실패
    socket.on('bet:failed', (data: { error: string }) => {
      console.log('[Socket] Bet failed:', data);
      toast.error(data.error || '배팅에 실패했습니다.');
    });

    // 빙고 줄 완성
    socket.on('bingo:lineComplete', (data: { lines: number; completedLines: any[]; newLines: number }) => {
      console.log('[Socket] Line complete:', data);
      setMyLines(data.lines);
      setCompletedLines(data.completedLines);
      if (data.newLines > 0) {
        addSystemMessage(`🎯 ${data.newLines}줄 완성! (총 ${data.lines}줄)`);
      }
    });

    // 빙고 완성 (3줄 이상)
    socket.on('bingo:complete', (data: { lines: number; completedLines: any[] }) => {
      console.log('[Socket] BINGO!:', data);
      setMyLines(data.lines);
      setCompletedLines(data.completedLines);
      addSystemMessage(`🎉 빙고! ${data.lines}줄 완성!`);
    });

    // 잔액 업데이트
    socket.on('balance:update', (data: { balance: number; prize?: number }) => {
      console.log('[Socket] Balance update:', data);
      setMyBalance(data.balance);
      if (data.prize) {
        addSystemMessage(`💰 ₩${data.prize.toLocaleString()} 당첨!`);
      }
    });

    // 방 리셋 (새 라운드)
    socket.on('room:reset', (data: any) => {
      console.log('[Socket] Room reset:', data);
      setGameState(prev => ({
        ...prev,
        drawnNumbers: [],
      }));
      setMarkedNumbers([]);
      setDisplayedNumbers([]);
      setMyLines(0);
      setCompletedLines([]);
      setIsCardConfirmed(false);
      setWinners([]);
      setShowWinnerEffect(false);
      setBettingCount(0);
    });

    // 채팅 메시지
    socket.on('chat:message', (message: ChatMessage) => {
      console.log('[Socket] Chat message:', message);
      setChatMessages(prev => [...prev, message]);
    });

    // 승자 발표
    socket.on('game:winners', (data) => {
      console.log('[Socket] Winners:', data);
      setWinners(data.winners || []);
      if (data.winners && data.winners.length > 0) {
        setShowWinnerEffect(true);
      }
    });

    // 잭팟
    socket.on('game:jackpot', (data) => {
      console.log('[Socket] Jackpot:', data);
      addSystemMessage(`🎉 ${data.winnerName}님이 잭팟! ${formatMoney(data.prize)} 당첨!`);
    });

    return () => {
      socket.emit('room:leave');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, roomId, router]);

  // 타이머 업데이트
  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((gameState.phaseEndTime - Date.now()) / 1000));
      setTimeLeft(remaining);
    }, 100);
    return () => clearInterval(interval);
  }, [gameState.phaseEndTime]);

  // 마킹 업데이트
  useEffect(() => {
    if (!myCard || gameState.drawnNumbers.length === 0) return;

    const flat = myCard.flat();
    const newMarked = gameState.drawnNumbers.filter(n => flat.includes(n));
    setMarkedNumbers(newMarked);

    const result = checkBingoLines(myCard, newMarked);
    setMyLines(result.lines);
    setCompletedLines(result.completedLines || []);
  }, [gameState.drawnNumbers, myCard]);

  // 백그라운드에서 돌아왔을 때 상태 동기화
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && socketRef.current) {
        // 페이지가 다시 보일 때 방 정보 다시 요청
        socketRef.current.emit('room:join', { roomId });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [roomId]);

  // BGM 초기화 및 자동 재생
  useEffect(() => {
    // BGM 설정 로드
    const savedBgmState = localStorage.getItem('bgmEnabled');
    const shouldPlayBgm = savedBgmState !== 'false'; // 기본값 true
    
    bgmRef.current = new Audio('/sounds/bgm-draw.mp3');
    bgmRef.current.loop = true;
    bgmRef.current.volume = bgmVolume / 100;

    // 자동 재생 시도
    if (shouldPlayBgm) {
      const tryPlayBgm = () => {
        if (bgmRef.current) {
          bgmRef.current.play()
            .then(() => {
              setIsBgmPlaying(true);
              console.log('[BGM] Auto-play started');
            })
            .catch(err => {
              console.log('[BGM] Auto-play blocked, waiting for user interaction');
              // 사용자 상호작용 대기
              const handleFirstInteraction = () => {
                if (bgmRef.current) {
                  const savedState = localStorage.getItem('bgmEnabled');
                  if (savedState !== 'false') {
                    bgmRef.current.play()
                      .then(() => {
                        setIsBgmPlaying(true);
                        console.log('[BGM] Started after user interaction');
                      })
                      .catch(() => {});
                  }
                }
                document.removeEventListener('click', handleFirstInteraction);
                document.removeEventListener('touchstart', handleFirstInteraction);
              };
              document.addEventListener('click', handleFirstInteraction);
              document.addEventListener('touchstart', handleFirstInteraction);
            });
        }
      };
      
      // 약간의 딜레이 후 재생 시도
      setTimeout(tryPlayBgm, 500);
    }

    return () => {
      if (bgmRef.current) {
        bgmRef.current.pause();
        bgmRef.current = null;
      }
    };
  }, []);

  // BGM 볼륨 조절
  useEffect(() => {
    if (bgmRef.current) {
      bgmRef.current.volume = bgmVolume / 100;
    }
  }, [bgmVolume]);

  // BGM 재생/정지 (수동)
  const toggleBgm = () => {
    if (!bgmRef.current) return;
    
    if (isBgmPlaying) {
      bgmRef.current.pause();
      localStorage.setItem('bgmEnabled', 'false');
    } else {
      bgmRef.current.play().catch(err => {
        console.log('BGM play failed:', err);
      });
      localStorage.setItem('bgmEnabled', 'true');
    }
    setIsBgmPlaying(!isBgmPlaying);
  };

  // 시스템 메시지 추가
  const addSystemMessage = (message: string) => {
    setChatMessages(prev => [...prev, {
      id: `sys_${Date.now()}`,
      oduserId: null,
      nickname: 'System',
      message,
      language: 'ko',
      roomId,
      timestamp: Date.now(),
      isSystem: true,
    }]);
  };

  // 카드 갱신
  const handleRefreshCard = useCallback(() => {
    if (gameState.phase !== 'SHUFFLE' || isCardConfirmed) return;
    
    if (socketRef.current?.connected) {
      socketRef.current.emit('card:refresh');
    } else {
      // 오프라인이면 로컬에서 갱신
      setMyCard(generateBingoCard());
    }
  }, [gameState.phase, isCardConfirmed]);

  // 카드 확정
  const handleConfirmCard = useCallback(() => {
    if (gameState.phase !== 'SHUFFLE' || isCardConfirmed) return;
    
    // 5초 전에는 카드 확정 불가
    if (timeLeft <= 5) {
      toast.warning('배팅 시간이 종료되었습니다. (5초 전 마감)');
      return;
    }

    if (socketRef.current?.connected) {
      socketRef.current.emit('card:confirm', { numbers: myCard });
    }
    setIsCardConfirmed(true);
  }, [gameState.phase, isCardConfirmed, myCard, timeLeft]);

  // 채팅 전송
  const handleSendChat = useCallback(() => {
    if (!chatInput.trim() || !user) return;

    if (socketRef.current?.connected) {
      socketRef.current.emit('chat:send', { message: chatInput, language: 'ko' });
    } else {
      // 오프라인이면 로컬에만 추가
      setChatMessages(prev => [...prev, {
        id: `local_${Date.now()}`,
        oduserId: user.id,
        nickname: user.nickname,
        message: chatInput,
        language: 'ko',
        roomId,
        timestamp: Date.now(),
        isSystem: false,
      }]);
    }
    setChatInput('');
  }, [chatInput, user, roomId]);

  // 숫자 표시 완료 콜백
  const handleNumberDisplayed = useCallback((num: number) => {
    setDisplayedNumbers(prev => {
      if (prev.includes(num)) return prev;
      return [...prev, num];
    });
  }, []);

  // 방 나가기 (추첨 중이면 확인 다이얼로그)
  const handleLeave = useCallback(() => {
    if (gameState.phase === 'DRAW') {
      setShowLeaveDialog(true);
      return;
    }
    router.push('/lobby');
  }, [gameState.phase, router]);

  // 현재 추첨 숫자
  const currentNumber = gameState.drawnNumbers.length > 0 
    ? gameState.drawnNumbers[gameState.drawnNumbers.length - 1] 
    : null;

  // 내가 승자인지 확인
  const amIWinner = winners.some(w => w.oduserId === user?.id);
  const myPrize = winners.find(w => w.oduserId === user?.id)?.prize || 0;

  if (!user) return null;

  return (
    <div className="min-h-screen">
      {/* 상단 바 */}
      <div className="border-b border-white/[0.07] bg-[#04050d]/70 backdrop-blur-2xl sticky top-0 z-40">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" onClick={handleLeave} className="text-white hover:bg-white/10">
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className={cn("text-xl font-bold", 
                  color === 'green' ? 'text-green-400' :
                  color === 'cyan' ? 'text-cyan-400' : 
                  color === 'magenta' ? 'text-pink-400' : 'text-yellow-400'
                )}>
                  {roomInfo.name}
                </h1>
                <div className="flex items-center gap-3 text-sm text-white/60">
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" />{players.length}명
                  </span>
                  <span className="flex items-center gap-1">
                    <Trophy className="w-4 h-4" />{formatMoney(prizePool)}
                  </span>
                  {isConnected ? (
                    <Badge className="bg-green-500/20 text-green-400 text-xs">연결됨</Badge>
                  ) : (
                    <Badge className="bg-red-500/20 text-red-400 text-xs">오프라인</Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {/* 타이머 - 개선된 UI */}
              <div className={cn(
                "px-6 py-3 rounded-xl border-2 transition-all",
                gameState.phase === 'SHUFFLE' && "bg-gradient-to-r from-green-500/20 to-emerald-500/20 border-green-500/50",
                gameState.phase === 'DRAW' && "bg-gradient-to-r from-red-500/20 to-orange-500/20 border-red-500/50 animate-pulse",
                gameState.phase === 'AD' && "bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border-yellow-500/50",
                gameState.phase === 'COUNTDOWN' && "bg-gradient-to-r from-blue-500/20 to-cyan-500/20 border-blue-500/50"
              )}>
                <div className={cn(
                  "text-sm font-bold uppercase tracking-wider mb-1",
                  gameState.phase === 'SHUFFLE' && "text-green-400",
                  gameState.phase === 'DRAW' && "text-red-400",
                  gameState.phase === 'AD' && "text-yellow-400",
                  gameState.phase === 'COUNTDOWN' && "text-blue-400"
                )}>
                  {gameState.phase === 'SHUFFLE' ? '🎰 배팅 시간' :
                   gameState.phase === 'DRAW' ? '🎱 추첨 중' :
                   gameState.phase === 'AD' ? '🏆 결과 발표' : '⏳ 대기'}
                </div>
                <div className={cn(
                  "text-3xl font-mono font-black",
                  gameState.phase === 'SHUFFLE' && "text-green-300",
                  gameState.phase === 'DRAW' && (timeLeft <= 10 ? "text-red-300 animate-pulse" : "text-red-300"),
                  gameState.phase === 'AD' && "text-yellow-300",
                  gameState.phase === 'COUNTDOWN' && "text-blue-300"
                )}>
                  {formatTime(timeLeft * 1000)}
                </div>
                <div className="text-xs text-white/50 text-center">Round #{gameState.round}</div>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={toggleBgm} 
                className={cn("text-white hover:bg-white/10", isBgmPlaying && "text-neon-cyan")}
                title={isBgmPlaying ? "BGM 끄기" : "BGM 켜기"}
              >
                <Music className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setIsMuted(!isMuted)} className="text-white hover:bg-white/10">
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 연결 오류 */}
      {connectionError && (
        <div className="bg-red-500/20 border-b border-red-500/50 p-2 text-center text-red-300 text-sm">
          {connectionError}
        </div>
      )}

      {/* 메인 컨텐츠 */}
      <div className="container mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* 왼쪽: 게임 영역 */}
          <div className="lg:col-span-2 space-y-6">
            {/* 추첨 머신 */}
            <Card className="overflow-hidden">
              <CardContent className="p-6">
                <LottoMachine2D
                  drawnNumbers={gameState.drawnNumbers}
                  currentNumber={currentNumber}
                  isDrawing={gameState.phase === 'DRAW'}
                  totalNumbers={40}
                  displayedNumbers={displayedNumbers}
                  onNumberDisplayed={handleNumberDisplayed}
                />
              </CardContent>
            </Card>

            {/* 빙고 카드 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-white">
                  <span>내 빙고판</span>
                  <div className="flex items-center gap-2">
                    {myBalance > 0 && (
                      <Badge className="bg-yellow-500/20 text-yellow-400">
                        ₩{myBalance.toLocaleString()}
                      </Badge>
                    )}
                    <Badge className={myLines >= 3 ? "bg-yellow-500 animate-pulse" : myLines > 0 ? "bg-cyan-500" : "bg-white/20"}>
                      {myLines}줄 완성
                    </Badge>
                    {isCardConfirmed && <Badge className="bg-green-500">확정됨</Badge>}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative max-w-sm mx-auto mb-4">
                  {/* 빙고판 */}
                  <div className="grid grid-cols-5 gap-2">
                    {myCard.flat().map((num, i) => {
                      const row = Math.floor(i / 5);
                      const col = i % 5;
                      const isMarked = markedNumbers.includes(num);
                      const isNew = gameState.drawnNumbers.length > 0 && 
                                    gameState.drawnNumbers[gameState.drawnNumbers.length - 1] === num;
                      
                      // 완성된 줄에 포함된 공인지 확인
                      const isInCompletedLine = completedLines.some(line => {
                        if (line.type === 'row') return line.index === row;
                        if (line.type === 'col') return line.index === col;
                        if (line.type === 'diag' && line.index === 0) return row === col;
                        if (line.type === 'diag' && line.index === 1) return row + col === 4;
                        return false;
                      });
                      
                      return (
                        <motion.div
                          key={i}
                          className="aspect-square flex items-center justify-center"
                        >
                          <MiniBall2D 
                            number={num} 
                            isMarked={isMarked} 
                            isNew={isNew && isMarked}
                            isInCompletedLine={isInCompletedLine}
                          />
                        </motion.div>
                      );
                    })}
                  </div>
                  
                  {/* 빙고 줄 표시 SVG */}
                  {completedLines.length > 0 && (
                    <svg 
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      style={{ zIndex: 10 }}
                    >
                      {completedLines.map((line, idx) => {
                        // 각 셀의 크기와 간격 계산 (5x5 그리드)
                        const cellSize = 100 / 5; // 퍼센트
                        const offset = cellSize / 2; // 중앙 정렬
                        
                        let x1, y1, x2, y2;
                        
                        if (line.type === 'row') {
                          // 가로줄
                          y1 = y2 = offset + line.index * cellSize;
                          x1 = 5;
                          x2 = 95;
                        } else if (line.type === 'col') {
                          // 세로줄
                          x1 = x2 = offset + line.index * cellSize;
                          y1 = 5;
                          y2 = 95;
                        } else if (line.type === 'diag') {
                          if (line.index === 0) {
                            // 좌상단 → 우하단
                            x1 = 5; y1 = 5;
                            x2 = 95; y2 = 95;
                          } else {
                            // 우상단 → 좌하단
                            x1 = 95; y1 = 5;
                            x2 = 5; y2 = 95;
                          }
                        }
                        
                        return (
                          <motion.line
                            key={`${line.type}-${line.index}`}
                            x1={`${x1}%`}
                            y1={`${y1}%`}
                            x2={`${x2}%`}
                            y2={`${y2}%`}
                            stroke={myLines >= 3 ? "#fbbf24" : "#06b6d4"}
                            strokeWidth="4"
                            strokeLinecap="round"
                            initial={{ pathLength: 0, opacity: 0 }}
                            animate={{ pathLength: 1, opacity: 1 }}
                            transition={{ duration: 0.5, delay: idx * 0.1 }}
                            style={{
                              filter: 'drop-shadow(0 0 8px currentColor)',
                            }}
                          />
                        );
                      })}
                    </svg>
                  )}
                  
                  {/* 빙고 달성 효과 */}
                  {myLines >= 3 && (
                    <motion.div
                      className="absolute inset-0 rounded-lg pointer-events-none"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 0.3, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      style={{
                        background: 'radial-gradient(circle, rgba(251,191,36,0.3) 0%, transparent 70%)',
                      }}
                    />
                  )}
                </div>
                
                {/* 카드 버튼 */}
                {gameState.phase === 'SHUFFLE' && !isCardConfirmed && (
                  <div className="flex flex-col gap-3 items-center">
                    <p className="text-sm text-white/60">
                      배팅금액: <span className="text-neon-gold font-bold">₩{roomInfo.betAmount.toLocaleString()}</span>
                    </p>
                    {timeLeft <= 5 ? (
                      <p className="text-red-400 font-medium animate-pulse">배팅 마감! (5초 전 마감)</p>
                    ) : (
                      <div className="flex gap-2">
                        <Button onClick={handleRefreshCard} variant="outline" className="border-white/20 text-white hover:bg-white/10">
                          <RefreshCw className="w-4 h-4 mr-2" />
                          카드 변경
                        </Button>
                        <Button onClick={handleConfirmCard} className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600">
                          <Check className="w-4 h-4 mr-2" />
                          카드 확정 & 배팅
                        </Button>
                      </div>
                    )}
                    {timeLeft <= 10 && timeLeft > 5 && (
                      <p className="text-amber-400 text-sm">⚠️ {timeLeft}초 후 배팅 마감!</p>
                    )}
                  </div>
                )}
                {isCardConfirmed && gameState.phase === 'SHUFFLE' && (
                  <p className="text-center text-green-400">✓ 카드가 확정되었습니다. 추첨을 기다려주세요.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 오른쪽: 사이드바 */}
          <div className="space-y-6">
            {/* 참가자 목록 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-white">
                  <Users className="w-5 h-5" />참가자 ({players.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {players.length === 0 ? (
                    <p className="text-center text-white/40 py-4">참가자 없음</p>
                  ) : (
                    players.map((p, i) => (
                      <motion.div 
                        key={p.oduserId} 
                        initial={{ opacity: 0, x: -10 }} 
                        animate={{ opacity: 1, x: 0 }} 
                        transition={{ delay: i * 0.05 }}
                        className={cn(
                          "flex items-center justify-between p-2 rounded-lg",
                          p.oduserId === user?.id ? 'bg-cyan-500/20 border border-cyan-500/30' : 'bg-white/5'
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-pink-400 flex items-center justify-center text-xs font-bold text-white">
                            {p.nickname[0]}
                          </div>
                          <span className="text-sm font-medium text-white">{p.nickname}</span>
                          {p.oduserId === user?.id && <Badge className="text-[10px] bg-cyan-500">나</Badge>}
                        </div>
                        <Badge className={p.isReady ? "bg-green-500" : "bg-white/20"}>
                          {p.isReady ? '준비' : '대기'}
                        </Badge>
                      </motion.div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            {/* 채팅 */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-white">
                  <MessageCircle className="w-5 h-5" />채팅
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64 overflow-y-auto mb-4 space-y-2 p-2 bg-black/30 rounded-lg">
                  {chatMessages.length === 0 ? (
                    <p className="text-center text-white/40 py-8">채팅을 시작하세요!</p>
                  ) : (
                    chatMessages.map(msg => (
                      <div 
                        key={msg.id} 
                        className={cn(
                          "p-2 rounded-lg text-sm",
                          msg.isSystem ? 'bg-yellow-500/10 text-center text-yellow-400' :
                          msg.oduserId === user?.id ? 'bg-cyan-500/20 ml-4' : 'bg-white/5 mr-4'
                        )}
                      >
                        {msg.isSystem ? (
                          <span>{msg.message}</span>
                        ) : (
                          <>
                            <span className="font-medium text-cyan-400">{msg.nickname}: </span>
                            <span className="text-white/80">{msg.message}</span>
                          </>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
                <div className="flex gap-2">
                  <Input 
                    value={chatInput} 
                    onChange={e => setChatInput(e.target.value)} 
                    placeholder="메시지 입력..." 
                    onKeyDown={e => e.key === 'Enter' && handleSendChat()}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
                  />
                  <Button onClick={handleSendChat} className="bg-cyan-500 hover:bg-cyan-600">
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* 상금 풀 */}
            <Card className={cn(
              "shine relative overflow-hidden",
              color === 'green' ? 'border-green-500/40 shadow-[0_0_32px_-10px_rgba(34,197,94,0.4)]' :
              color === 'cyan' ? 'border-cyan-500/40 shadow-[0_0_32px_-10px_rgba(6,182,212,0.4)]' :
              color === 'magenta' ? 'border-pink-500/40 shadow-[0_0_32px_-10px_rgba(236,72,153,0.4)]' :
              'border-yellow-500/40 shadow-[0_0_32px_-10px_rgba(234,179,8,0.4)]'
            )}>
              <CardContent className="p-5 text-center">
                <p className="text-sm text-white/50 mb-1 flex items-center justify-center gap-1.5">
                  <Trophy className="w-4 h-4" /> 현재 상금 풀
                </p>
                <p className={cn(
                  "text-3xl font-display font-black tracking-wide",
                  color === 'green' ? 'text-green-400' :
                  color === 'cyan' ? 'text-cyan-400' :
                  color === 'magenta' ? 'text-pink-400' : 'text-yellow-400'
                )}>
                  {formatMoney(prizePool)}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* 승자 이펙트 */}
      <AnimatePresence>
        {showWinnerEffect && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
            onClick={() => setShowWinnerEffect(false)}
          >
            <motion.div
              initial={{ scale: 0.5, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="glass-card p-8 rounded-2xl border-yellow-500/50 shadow-[0_0_60px_-12px_rgba(255,215,0,0.5)] text-center max-w-md mx-4"
              onClick={e => e.stopPropagation()}
            >
              {amIWinner ? (
                <>
                  <div className="text-6xl mb-4">🎉</div>
                  <h2 className="text-3xl font-bold text-yellow-400 mb-2">축하합니다!</h2>
                  <p className="text-white/80 mb-4">당신이 빙고를 완성했습니다!</p>
                  <p className="text-4xl font-bold text-yellow-400">{formatMoney(myPrize)}</p>
                </>
              ) : (
                <>
                  <div className="text-6xl mb-4">🏆</div>
                  <h2 className="text-2xl font-bold text-white mb-4">이번 라운드 승자</h2>
                  <div className="space-y-2">
                    {winners.map((w, i) => (
                      <div key={i} className="flex items-center justify-between bg-white/10 p-3 rounded-lg">
                        <span className="text-white">{w.nickname}</span>
                        <span className="text-yellow-400 font-bold">{formatMoney(w.prize)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <Button className="mt-6 bg-white/20 hover:bg-white/30" onClick={() => setShowWinnerEffect(false)}>
                확인
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 나가기 확인 다이얼로그 */}
      <Dialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>게임 중 나가기</DialogTitle>
            <DialogDescription>
              추첨이 진행 중입니다. 지금 나가면 배팅금은 환불되지 않습니다. 정말 나가시겠습니까?
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" className="flex-1 border-white/20 text-white hover:bg-white/10" onClick={() => setShowLeaveDialog(false)}>
              계속하기
            </Button>
            <Button variant="destructive" className="flex-1" onClick={() => { setShowLeaveDialog(false); router.push('/lobby'); }}>
              나가기
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
